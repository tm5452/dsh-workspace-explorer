import { unit } from './panel-stack.js';
const dockItems = ':is([data-dockkit-host="dock"], [data-dockkit-empty], [data-dockkit-divider])';
const panelSelector = '[data-sidebar-right-panel]';
const fullscreenPanel = '[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]';
const toggleButtons = 'button:is([data-sidebar-right-expand], [data-sidebar-right-toggle], [data-dwe-sidebar-toggle-proxy])';
const conversationWidthProperty = '--dwe-sidebar-conversation-width';

function rightTrackWidth(columns) {
  const match = typeof columns === 'string'
    && columns.match(/(?:^|\s)(?:minmax\(\s*0(?:px)?\s*,\s*)?(\d+(?:\.\d+)?)px\s*\)?\s*(?:\[[^\]]*\]\s*)*$/);
  return match ? Number(match[1]) : undefined;
}

export function installSidebarMotion(sidebar, syncStack) {
  const root = document.documentElement;
  let allowed;
  let collectFrame;
  const instantFrames = new Map();
  const pushBounds = new WeakMap();
  const fullscreenBounds = new WeakMap();
  let fullscreenMotion;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOff = () => root.hasAttribute('data-dwe-motion-off');
  const fullscreenMotionEnabled = () => !motionOff() && !reducedMotion.matches;

  function dockFrames(panel) {
    return [...panel.querySelectorAll(dockItems + ':not([hidden])')];
  }

  function rememberWindow(panel) {
    if (!panel?.matches('[data-sidebar-right-panel="push"][data-sidebar-right-open]')) return;
    const rect = panel.getBoundingClientRect();
    if (rect.width && rect.height) pushBounds.set(panel, {
      rect, radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0,
    });
  }

  function measureFullscreen(panel) {
    fullscreenBounds.set(panel, dockFrames(panel).map(item => [item, item.getBoundingClientRect()]));
  }

  const fullscreenResize = new ResizeObserver(records => {
    if (root.hasAttribute('data-dwe-stack-resizing')) return;
    for (const { target } of records) {
      if (target.matches(fullscreenPanel)) measureFullscreen(target);
      else rememberWindow(target);
    }
  });

  function releaseConversationWidth(motion) {
    if (!motion.conversation) return;
    delete motion.conversation.dataset.dweSidebarConversationLock;
    motion.conversation.style.removeProperty(conversationWidthProperty);
  }

  function stopMotion() {
    cancelAnimationFrame(collectFrame);
    const motion = allowed;
    allowed = undefined;
    if (!motion) return;
    delete motion.frame.dataset.dweSidebarTrackInstant;
    clearTimeout(motion.waitForToggle);
    motion.conversationTransition?.skipTransition();
    if (motion.fadeScope) delete motion.fadeScope.dataset.dweSidebarConversationFade;
    releaseConversationWidth(motion);
  }

  function crossfadeConversation(motion, collapsed, grid) {
    const { conversation, column, frame, width, columnWidth } = motion;
    if (!conversation) return;
    const targetRight = grid
      ? rightTrackWidth(frame.style.gridTemplateColumns) ?? rightTrackWidth(grid.effect?.getKeyframes().at(-1)?.gridTemplateColumns)
      : column.getBoundingClientRect().width;
    const targetWidth = width + columnWidth - (targetRight ?? (collapsed ? 0 : column.getBoundingClientRect().width));
    if (!Number.isFinite(targetWidth) || targetWidth <= 0 || Math.abs(targetWidth - width) < 1) {
      releaseConversationWidth(motion);
      return;
    }
    const commit = () => {
      if (allowed === motion) conversation.style.setProperty(conversationWidthProperty, targetWidth + 'px');
    };
    const content = collapsed && conversation.querySelector('[data-conversation-content] [data-conversation-scroll]');
    const scope = content && typeof content.startViewTransition === 'function' ? content : conversation;
    if (typeof scope.startViewTransition !== 'function' || !motionOff() || reducedMotion.matches) {
      commit();
      return;
    }
    motion.fadeScope = scope;
    scope.dataset.dweSidebarConversationFade = '';
    try {
      const transition = scope.startViewTransition(commit);
      motion.conversationTransition = transition;
      transition.ready.catch(() => {});
      return transition.finished;
    } catch {
      delete scope.dataset.dweSidebarConversationFade;
      motion.fadeScope = undefined;
      commit();
    }
  }

  function startSidebarToggle(motion) {
    if (allowed !== motion || motion.started) return;
    const collapsed = motion.frame.hasAttribute('data-rightbar-collapsed');
    if (collapsed === motion.wasCollapsed) return;
    motion.started = true;
    clearTimeout(motion.waitForToggle);
    const transitions = motion.frame.getAnimations().filter(animation => animation.transitionProperty === 'grid-template-columns');
    const grid = transitions.find(animation => animation.transitionProperty === 'grid-template-columns');
    const fade = crossfadeConversation(motion, collapsed, grid);
    Promise.allSettled([...transitions.map(animation => animation.finished), fade]).then(() => {
      if (allowed === motion) stopMotion();
    });
  }

  function stopFullscreen() {
    if (!fullscreenMotion) return;
    for (const animation of fullscreenMotion.animations) animation.cancel();
    delete fullscreenMotion.panel.dataset.dweSidebarFullscreenEnter;
    delete fullscreenMotion.panel.dataset.dweSidebarFullscreenExit;
    delete fullscreenMotion.panel.dataset.dweSidebarRestore;
    fullscreenMotion.panel.style.removeProperty('--dwe-fullscreen-rail-offset');
    fullscreenMotion.rail?.style.removeProperty('--dwe-fullscreen-rail-offset');
    fullscreenMotion = undefined;
  }

  function trackFullscreen(panel, animations, rail) {
    const motion = fullscreenMotion = { panel, animations, rail };
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (fullscreenMotion === motion) stopFullscreen();
    });
  }

  function enterFullscreen(panel, fromPush) {
    stopFullscreen();
    if (!fullscreenMotionEnabled()) return;
    const bounds = panel.getBoundingClientRect();
    if (!bounds.width) return;
    measureFullscreen(panel);
    fullscreenResize.observe(panel);
    const previous = fromPush && pushBounds.get(panel);
    pushBounds.delete(panel);
    const edge = previous?.rect.left ?? bounds.right - (fromPush ? bounds.width / 3 : 0);
    const railWidth = Number.parseFloat(getComputedStyle(panel).paddingLeft) || 0;
    const railOffset = Math.max(0, edge - bounds.left - 110 * unit) + 'px';
    panel.style.setProperty('--dwe-fullscreen-rail-offset', railOffset);
    const rail = document.querySelector('.dwe-sidebar-header-controls');
    rail?.style.setProperty('--dwe-fullscreen-rail-offset', railOffset);
    panel.dataset.dweSidebarFullscreenEnter = '';
    const animations = [];
    const timing = { duration: 330, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' };
    for (const [item, rect] of fullscreenBounds.get(panel)) {
      // Anchor the native tab row to the old upper window. Reveal more
      // rows and columns as it grows instead of stretching text or taking
      // a snapshot of the lower reader. Preserve the live split ratio.
      const start = previous?.rect;
      const dockLeft = bounds.left + railWidth;
      const dockWidth = Math.max(1, bounds.width - railWidth);
      const x = (rect.left - dockLeft) / dockWidth;
      const y = (rect.top - bounds.top) / Math.max(1, bounds.height);
      const startWidth = start?.width ?? Math.max(0, bounds.right - edge);
      const startHeight = start?.height ?? bounds.height;
      const dx = edge + x * startWidth - rect.left;
      const dy = (start?.top ?? bounds.top) + y * startHeight - rect.top;
      const right = Math.max(0, rect.width * (1 - startWidth / dockWidth));
      const bottom = Math.max(0, rect.height * (1 - startHeight / Math.max(1, bounds.height)));
      const radius = previous?.radius || 0;
      const l = rect.left <= dockLeft + 1 ? radius : 0;
      const r = rect.right >= bounds.right - 1 ? radius : 0;
      const corners = [l, r, r, l].join('px ') + 'px';
      animations.push(item.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px)', clipPath: 'inset(0 ' + right + 'px ' + bottom + 'px 0 round ' + corners + ')' },
        { transform: 'none', clipPath: 'inset(0 round 0px)' },
      ], timing));
    }
    trackFullscreen(panel, animations, rail);
  }

  function leaveFullscreen(panel) {
    stopFullscreen();
    if (!fullscreenMotionEnabled()) return;
    fullscreenResize.observe(panel);
    const before = fullscreenBounds.get(panel);
    if (!before?.length) return;
    const collapsed = !panel.hasAttribute('data-sidebar-right-open');
    if (collapsed) panel.dataset.dweSidebarFullscreenExit = '';
    else panel.dataset.dweSidebarRestore = '';
    const bounds = panel.getBoundingClientRect();
    const radius = getComputedStyle(panel).borderTopLeftRadius;
    const animations = [];
    const timing = { duration: 290, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' };
    for (const [item, previous] of before) {
      if (!item.isConnected || !previous.width) continue;
      if (collapsed) {
        animations.push(item.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 0 100%)' }], timing));
      } else {
        const current = item.getBoundingClientRect();
        if (!current.width || !current.height || !previous.height) continue;
        const start = 'translate(' + (previous.left - current.left) + 'px,' + (previous.top - current.top)
          + 'px) scale(' + (previous.width / current.width) + ',' + (previous.height / current.height) + ')';
        const left = current.left <= bounds.left + 1 ? radius : '0px';
        const right = current.right >= bounds.right - 1 ? radius : '0px';
        animations.push(item.animate([
          { transform: start, transformOrigin: '0 0', clipPath: 'inset(0 round 0px)' },
          { transform: 'none', transformOrigin: '0 0', clipPath: 'inset(0 round ' + [left, right, right, left].join(' ') + ')' },
        ], timing));
      }
    }
    trackFullscreen(panel, animations);
  }

  function allowButtonMotion(event) {
    const button = event.target instanceof Element && event.target.closest(toggleButtons + ', button[data-sidebar-right-mode], button[data-dwe-mode-proxy]');
    if (!button || button.disabled) return;
    const sessionId = sidebar.mounted.getSnapshot();
    const panel = sessionId && document.querySelector(
      '[data-sidebar-right-panel][data-sidebar-right-session="' + CSS.escape(sessionId) + '"]',
    );
    if (button.hasAttribute('data-sidebar-right-mode') || button.hasAttribute('data-dwe-mode-proxy')) {
      if (fullscreenMotionEnabled()) {
        if (panel?.hasAttribute('data-dwe-overlay')) {
          const rect = panel.getBoundingClientRect();
          pushBounds.set(panel, { rect, radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0 });
        } else if (panel?.matches(fullscreenPanel)) measureFullscreen(panel);
        else rememberWindow(panel);
      }
      return;
    }
    if (!motionOff() || panel?.matches(fullscreenPanel) || panel?.hasAttribute?.('data-dwe-overlay')) return;
    const column = panel?.closest('[data-rightbar-col]');
    const frame = column?.parentElement;
    if (!frame || (panel.dataset.sidebarRightPanel === 'fullscreen' && !sidebar.isExpanded())) return;

    const conversation = column.previousElementSibling;
    const width = conversation?.getBoundingClientRect().width;
    const columnWidth = column.getBoundingClientRect().width;
    const wasCollapsed = frame.hasAttribute('data-rightbar-collapsed');
    // A tab selected during the slide must not inherit permission to animate.
    stopMotion();
    cancelAnimationFrame(instantFrames.get(frame));
    instantFrames.delete(frame);
    const motion = { frame, column, width, columnWidth, wasCollapsed,
      conversation: width > 0 ? conversation : undefined };
    allowed = motion;
    if (motion.conversation) {
      conversation.style.setProperty(conversationWidthProperty, width + 'px');
      conversation.dataset.dweSidebarConversationLock = '';
    }
    frame.dataset.dweSidebarTrackInstant = '';
    collectFrame = requestAnimationFrame(() => startSidebarToggle(motion));
    motion.waitForToggle = setTimeout(() => { if (allowed === motion && !motion.started) stopMotion(); }, 500);
  }

  const track = new MutationObserver(records => {
    for (const frame of new Set(records.map(record => record.target))) {
      // Settle the conversation once. Animating the grid would rewrap
      // every message and notify the sidebar observers on every frame.
      if (!motionOff() && !frame.querySelector(
        ':scope > [data-rightbar-col] [data-sidebar-right-panel="push"]:not([hidden] *) > .dwe-panel-layer',
      )) continue;
      if (allowed?.frame === frame) {
        startSidebarToggle(allowed);
        continue;
      }
      if (!frame.querySelector(':scope > [data-rightbar-col]')) continue;
      cancelAnimationFrame(instantFrames.get(frame));
      frame.dataset.dweSidebarTrackInstant = '';
      instantFrames.set(frame, requestAnimationFrame(() => {
        instantFrames.set(frame, requestAnimationFrame(() => {
          delete frame.dataset.dweSidebarTrackInstant;
          instantFrames.delete(frame);
        }));
      }));
    }
  });
  track.observe(root, { subtree: true, attributeFilter: ['data-rightbar-collapsed'] });
  function clearInstantFrames() {
    for (const [frame, request] of instantFrames) {
      cancelAnimationFrame(request);
      delete frame.dataset.dweSidebarTrackInstant;
    }
    instantFrames.clear();
  }
  const preferences = new MutationObserver(() => {
    stopMotion();
    stopFullscreen();
    clearInstantFrames();
    watchCurrentFullscreen();
  });
  preferences.observe(root, { attributeFilter: ['data-dwe-motion-off'] });
  const fullscreen = new MutationObserver(records => {
    const sessionId = sidebar.mounted.getSnapshot();
    const active = records.filter(({ target }) => target.matches(panelSelector) && target.dataset.sidebarRightSession === sessionId);
    const panel = active[0]?.target;
    if (!panel || panel.closest('[hidden]')) return;
    syncStack?.(panel);
    if (panel.hasAttribute('data-dwe-overlay') || panel.closest('[data-dwe-sidebar-handoff]')) {
      fullscreenResize.unobserve(panel);
      stopFullscreen();
      return;
    }
    if (!active.some(record => record.attributeName === 'data-sidebar-right-panel' ||
        (record.attributeName === 'data-dwe-overlay' && panel.matches(fullscreenPanel)))) {
      if (panel.hasAttribute('data-sidebar-right-open') && fullscreenMotionEnabled()) fullscreenResize.observe(panel);
      else {
        fullscreenResize.unobserve(panel);
        if (fullscreenMotion?.panel === panel) stopFullscreen();
      }
      return;
    }
    if (panel.matches(fullscreenPanel)) {
      enterFullscreen(panel, active.some(record => record.oldValue === 'push' || record.attributeName === 'data-dwe-overlay')
        && !active.some(record => record.attributeName === 'data-sidebar-right-open'));
    } else if (active.some(record => record.oldValue === 'fullscreen'
        || (record.attributeName === 'data-sidebar-right-open' && panel.dataset.sidebarRightPanel === 'fullscreen'))) {
      leaveFullscreen(panel);
    }
  });
  fullscreen.observe(document.body, { subtree: true, attributeOldValue: true,
    attributeFilter: ['data-sidebar-right-panel', 'data-sidebar-right-open', 'data-dwe-overlay'] });
  document.addEventListener('click', allowButtonMotion, true);
  function watchCurrentFullscreen() {
    fullscreenResize.disconnect();
    if (!fullscreenMotionEnabled()) return;
    const sessionId = sidebar.mounted.getSnapshot();
    if (!sessionId) return;
    const panel = document.querySelector('[data-sidebar-right-panel][data-sidebar-right-open][data-sidebar-right-session="' + CSS.escape(sessionId) + '"]');
    if (panel) fullscreenResize.observe(panel);
  }
  watchCurrentFullscreen();
  const disposeSwitch = sidebar.mounted.subscribe(() => {
    stopMotion();
    stopFullscreen();
    watchCurrentFullscreen();
  });
  return () => {
    stopMotion();
    stopFullscreen();
    disposeSwitch();
    track.disconnect();
    preferences.disconnect();
    fullscreen.disconnect();
    fullscreenResize.disconnect();
    clearInstantFrames();
    document.removeEventListener('click', allowButtonMotion, true);
  };
}
