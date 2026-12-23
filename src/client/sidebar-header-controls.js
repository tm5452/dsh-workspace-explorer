import { extensionAreas } from '../extensions/registry.js';
import { ExtensionButtons } from '../ui/extension-controls.js';
import { mountIcon } from '../ui/interface-icon.js';
import { hasDockedTabs, openSidebar } from './sidebar-close.js';
import { createSidebarSplitControls, splitDockPair } from './sidebar-split.js';

const panelSelector = '[data-sidebar-right-panel]';
const cornerSelector = '[data-conversation-header-corner]';
const stripSelector = '[data-dockkit-strip]';
const expandSelector = 'button[data-sidebar-right-expand]:not(:disabled)';
const toggleSelector = '[data-sidebar-right-toggle]';
const modeSelector = '[data-sidebar-right-mode]';
const splitSelector = '[data-dockkit-split-button]';
const chromeSelector = '[data-dockkit-strip-chrome]';
const sourceSelectors = [
  toggleSelector,
  splitSelector,
  modeSelector,
];
const watched = [panelSelector, cornerSelector, stripSelector, '[data-rightbar-col]', '[data-rightbar-collapsed]'].join(', ');

function length(style, property) {
  return Number.parseFloat(style[property]) || 0;
}

function conversationBackground(conversation) {
  const content = conversation?.querySelector('[data-conversation-content]') ?? conversation;
  for (let element = content; element; element = element.parentElement) {
    const color = getComputedStyle(element).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color;
  }
  return '';
}

function hasSplitRoom({ strip, pane, split, chrome }) {
  const paneWidth = pane.getBoundingClientRect().width;
  const stripWidth = strip.getBoundingClientRect().width;
  if (!paneWidth || !stripWidth) return true;
  const widthOf = selector => strip.querySelector(selector)?.getBoundingClientRect().width ?? 0;
  const gap = length(getComputedStyle(strip), 'columnGap');
  const removedWidth = node => {
    if (!node || getComputedStyle(node).position !== 'absolute') return 0;
    const style = getComputedStyle(node);
    return node.getBoundingClientRect().width + length(style, 'marginLeft') + length(style, 'marginRight') + gap;
  };
  const firstTab = strip.querySelector('[data-dockkit-tab]');
  const tabStyle = firstTab && getComputedStyle(firstTab);
  let minTab = tabStyle ? length(tabStyle, 'minWidth') : 0;
  if (minTab && tabStyle.boxSizing !== 'border-box') {
    minTab += length(tabStyle, 'paddingLeft') + length(tabStyle, 'paddingRight')
      + length(tabStyle, 'borderLeftWidth') + length(tabStyle, 'borderRightWidth');
  }
  // Reconstruct DockKit's strip budget with the native chrome back in the row.
  const fixed = Math.max(0, stripWidth - widthOf('[data-dockkit-strip-tabs]') - widthOf('[data-dockkit-strip-fill]'))
    + removedWidth(split) + removedWidth(chrome);
  return paneWidth / 2 - Math.max(0, paneWidth - stripWidth) >= fixed + (minTab || 100);
}

export function installSidebarHeaderControls(sidebar, preferences, floatDockHost, mergePane, syncPreviewSidebar) {
  const group = document.createElement('div');
  group.className = 'dwe-sidebar-header-controls';
  group.setAttribute('data-dwe-shortcuts-detached', '');
  group.setAttribute('data-dwe-hide-thumbnails', '');
  let sources = [];
  let frame = 0;
  let activePanel;
  let fullscreenPanel;
  let observedHeader;
  let observedStrip;
  let observedConversation;
  let observedSidebarColumn;
  let backdropDark;
  let anchor;
  let wideStrip;
  let railReturnBounds;
  let railReturnAnimation;
  const nativeCanSplit = sidebar.canSplitPane;
  function canSplitPane(sessionId, paneId) {
    if (wideStrip && wideStrip.session === sessionId && wideStrip.paneId === paneId && !hasSplitRoom(wideStrip)) return false;
    return nativeCanSplit.call(this, sessionId, paneId);
  }
  if (typeof nativeCanSplit === 'function') sidebar.canSplitPane = canSplitPane;
  function sidebarIsVisible() {
    const layout = sidebar.mountedSurface?.()?.layout;
    return sidebar.isExpanded() && activePanel?.dataset.sidebarRightSession === sidebar.mounted.getSnapshot()
      && activePanel?.hasAttribute('data-sidebar-right-open') && (!layout || hasDockedTabs(layout));
  }

  const proxies = sourceSelectors.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    if (index === 0) button.setAttribute('data-dwe-sidebar-toggle-proxy', '');
    if (index === 1) button.setAttribute('data-dwe-split-proxy', '');
    button.hidden = true;
    button.addEventListener('click', () => {
      if (index === 0) {
        const session = sidebar.mounted.getSnapshot();
        if (sidebarIsVisible() && sources[0]?.matches(toggleSelector)) sidebar.toggleExpanded();
        else openSidebar(sidebar, session, { recover: true });
        schedule();
        return;
      }
      const source = sources[index];
      if (index === 1 && wideStrip && !hasSplitRoom(wideStrip)) return;
      if (source?.isConnected) source.click();
    });
    group.append(button);
    return button;
  });
  const paneControls = createSidebarSplitControls((session, paneId) => {
    const merged = mergePane(session, paneId);
    schedule();
    return merged;
  });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const railAnimations = new Map();
  const railMotionEnabled = () => !reducedMotion.matches && preferences?.get().motionEnabled !== false;
  function stopRailMotion() {
    for (const animation of railAnimations.values()) animation.cancel();
    railAnimations.clear();
    railReturnAnimation?.cancel();
    railReturnAnimation = undefined;
    railReturnBounds = undefined;
  }
  const stopMotionPreference = preferences?.subscribe(() => { if (!railMotionEnabled()) stopRailMotion(); });
  let railSession;
  function updateRailSplit(split, session, expanded) {
    const changed = group.hasAttribute('data-dwe-rail-split') !== split;
    if (!changed && session === railSession && expanded) return;
    const startingPositions = changed && session === railSession && expanded && railMotionEnabled()
      ? [proxies[2], ...group.querySelectorAll('.dwe-shortcut-extensions > .dwe-extension-group'), floatDockHost]
        .filter(node => node?.getClientRects().length)
        .map(node => [node, node.getBoundingClientRect().top])
      : [];
    railSession = session;
    for (const animation of railAnimations.values()) animation.cancel();
    railAnimations.clear();
    group.toggleAttribute('data-dwe-rail-split', split);
    proxies[1].inert = split;
    for (const [node, top] of startingPositions) {
      const offset = top - node.getBoundingClientRect().top;
      if (!offset) continue;
      const animation = node.animate([{ translate: '0 ' + offset + 'px' }, { translate: '0 0px' }], {
        duration: 220, easing: 'cubic-bezier(.2,.65,.2,1)',
      });
      railAnimations.set(node, animation);
      animation.onfinish = () => {
        if (railAnimations.get(node) === animation) railAnimations.delete(node);
      };
    }
  }

  const extensionArea = extensionAreas.sidebarShortcuts;
  let extensionRoot;
  let extensionSession;
  if (preferences?.registry.buttons(extensionArea).length) {
    const host = document.createElement('div');
    host.className = 'dwe-shortcut-extensions';
    group.append(host);
    extensionRoot = reactDomClient.createRoot(host);
  }
  if (floatDockHost) group.append(floatDockHost);
  // Keep the controls mounted while the host swaps the conversation header.
  document.body.append(group);

  function position(corner) {
    if (anchor !== corner) {
      if (anchor) {
        anchor.removeAttribute('data-dwe-shortcut-offset');
        resize.unobserve(anchor);
      }
      anchor = corner;
      if (anchor) {
        anchor.setAttribute('data-dwe-shortcut-offset', '');
        resize.observe(anchor);
      }
    }
    group.toggleAttribute('data-dwe-shortcuts-detached', !anchor);
    if (!anchor) {
      group.style.removeProperty('--dwe-shortcut-available-width');
    } else {
      const bounds = anchor.getBoundingClientRect();
      const toolSize = Number.parseFloat(getComputedStyle(group).getPropertyValue('--dwe-tool-size')) || 28;
      const top = bounds.top + (bounds.height - toolSize) / 2;
      const right = document.documentElement.clientWidth - bounds.right + 2;
      group.style.setProperty('--dwe-shortcut-top', top + 'px');
      group.style.setProperty('--dwe-shortcut-right', right + 'px');
      group.style.setProperty('--dwe-shortcut-available-width', Math.max(toolSize, bounds.right - 10) + 'px');
    }
    const previous = railReturnBounds;
    railReturnBounds = undefined;
    if (!previous || group.hidden) return;
    const current = group.getBoundingClientRect();
    if (!current.width || (current.left === previous.left && current.top === previous.top)) return;
    const animation = group.animate([previous, current].map(({ left, top }) => ({
      left: left + 'px', top: top + 'px',
    })), { duration: 290, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    railReturnAnimation = animation;
    animation.onfinish = () => { if (railReturnAnimation === animation) railReturnAnimation = undefined; };
  }

  function positionBackdrop(sidebarColumn, conversation, sidebarLeft, fullscreenBounds) {
    const dark = document.body.hasAttribute('data-ds-dark-theme');
    if (conversation !== observedConversation || dark !== backdropDark) {
      document.body.style.setProperty('--dwe-conversation-backdrop-color', dark ? conversationBackground(conversation) : '');
      backdropDark = dark;
    }
    if (conversation !== observedConversation) {
      if (observedConversation) resize.unobserve(observedConversation);
      if (conversation) resize.observe(conversation);
      observedConversation = conversation;
    }
    if (sidebarColumn !== observedSidebarColumn) {
      if (observedSidebarColumn) resize.unobserve(observedSidebarColumn);
      if (sidebarColumn) resize.observe(sidebarColumn);
      observedSidebarColumn = sidebarColumn;
    }
    const bounds = fullscreenBounds ?? conversation?.getBoundingClientRect();
    const viewportRight = document.documentElement.clientWidth;
    const seam = bounds && Math.min(bounds.right, sidebarLeft ?? bounds.right);
    const width = bounds ? seam - bounds.left : 0;
    const visible = width > 0 && bounds.height > 0;
    group.toggleAttribute('data-dwe-shortcut-backdrop', visible);
    if (!visible) return;
    group.style.setProperty('--dwe-shortcut-backdrop-right', viewportRight - seam + 'px');
    group.style.setProperty('--dwe-shortcut-backdrop-top', bounds.top + 'px');
    group.style.setProperty('--dwe-shortcut-backdrop-height', bounds.height + 'px');
    group.style.setProperty('--dwe-shortcut-backdrop-available', width + 'px');
  }

  function showExpand() {
    const button = proxies[0];
    button.hidden = false;
    button.disabled = false;
    button.title = '展开右侧栏';
    button.setAttribute('aria-label', button.title);
    for (const attr of ['aria-pressed', 'aria-expanded', 'aria-keyshortcuts']) button.removeAttribute(attr);
    const glyph = button.firstElementChild?.hasAttribute('data-dwe-expand-fallback') && button.firstElementChild;
    if (!glyph) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('data-dwe-expand-fallback', '');
      mountIcon(svg, 'dock-to-sidebar');
      button.replaceChildren(svg);
    }
  }

  function clear(corner = null) {
    position(corner);
    for (const button of proxies) button.hidden = true;
    for (const source of sources) source?.removeAttribute('data-dwe-header-proxied');
    sources = [];
    wideStrip?.strip.removeAttribute('data-dwe-wide-tabs');
    wideStrip = undefined;
    if (observedStrip) resize.unobserve(observedStrip);
    observedStrip = undefined;
  }

  // The fullscreen padding is hit through panel::before. Ignore all dock,
  // shortcut and float descendants, including clicks that bubble from buttons.
  function collapseFromRail(event) {
    if (event.button !== 0 || event.defaultPrevented || event.target !== event.currentTarget ||
        !fullscreenPanel || fullscreenPanel.dataset.sidebarRightPanel !== 'fullscreen' ||
        !sidebarIsVisible()) return;
    if (event.currentTarget === fullscreenPanel) {
      const left = fullscreenPanel.getBoundingClientRect().left;
      const width = length(window.getComputedStyle(fullscreenPanel), 'paddingLeft');
      if (event.clientX < left || event.clientX >= left + width) return;
    }
    sidebar.toggleExpanded();
  }
  group.addEventListener('click', collapseFromRail);

  function sync() {
    frame = 0;
    const session = sidebar.mounted.getSnapshot();
    group.hidden = !session;
    const panel = session && document.querySelector(
      panelSelector + '[data-sidebar-right-session="' + CSS.escape(session) + '"]',
    );
    if (activePanel !== panel) activePanel?.removeAttribute('data-dwe-preview-split');
    activePanel = panel;
    const expanded = sidebarIsVisible();
    const panes = expanded && splitDockPair(sidebar.mountedSurface?.()?.layout);
    const actions = panes && sidebar.actionsFor?.(session);
    const split = Boolean(actions?.placeTab && actions.closeTab);
    panel?.toggleAttribute('data-dwe-preview-split', Boolean(panes));
    const splitIcon = split && (proxies[1].querySelector('svg') ?? panel.querySelector(splitSelector + ' svg'));
    paneControls.sync(panel, session, split ? panes.map(pane => pane.id) : [], splitIcon);
    updateRailSplit(split, session, expanded);
    const fullscreen = expanded && panel?.dataset.sidebarRightPanel === 'fullscreen';
    const railPanel = fullscreen ? panel : undefined;
    if (fullscreenPanel !== railPanel) {
      if (fullscreenPanel && !railPanel && !group.hidden && railMotionEnabled()) {
        railReturnBounds = group.getBoundingClientRect();
      }
      railReturnAnimation?.cancel();
      railReturnAnimation = undefined;
      fullscreenPanel?.removeEventListener('click', collapseFromRail);
      railPanel?.addEventListener('click', collapseFromRail);
      if (fullscreenPanel) resize.unobserve(fullscreenPanel);
      if (railPanel) resize.observe(railPanel);
      fullscreenPanel = railPanel;
    }
    group.toggleAttribute('data-dwe-shortcuts-fullscreen', Boolean(fullscreen));
    const railBounds = railPanel?.getBoundingClientRect();
    if (railBounds) group.style.setProperty('--dwe-shortcut-panel-left', railBounds.left + 'px');
    else group.style.removeProperty('--dwe-shortcut-panel-left');
    const sidebarColumn = panel?.closest('[data-rightbar-col]');
    const conversation = sidebarColumn?.previousElementSibling;
    const panelOpen = sidebar.isExpanded() && panel?.hasAttribute('data-sidebar-right-open');
    // The fullscreen rail sits just inside the panel's left edge. When
    // the left sidebar collapses, there is no longer room on that side.
    group.toggleAttribute('data-dwe-hide-thumbnails', !expanded || (fullscreen && railBounds.left < 72));
    const previewFullscreen = panelOpen && panel.dataset.sidebarRightPanel === 'fullscreen';
    const push = Boolean(panelOpen && !previewFullscreen);
    const sidebarLeft = push ? (sidebarColumn ?? panel).getBoundingClientRect().left : undefined;
    const viewportRight = document.documentElement.clientWidth;
    syncPreviewSidebar?.({ sessionId: session, panel, conversation, push,
      fullscreenPanel: previewFullscreen ? panel : undefined, rightGap: Math.max(0, viewportRight - (sidebarLeft ?? viewportRight)) });
    positionBackdrop(fullscreen ? null : sidebarColumn, conversation, expanded ? sidebarLeft : undefined, railBounds);
    let corner = conversation?.querySelector('header ' + cornerSelector);
    if (session && !expanded && !corner?.querySelector(expandSelector)) {
      corner = [...document.querySelectorAll(cornerSelector)].find(node => node.getClientRects().length
        && !node.closest('[hidden], [inert], [aria-hidden="true"]') && node.querySelector(expandSelector)) ?? corner;
    }
    const header = corner?.closest('header');
    if (header !== observedHeader) {
      if (observedHeader) resize.unobserve(observedHeader);
      if (header) resize.observe(header);
      observedHeader = header;
    }
    const chrome = expanded ? panel?.querySelector(chromeSelector) : null;
    const strip = chrome?.closest(stripSelector);
    if (!session || (expanded && !strip) || (!expanded && !header)) {
      clear(fullscreen ? null : corner);
      if (session && !expanded) showExpand();
      return;
    }

    const next = expanded ? sourceSelectors.map(selector => strip.querySelector('button' + selector))
      : [corner?.querySelector(expandSelector), null, null];
    if (!next[0] || (expanded && !next[2])) {
      clear(fullscreen ? null : corner);
      if (session && !expanded) showExpand();
      return;
    }
    for (const source of sources) {
      if (source && !next.includes(source)) source.removeAttribute('data-dwe-header-proxied');
    }
    sources = next;
    for (const source of sources) source?.setAttribute('data-dwe-header-proxied', '');
    const pane = strip?.closest('[data-dockkit-pane]');
    const splitButton = sources[1];
    if (wideStrip?.strip !== strip) wideStrip?.strip.removeAttribute('data-dwe-wide-tabs');
    wideStrip = undefined;
    if (pane && typeof nativeCanSplit === 'function') {
      wideStrip = { session, strip, pane, paneId: pane.dataset.dockkitPane, chrome,
        split: splitButton?.closest('[data-dockkit-split-control]') ?? splitButton };
      strip.setAttribute('data-dwe-wide-tabs', '');
    }
    if (strip !== observedStrip) {
      if (observedStrip) resize.unobserve(observedStrip);
      if (strip) resize.observe(strip);
      observedStrip = strip;
    }
    const blockedByWidth = !split && wideStrip && !hasSplitRoom(wideStrip);
    const menuIcon = header?.querySelector('button[class*="headerMenuButton"] svg');
    const iconSize = menuIcon?.getBoundingClientRect().width;
    const size = iconSize > 0 ? iconSize + 'px' : '';
    if (group.style.getPropertyValue('--dwe-shortcut-icon-size') !== size) {
      group.style.setProperty('--dwe-shortcut-icon-size', size);
    }
    for (const [index, button] of proxies.entries()) {
      const source = sources[index];
      button.hidden = !source && !(index === 1 && split);
      if (!source || (index === 1 && split)) continue;
      const label = source.getAttribute('aria-label') || '';
      const shortcut = source.getAttribute('aria-keyshortcuts');
      const reason = source.disabled ? source.parentElement?.getAttribute('aria-label') : null;
      button.disabled = source.disabled || (index === 1 && Boolean(blockedByWidth));
      button.title = [reason || label, shortcut].filter(Boolean).join(' · ');
      button.setAttribute('aria-label', label);
      for (const attribute of ['aria-pressed', 'aria-expanded']) {
        const value = source.getAttribute(attribute);
        if (value !== null) button.setAttribute(attribute, value);
        else button.removeAttribute(attribute);
      }
      if (shortcut) button.setAttribute('aria-keyshortcuts', shortcut);
      else button.removeAttribute('aria-keyshortcuts');
      const glyph = source.querySelector('svg');
      if (glyph && button.firstElementChild?.outerHTML !== glyph.outerHTML) button.replaceChildren(glyph.cloneNode(true));
    }
    position(fullscreen ? null : corner ?? (anchor?.isConnected ? anchor : null));
    if (extensionRoot && session !== extensionSession) {
      extensionSession = session;
      extensionRoot.render(react.createElement(ExtensionButtons, { preferences, area: extensionArea,
        context: Object.freeze({ sessionId: session }) }));
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(sync);
  }

  const resize = new ResizeObserver(schedule);
  const observer = new MutationObserver(records => {
    if (records.some(({ target, attributeName, addedNodes, removedNodes }) => target instanceof Element && !group.contains(target) &&
      !target.closest('.dwe-host, .dwe-preview-surface, .dwe-parked-hosts, .dwe-parked-preview-surfaces') &&
      (attributeName === 'data-ds-dark-theme' || target.closest(watched) || [...addedNodes, ...removedNodes].some(node =>
        node instanceof Element && (node.matches(watched) || node.querySelector(watched)))))) schedule();
  });
  observer.observe(document.body, {
    subtree: true, childList: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden', 'aria-label', 'aria-keyshortcuts', 'aria-pressed', 'aria-expanded', 'data-sidebar-right-panel',
      'data-sidebar-right-open', 'data-dockkit-split-blocked', 'data-sidebar-right-mode',
      'data-rightbar-collapsed', 'data-rightbar-fullscreen', 'aria-hidden', 'inert', 'data-ds-dark-theme'],
  });
  const stop = sidebar.mounted.subscribe(schedule);
  const stopTabs = sidebar.openTabs?.subscribe(schedule);
  window.addEventListener('resize', schedule);
  schedule();
  return () => {
    stop();
    stopTabs?.();
    observer.disconnect();
    resize.disconnect();
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
    stopMotionPreference?.();
    stopRailMotion();
    extensionRoot?.unmount();
    activePanel?.removeAttribute('data-dwe-preview-split');
    paneControls.sync();
    updateRailSplit(false, undefined, false);
    clear();
    fullscreenPanel?.removeEventListener('click', collapseFromRail);
    group.removeEventListener('click', collapseFromRail);
    group.remove();
    document.body.style.removeProperty('--dwe-conversation-backdrop-color');
    if (sidebar.canSplitPane === canSplitPane) sidebar.canSplitPane = nativeCanSplit;
  };
}
