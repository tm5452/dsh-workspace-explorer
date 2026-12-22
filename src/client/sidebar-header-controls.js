import { observeSidebarColumn } from './conversation-layout.js';
import { sidebarTrackWidth, railOffset } from './sidebar-width.js';
import { unit } from './panel-stack.js';
import { extensionAreas } from '../extensions/registry.js';
import { ExtensionButtons } from '../ui/extension-controls.js';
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

export function installSidebarHeaderControls(sidebar, preferences, floatDockHost, mergePane, syncPreviewSidebar, syncDrawer, toggleDrawerMode) {
  const group = document.createElement('div');
  group.className = 'dwe-sidebar-header-controls';
  group.setAttribute('data-dwe-shortcuts-detached', '');
  group.setAttribute('data-dwe-hide-thumbnails', '');
  let sources = [], marked = [];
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

  // Keep the action and accessibility state on the native proxy. The
  // drawing is independent of the host's icon font and title-bar theme.
  function panelIcon(index) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 26 26');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-width', '2');
    svg.innerHTML = index === 2
      ? '<path d="M2 8V5Q2 2 5 2H8 M18 2H21Q24 2 24 5V8 M24 18V21Q24 24 21 24H18 M8 24H5Q2 24 2 21V18"/>'
      : '<rect x="1" y="2" width="24" height="22" rx="4"/><path d="M' + (index ? 13 : 18) + ' 2V24"/>';
    return svg;
  }
  const proxies = sourceSelectors.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    if (index === 0) button.setAttribute('data-dwe-sidebar-toggle-proxy', '');
    if (index === 1) button.setAttribute('data-dwe-split-proxy', '');
    if (index === 2) button.setAttribute('data-dwe-mode-proxy', '');
    button.hidden = true;
    button.addEventListener('click', () => {
      if (index === 0) {
        const session = sidebar.mounted.getSnapshot();
        if (sidebarIsVisible() && sources[0]?.matches(toggleSelector)) sidebar.toggleExpanded();
        else openSidebar(sidebar, session, { recover: true });
        schedule();
        return;
      }
      if (index === 2 && toggleDrawerMode?.()) return;
      const source = sources[index];
      if (index === 1 && wideStrip && !hasSplitRoom(wideStrip)) return;
      if (index === 2 && source?.isConnected && !source.disabled && sidebar.isFullscreen && sidebar.enterFullscreen && sidebar.exitFullscreen) {
        if (sidebar.isFullscreen()) sidebar.exitFullscreen();
        else sidebar.enterFullscreen();
        return;
      }
      if (source?.isConnected) source.click();
    });
    button.append(panelIcon(index));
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

  function position(corner, edge, panelTop) {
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
    group.toggleAttribute('data-dwe-shortcuts-detached', !anchor && edge === undefined);
    const width = document.documentElement.clientWidth;
    const left = edge !== undefined ? activePanel?.closest('[data-rightbar-col]')?.previousElementSibling?.getBoundingClientRect().left : 0;
    const right = edge !== undefined ? railOffset(width - edge, width - (left || 0)) : 40 * unit;
    if (edge !== undefined) group.style.setProperty('--dwe-shortcut-top', panelTop + 'px');
    else group.style.removeProperty('--dwe-shortcut-top');
    group.style.setProperty('--dwe-shortcut-right', right + 'px');
    group.style.setProperty('--dwe-shortcut-available-width', Math.max(49 * unit, width - right - 8) + 'px');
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

  function releaseGeometry() {
    observedConversation?.removeAttribute('data-dwe-scroll-extension');
    observedConversation?.style.removeProperty('--dwe-scroll-extension');
    observedSidebarColumn?.style.removeProperty('--dwe-left-column');
  }

  function positionBackdrop(sidebarColumn, conversation, sidebarLeft, fullscreenBounds) {
    if (conversation !== observedConversation || sidebarColumn !== observedSidebarColumn) releaseGeometry();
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
    const center = conversation?.getBoundingClientRect();
    const bounds = fullscreenBounds ?? center;
    const viewportRight = document.documentElement.clientWidth;
    if (center && sidebarColumn) {
      // DSH retains its right grid track behind fullscreen. Preserve the
      // scroll gutter too, avoiding two unnecessary message reflows.
      const extension = sidebarLeft === undefined && !fullscreenBounds ? 0 : Math.max(0, viewportRight - center.right);
      sidebarColumn.style.setProperty('--dwe-left-column', center.left + 'px');
      if (!extension || !conversation.hasAttribute('data-dwe-reflow-hold')) {
        conversation.toggleAttribute('data-dwe-scroll-extension', extension > 0);
        if (extension > 0) conversation.style.setProperty('--dwe-scroll-extension', extension + 'px');
        else conversation.style.removeProperty('--dwe-scroll-extension');
      }
    }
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
  }

  function clear(corner = null, edge, top) {
    position(corner, edge, top);
    for (const button of proxies) button.hidden = true;
    for (const source of marked) source?.removeAttribute('data-dwe-header-proxied');
    marked = [];
    sources = [];
    wideStrip?.strip.removeAttribute('data-dwe-wide-tabs');
    wideStrip = undefined;
    if (observedStrip) resize.unobserve(observedStrip);
    observedStrip = undefined;
  }

  function sync() {
    frame = 0;
    if (document.documentElement.hasAttribute('data-dwe-stack-resizing')) return;
    const session = sidebar.mounted.getSnapshot();
    if (group.hidden !== !session) group.hidden = !session;
    const panel = session && (activePanel?.isConnected && activePanel.dataset.sidebarRightSession === session
      ? activePanel : (shellColumn ?? document).querySelector(panelSelector + '[data-sidebar-right-session="' + CSS.escape(session) + '"]'));
    if (activePanel !== panel) activePanel?.removeAttribute('data-dwe-preview-split');
    activePanel = panel;
    syncDrawer?.(panel);
    const overlay = panel?.hasAttribute('data-dwe-overlay');
    const expanded = sidebarIsVisible();
    const panes = panel && splitDockPair(sidebar.mountedSurface?.()?.layout);
    const actions = panes && sidebar.actionsFor?.(session);
    const split = Boolean(actions?.placeTab && actions.closeTab);
    panel?.toggleAttribute('data-dwe-preview-split', Boolean(panes));
    const splitIcon = split && (proxies[1].querySelector('svg') ?? panel.querySelector(splitSelector + ' svg'));
    paneControls.sync(panel, session, split ? panes.map(pane => pane.id) : [], splitIcon);
    updateRailSplit(split && expanded, session, expanded);
    const fullscreen = expanded && !overlay && panel?.dataset.sidebarRightPanel === 'fullscreen';
    const railPanel = fullscreen ? panel : undefined;
    if (fullscreenPanel !== railPanel) {
      if (fullscreenPanel && !railPanel && !group.hidden && railMotionEnabled()) {
        railReturnBounds = group.getBoundingClientRect();
      }
      railReturnAnimation?.cancel();
      railReturnAnimation = undefined;
      if (fullscreenPanel) resize.unobserve(fullscreenPanel);
      if (railPanel) resize.observe(railPanel);
      fullscreenPanel = railPanel;
    }
    group.toggleAttribute('data-dwe-shortcuts-fullscreen', Boolean(fullscreen));
    const sidebarColumn = panel?.closest('[data-rightbar-col]') ?? shellColumn;
    const conversation = sidebarColumn?.previousElementSibling;
    const railBounds = railPanel?.getBoundingClientRect();
    if (railBounds) group.style.setProperty('--dwe-shortcut-panel-left', railBounds.left + 'px');
    else group.style.removeProperty('--dwe-shortcut-panel-left');
    const panelOpen = sidebar.isExpanded() && panel?.hasAttribute('data-sidebar-right-open');
    // The fullscreen rail sits just inside the panel's left edge. When
    // the left sidebar collapses, there is no longer room on that side.
    group.toggleAttribute('data-dwe-hide-thumbnails', !expanded || (fullscreen && railBounds.left < 72));
    const previewFullscreen = panelOpen && !overlay && panel.dataset.sidebarRightPanel === 'fullscreen';
    const push = Boolean(panelOpen && !previewFullscreen);
    const sidebarLeft = push && !overlay ? (sidebarColumn ?? panel).getBoundingClientRect().left : undefined;
    // Use the final column width for the drawer target, never its moving
    // grid track. The shortcut buttons can then reverse with the drawer.
    const settled = push && sidebarTrackWidth(panel);
    const railLeft = settled ? document.documentElement.clientWidth - settled : sidebarLeft;
    const panelTop = push ? panel.getBoundingClientRect().top : undefined;
    const viewportRight = document.documentElement.clientWidth;
    syncPreviewSidebar?.({ sessionId: session, panel, conversation, push,
      fullscreenPanel: previewFullscreen ? panel : undefined, rightGap: Math.max(0, viewportRight - (sidebarLeft ?? viewportRight)) });
    positionBackdrop(sidebarColumn, conversation, expanded ? sidebarLeft : undefined, railBounds);
    let corner = observedHeader?.isConnected && conversation?.contains(observedHeader) &&
      !observedHeader.closest('[hidden], [inert], [aria-hidden="true"]') ? observedHeader.querySelector(cornerSelector) : null;
    corner ??= conversation?.querySelector('header ' + cornerSelector + ':not([hidden] *, [inert] *, [aria-hidden="true"] *)');
    if (session && !expanded && !corner?.querySelector(expandSelector)) {
      corner = [...(conversation ?? document).querySelectorAll(cornerSelector)].find(node => node.getClientRects().length
        && !node.closest('[hidden], [inert], [aria-hidden="true"]') && node.querySelector(expandSelector)) ?? corner;
    }
    const header = corner?.closest('header');
    watchHeader(header, conversation);
    if (header !== observedHeader) {
      if (observedHeader) resize.unobserve(observedHeader);
      if (header) resize.observe(header);
      observedHeader = header;
    }
    // Keep the dock strip budget and merge buttons stable even if the
    // conversation's expand button hasn't mounted yet.
    const chrome = panel?.querySelector(chromeSelector + ':not([hidden] *)');
    const strip = chrome?.closest(stripSelector);
    const dock = sourceSelectors.map(selector => strip?.querySelector('button' + selector));
    const expand = !expanded && corner?.querySelector(expandSelector);
    const next = expand ? [...dock, expand] : dock;
    for (const source of marked) {
      if (source && !next.includes(source)) source.removeAttribute('data-dwe-header-proxied');
    }
    for (const source of next) {
      if (source && !marked.includes(source)) source.setAttribute('data-dwe-header-proxied', '');
    }
    marked = next;
    sources = expanded ? dock : [expand || null, null, null];
    const pane = strip?.closest('[data-dockkit-pane]');
    const splitButton = dock[1];
    if (wideStrip?.strip !== strip) wideStrip?.strip.removeAttribute('data-dwe-wide-tabs');
    wideStrip = undefined;
    if (pane && typeof nativeCanSplit === 'function') {
      wideStrip = { session, strip, pane, paneId: pane.dataset.dockkitPane, chrome,
        split: splitButton?.closest('[data-dockkit-split-control]') ?? splitButton };
      strip.toggleAttribute('data-dwe-wide-tabs', true);
    }
    if (strip !== observedStrip) {
      if (observedStrip) resize.unobserve(observedStrip);
      if (strip) resize.observe(strip);
      observedStrip = strip;
    }
    if (!session || !sources[0] || (expanded && !sources[2] && !overlay)) {
      position(fullscreen ? null : corner, railLeft, panelTop);
      for (const button of proxies) button.hidden = true;
      if (session && !expanded) showExpand();
      return;
    }
    const blockedByWidth = expanded && !split && wideStrip && !hasSplitRoom(wideStrip);
    for (const [index, button] of proxies.entries()) {
      const source = sources[index];
      const hidden = !source && !(index === 1 && split);
      if (button.hidden !== hidden) button.hidden = hidden;
      if (!source || (index === 1 && split)) continue;
      const label = index === 2 && overlay ? '展开全屏' : source.getAttribute('aria-label') || '';
      const shortcut = source.getAttribute('aria-keyshortcuts');
      const reason = source.disabled ? source.parentElement?.getAttribute('aria-label') : null;
      const disabled = source.disabled || (index === 1 && Boolean(blockedByWidth));
      if (button.disabled !== disabled) button.disabled = disabled;
      const title = [reason || label, shortcut].filter(Boolean).join(' · ');
      if (button.title !== title) button.title = title;
      for (const attribute of ['aria-label', 'aria-pressed', 'aria-expanded', 'aria-keyshortcuts']) {
        const value = attribute === 'aria-label' && index === 2 ? label : source.getAttribute(attribute);
        if (button.getAttribute(attribute) === value) continue;
        if (value !== null) button.setAttribute(attribute, value);
        else button.removeAttribute(attribute);
      }
      // In fullscreen the mode action returns to the two floating panels.
      if (index === 2 && button.dataset.fullscreen !== String(fullscreen)) {
        button.dataset.fullscreen = String(fullscreen);
        button.replaceChildren(fullscreen ? source.querySelector('svg')?.cloneNode(true) ?? panelIcon(index) : panelIcon(index));
      }
    }
    position(fullscreen ? null : corner ?? (anchor?.isConnected ? anchor : null),
      railLeft, panelTop);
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
  if (floatDockHost) resize.observe(floatDockHost);
  // A closed rightbar marks the entire shell as collapsed. Watching
  // descendants of that flag used to run a layout pass per token.
  const observer = new MutationObserver(records => {
    if (records.some(({ target, attributeName }) =>
      !target.closest('.dwe-host, .dwe-panel-layer, .dwe-preview-surface') &&
      (!target.closest('[data-sidebar-right-tab]') || (attributeName && target.matches('[data-sidebar-right-tab]'))))) schedule();
  });
  const chrome = { subtree: true, childList: true, attributeFilter: [
    'disabled', 'hidden', 'aria-label', 'aria-keyshortcuts', 'aria-pressed', 'aria-expanded',
    'data-sidebar-right-panel', 'data-sidebar-right-open', 'data-dockkit-split-blocked',
    'data-sidebar-right-mode', 'aria-hidden', 'inert',
  ] };
  let shellColumn;
  const headerWatch = new MutationObserver(records => {
    if (records.some(({ target }) => !target.closest('[data-conversation-scroll], [data-chat-flow]'))) schedule();
  });
  function watchHeader(header, center) {
    headerWatch.disconnect();
    if (!header) {
      if (center) headerWatch.observe(center, { childList: true, subtree: true });
      return;
    }
    headerWatch.observe(header, chrome);
    for (let node = header.parentElement; node && node !== shellColumn?.parentElement; node = node.parentElement) {
      headerWatch.observe(node, { childList: true, attributeFilter: ['data-phase', 'hidden', 'inert'] });
    }
  }
  const stopColumn = observeSidebarColumn(observer, chrome, column => {
    shellColumn = column;
    observer.observe(column.parentElement, { attributeFilter: ['data-rightbar-collapsed', 'data-rightbar-fullscreen', 'data-sidebar-collapsed'] });
    observer.observe(document.body, { attributeFilter: ['data-ds-dark-theme'] });
    schedule();
  });
  const stop = sidebar.mounted.subscribe(schedule);
  const stopTabs = sidebar.openTabs?.subscribe(schedule);
  window.addEventListener('resize', schedule);
  document.addEventListener('dwe-stack-settled', schedule);
  schedule();
  return () => {
    stop();
    stopTabs?.();
    stopColumn();
    headerWatch.disconnect();
    resize.disconnect();
    window.removeEventListener('resize', schedule);
    document.removeEventListener('dwe-stack-settled', schedule);
    cancelAnimationFrame(frame);
    stopMotionPreference?.();
    stopRailMotion();
    extensionRoot?.unmount();
    releaseGeometry();
    activePanel?.removeAttribute('data-dwe-preview-split');
    paneControls.sync();
    updateRailSplit(false, undefined, false);
    clear();
    group.remove();
    document.body.style.removeProperty('--dwe-conversation-backdrop-color');
    if (sidebar.canSplitPane === canSplitPane) sidebar.canSplitPane = nativeCanSplit;
  };
}
