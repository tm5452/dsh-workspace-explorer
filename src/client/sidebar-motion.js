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

export function installSidebarMotion(sidebar) {
  const root = document.documentElement;
  let allowed;
  let collectFrame;
  const instantFrames = new Map();
  const pushWidths = new WeakMap();
  const fullscreenBounds = new WeakMap();
  let fullscreenMotion;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOff = () => root.hasAttribute('data-dwe-motion-off');
  const fullscreenMotionEnabled = () => !motionOff() && !reducedMotion.matches;

  function dockFrames(panel) {
    return [...panel.querySelectorAll(dockItems + ':not([hidden])')];
  }

  function measureFullscreen(panel) {
    fullscreenBounds.set(panel, dockFrames(panel).map(item => [item, item.getBoundingClientRect()]));
  }

  const fullscreenResize = new ResizeObserver(records => {
    for (const { target } of records) if (target.matches(fullscreenPanel)) measureFullscreen(target);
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
    // A minmax track can render narrower than the requested right width.
    // Respect the center minimum even if a native grid transition is in flight.
    const centerMin = grid && !collapsed
      ? Number(frame.style.gridTemplateColumns.match(/minmax\(\s*(\d+)px\s*,\s*1fr\)/)?.[1] ?? 0) : 0;
    const targetWidth = Math.max(centerMin, width + columnWidth - (targetRight ?? (collapsed ? 0 : column.getBoundingClientRect().width)));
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
    fullscreenMotion.panel.style.removeProperty('--dwe-fullscreen-rail-offset');
    document.body.style.removeProperty('--dwe-fullscreen-rail-offset');
    fullscreenMotion = undefined;
  }

  function trackFullscreen(panel, animations) {
    const motion = fullscreenMotion = { panel, animations };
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
    const startWidth = fromPush ? pushWidths.get(panel) ?? bounds.width / 3 : 0;
    const edge = bounds.right - startWidth;
    const railWidth = Number.parseFloat(getComputedStyle(panel).paddingLeft) || 0;
    const railOffset = Math.max(0, edge - bounds.left - railWidth) + 'px';
    panel.style.setProperty('--dwe-fullscreen-rail-offset', railOffset);
    document.body.style.setProperty('--dwe-fullscreen-rail-offset', railOffset);
    panel.dataset.dweSidebarFullscreenEnter = '';
    const animations = [];
    const timing = { duration: 330, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' };
    for (const [item, rect] of fullscreenBounds.get(panel)) {
      const inset = Math.min(rect.width, edge - rect.left);
      if (inset <= 0) continue;
      animations.push(item.animate([{ clipPath: 'inset(0 0 0 ' + inset + 'px)' }, { clipPath: 'inset(0)' }], timing));
    }
    trackFullscreen(panel, animations);
  }

  function leaveFullscreen(panel) {
    stopFullscreen();
    fullscreenResize.unobserve(panel);
    if (!fullscreenMotionEnabled()) return;
    const before = fullscreenBounds.get(panel);
    if (!before?.length) return;
    const collapsed = !panel.hasAttribute('data-sidebar-right-open');
    if (collapsed) panel.dataset.dweSidebarFullscreenExit = '';
    const animations = [];
    const timing = { duration: 290, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' };
    for (const [item, previous] of before) {
      if (!item.isConnected || !previous.width) continue;
      if (collapsed) {
        animations.push(item.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 0 100%)' }], timing));
      } else {
        const current = item.getBoundingClientRect();
        if (!current.width) continue;
        const start = 'translateX(' + (previous.left - current.left) + 'px) scaleX(' + previous.width / current.width + ')';
        animations.push(item.animate([{ transform: start, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], timing));
      }
    }
    trackFullscreen(panel, animations);
  }

  function allowButtonMotion(event) {
    const button = event.target instanceof Element && event.target.closest(toggleButtons + ', button[data-sidebar-right-mode]');
    if (!button || button.disabled) return;
    const sessionId = sidebar.mounted.getSnapshot();
    const panel = sessionId && document.querySelector(
      '[data-sidebar-right-panel][data-sidebar-right-session="' + CSS.escape(sessionId) + '"]',
    );
    if (button.hasAttribute('data-sidebar-right-mode')) {
      if (fullscreenMotionEnabled()) {
        if (panel?.matches(fullscreenPanel)) measureFullscreen(panel);
        else if (panel?.dataset.sidebarRightPanel === 'push') pushWidths.set(panel, panel.getBoundingClientRect().width);
      }
      return;
    }
    if (!motionOff() || panel?.matches(fullscreenPanel)) return;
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
    // The dock slides independently. Commit the conversation grid once on
    // a track toggle, without interpolating the host's changing minmax bounds.
    for (const frame of new Set(records.map(record => record.target))) {
      if (allowed?.frame === frame) {
        startSidebarToggle(allowed);
        continue;
      }
      if (!frame.querySelector(':scope > [data-rightbar-col]')) continue;
      delete frame.dataset.dweRatioSlide;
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
    if (!active.some(record => record.attributeName === 'data-sidebar-right-panel')) {
      if (panel.matches(fullscreenPanel) && fullscreenMotionEnabled()) fullscreenResize.observe(panel);
      else {
        fullscreenResize.unobserve(panel);
        if (fullscreenMotion?.panel === panel) stopFullscreen();
      }
      return;
    }
    if (panel.matches(fullscreenPanel)) {
      enterFullscreen(panel, active.some(record => record.oldValue === 'push')
        && !active.some(record => record.attributeName === 'data-sidebar-right-open'));
    } else if (active.some(record => record.oldValue === 'fullscreen'
        || (record.attributeName === 'data-sidebar-right-open' && panel.dataset.sidebarRightPanel === 'fullscreen'))) {
      leaveFullscreen(panel);
    }
  });
  fullscreen.observe(document.body, { subtree: true, attributeOldValue: true,
    attributeFilter: ['data-sidebar-right-panel', 'data-sidebar-right-open'] });
  document.addEventListener('click', allowButtonMotion, true);
  function watchCurrentFullscreen() {
    fullscreenResize.disconnect();
    if (!fullscreenMotionEnabled()) return;
    const sessionId = sidebar.mounted.getSnapshot();
    if (!sessionId) return;
    const panel = document.querySelector(fullscreenPanel + '[data-sidebar-right-session="' + CSS.escape(sessionId) + '"]');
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
