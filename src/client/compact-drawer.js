import { maxDrawerWidth } from './sidebar-width.js';

// Reserve a usable conversation before the native grid clamps the right track.
export function drawerGeometry(viewport, left, preferred, explicitFullscreen = false) {
  const room = Math.max(0, viewport - left);
  const wanted = Math.max(300, preferred || Math.round(room * .65));
  if (explicitFullscreen || room >= Math.max(840, (preferred || 0) + 400)) return null;
  return { width: Math.min(maxDrawerWidth(room), wanted), left };
}

export function installCompactDrawer(sidebar, getWidth) {
  const controller = new AbortController();
  const options = { signal: controller.signal, capture: true, passive: true };
  let panel, frame, conversation, lastDockShown, lastWidth, lastLeft, lastOpen, lastFull, preferred, overlay;
  let closeFrame, closeTimer, settle, animation, frozen, restoreLeft, restoreTimer, bridge, manual;
  const observer = new MutationObserver(update);

  function cancelClose() {
    cancelAnimationFrame(closeFrame);
    clearTimeout(closeTimer);
    closeFrame = closeTimer = undefined;
  }

  function release(animate) {
    clearTimeout(settle);
    if (!frozen) return;
    conversation.removeAttribute('data-dwe-reflow-hold');
    conversation.style.removeProperty('--dwe-held-width');
    const { width, changed } = frozen;
    frozen = null;
    if (!animate || !changed || document.documentElement.hasAttribute('data-dwe-motion-off') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dx = (width - conversation.clientWidth) / 2;
    if (Math.abs(dx) < 1) return;
    animation?.cancel();
    const content = conversation.querySelector('[data-phase="active"] [data-conversation-content]') ?? conversation;
    animation = content.animate([{ transform: 'translateX(' + dx + 'px)', opacity: .72 },
      { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.22,.75,.24,1)' });
  }

  // Only the conversation is held at its last laid-out width. The drawer
  // and rail remain right anchored and follow every resize immediately.
  function hold(changed) {
    if (!conversation || !lastWidth) return;
    if (!frozen) {
      const width = lastWidth - lastLeft - (overlay || !lastOpen ? 0 : preferred || 0);
      if (width < 1) return;
      frozen = { width, changed };
      conversation.style.setProperty('--dwe-held-width', width + 'px');
      conversation.setAttribute('data-dwe-reflow-hold', '');
    }
    frozen.changed ||= changed;
    clearTimeout(settle);
    settle = setTimeout(() => release(true), 95);
  }

  function releaseBridge() {
    const previous = bridge;
    bridge = undefined;
    if (previous && !manual) sidebar.actionsFor?.(previous)?.setMode?.(previous, 'push');
    manual = false;
  }

  function reset() {
    observer.disconnect();
    cancelClose();
    release(false);
    animation?.cancel();
    clearTimeout(restoreTimer);
    releaseBridge();
    frame?.removeAttribute('data-dwe-center-only');
    frame?.removeAttribute('data-dwe-wide-frame');
    frame?.style.removeProperty('--dwe-wide-width');
    panel?.style.removeProperty('--dwe-wide-width');
    frame?.removeAttribute('data-dwe-overlay-frame');
    frame?.style.removeProperty('--dwe-left-track');
    panel?.removeAttribute('data-dwe-overlay');
    panel?.style.removeProperty('--dwe-overlay-width');
    panel = frame = conversation = lastWidth = lastLeft = lastOpen = lastFull = preferred = overlay = restoreLeft = undefined;
  }

  function update() {
    if (!frame || document.documentElement.hasAttribute('data-dwe-stack-resizing')) return;
    const viewport = window.innerWidth;
    const rawLeft = parseFloat(frame.style.gridTemplateColumns) || 0;
    const open = Boolean(panel?.hasAttribute('data-sidebar-right-open'));
    const centered = !open && viewport < 1024 && rawLeft === 0 &&
      frame.hasAttribute('data-sidebar-collapsed') && frame.hasAttribute('data-rightbar-collapsed');
    frame.toggleAttribute('data-dwe-center-only', centered);
    if (!open) {
      cancelClose();
      release(false);
      animation?.cancel();
      if (conversation?.hasAttribute('data-dwe-scroll-extension')) {
        conversation.removeAttribute('data-dwe-scroll-extension');
        conversation.style.removeProperty('--dwe-scroll-extension');
      }
    }
    const resized = lastWidth && viewport !== lastWidth;
    const desktop = !frame.hasAttribute('data-sidebar-drawer');
    // The host clears narrowExpanded on first open and breakpoint changes.
    // Keep watching the grid even when no right panel has mounted yet.
    const dockShown = frame.hasAttribute('data-rightbar-fullscreen') || !frame.hasAttribute('data-rightbar-collapsed');
    const opening = (open && !lastOpen) || (dockShown && lastDockShown === false);
    lastDockShown = dockShown;
    const crossing = resized && (lastWidth >= 1024 || (lastWidth < 768) !== (viewport < 768));
    if (desktop && viewport < 1024 && lastLeft >= 264 &&
        (opening || (crossing && viewport - lastLeft >= 400))) {
      restoreLeft = lastLeft;
      clearTimeout(restoreTimer);
      restoreTimer = setTimeout(() => { restoreLeft = undefined; }, 180);
    }
    if (!desktop || viewport >= 1024 || (resized && viewport - restoreLeft < 400)) restoreLeft = undefined;
    let left = rawLeft;
    if (restoreLeft && rawLeft < 264 && frame.hasAttribute('data-sidebar-collapsed')) {
      left = restoreLeft;
      restoreLeft = undefined;
      getWidth?.()?.restoreLeft?.();
    } else if (desktop && resized && viewport < lastWidth && rawLeft >= 264 &&
        viewport - rawLeft < 400 && !frame.hasAttribute('data-sidebar-collapsed')) {
      restoreLeft = undefined;
      getWidth?.()?.collapseLeft?.();
      left = 0;
    }
    if (!panel) {
      lastLeft = left;
      lastWidth = viewport;
      lastOpen = false;
      return;
    }
    const session = panel.dataset.sidebarRightSession;
    const mode = sidebar.mountedSurface?.()?.layout?.mode;
    const native = parseFloat(panel.style.getPropertyValue('--dsh-sidebar-right-panel-width')) || 0;
    const compactWidth = Number(panel.dataset.dweCompactWidth);
    // Once the native grid clamps the track its width is a temporary fit,
    // not the user's preferred size. Never learn it during a mode handoff.
    if (native >= 300 && (!preferred || (!overlay && !lastFull && !bridge && !resized &&
        mode !== 'fullscreen' && native <= viewport - left - 400))) preferred = native;
    const requested = getWidth?.()?.requested?.();
    const wanted = Math.max(300, compactWidth || requested || preferred || native || Math.round(viewport * .45));
    // Below 700px of remaining space DSH removes push panels altogether.
    // Borrow the native non-tracking mode for that range only. CSS and
    // the panel stack still treat it as a drawer, not a fullscreen visit.
    const tight = desktop && viewport - left < 700 && viewport >= 768;
    const explicit = manual || (mode === 'fullscreen' && !bridge);
    if (bridge && (!tight || bridge !== session)) releaseBridge();
    if (tight && !explicit && !bridge && session && sidebar.actionsFor?.(session)?.setMode) {
      bridge = session;
      sidebar.actionsFor(session).setMode(session, 'fullscreen');
    }
    const size = drawerGeometry(viewport, left, wanted, explicit);
    // NEXT caps the native column at 70%. On large screens a wider
    // track can still leave 400px for chat, so size that grid locally.
    const wide = !explicit && !size && wanted > viewport * .7;
    const wasWide = frame.hasAttribute('data-dwe-wide-frame');
    frame.toggleAttribute('data-dwe-wide-frame', wide && open);
    if (wide && open) {
      frame.style.setProperty('--dwe-wide-width', wanted + 'px');
      panel.style.setProperty('--dwe-wide-width', wanted + 'px');
    } else if (wasWide) {
      frame.style.removeProperty('--dwe-wide-width');
      panel.style.removeProperty('--dwe-wide-width');
    }
    if (compactWidth) delete panel.dataset.dweCompactWidth;
    if (!size && !explicit && !wide && (compactWidth || wasWide || overlay || lastFull) && native !== wanted) {
      getWidth?.()?.resize?.(wanted);
    }
    if (open && !explicit && !lastFull && (resized || (overlay !== undefined && overlay !== Boolean(size)))) {
      hold(overlay !== Boolean(size));
    } else if (explicit) release(false);
    if (compactWidth || requested) preferred = wanted;
    lastFull = explicit;
    lastWidth = viewport;
    lastLeft = left;
    lastOpen = open;
    overlay = Boolean(size);
    frame.toggleAttribute('data-dwe-overlay-frame', overlay && open);
    panel.toggleAttribute('data-dwe-overlay', overlay);
    if (size || wide) {
      if (open) frame.style.setProperty('--dwe-left-track', left + 'px');
      else frame.style.removeProperty('--dwe-left-track');
      if (size) panel.style.setProperty('--dwe-overlay-width', size.width + 'px');
      else panel.style.removeProperty('--dwe-overlay-width');
    } else {
      frame.style.removeProperty('--dwe-left-track');
      panel.style.removeProperty('--dwe-overlay-width');
    }
  }

  function sync(next) {
    const col = next?.closest('[data-rightbar-col]') ?? document.querySelector?.('[data-rightbar-col]');
    if (next !== panel || col?.parentElement !== frame || col?.previousElementSibling !== conversation) {
      const sameFrame = frame && col?.parentElement === frame;
      const previousLeft = lastLeft, previousWidth = lastWidth, previousOpen = lastOpen;
      reset();
      if (!sameFrame) lastDockShown = undefined;
      if (sameFrame) {
        lastLeft = previousLeft;
        lastWidth = previousWidth;
        lastOpen = previousOpen;
      }
      if (!col) return;
      panel = next;
      frame = col.parentElement;
      conversation = col.previousElementSibling;
      observer.observe(frame, { attributeFilter: ['style', 'data-sidebar-collapsed', 'data-sidebar-drawer', 'data-rightbar-collapsed', 'data-rightbar-fullscreen'] });
      if (panel) observer.observe(panel, { attributeFilter: ['style', 'data-sidebar-right-panel', 'data-sidebar-right-open', 'data-dwe-compact-width'] });
    }
    update();
  }

  function dismiss(event) {
    // A fresh user action supersedes any pending host breakpoint repair.
    if (event.type === 'pointerdown' || event.type === 'keydown') restoreLeft = undefined;
    if (!overlay || !panel?.hasAttribute('data-sidebar-right-open') || !conversation?.contains(event.target) ||
        event.target.closest?.('[data-sidebar-right-expand], [data-sidebar-right-toggle], [data-dwe-sidebar-toggle-proxy], [data-dockkit-float]')) return;
    if (event.type === 'keydown' && ['Shift','Control','Alt','Meta'].includes(event.key)) return;
    if (closeFrame != null || closeTimer != null) return;
    const current = panel;
    // Let the original input run and paint first. Multiple events in a
    // click sequence must never toggle an already dismissed drawer open.
    closeFrame = requestAnimationFrame(() => {
      closeFrame = undefined;
      closeTimer = setTimeout(() => {
        closeTimer = undefined;
        if (!overlay || current !== panel || !current.isConnected || !current.hasAttribute('data-sidebar-right-open') ||
            current.dataset.sidebarRightSession !== sidebar.mounted.getSnapshot() || !sidebar.isExpanded()) return;
        const actions = sidebar.actionsFor?.(current.dataset.sidebarRightSession);
        if (actions?.setExpanded) actions.setExpanded(current.dataset.sidebarRightSession, false);
        else sidebar.toggleExpanded();
      }, 0);
    });
  }
  for (const type of ['pointerdown', 'wheel', 'focusin', 'keydown', 'beforeinput', 'contextmenu', 'click']) {
    document.addEventListener(type, dismiss, options);
  }
  document.addEventListener('dwe-stack-settled', update, options);
  window.addEventListener('resize', update, options);
  window.addEventListener('pagehide', releaseBridge, options);
  return { sync, temporaryMode: session => Boolean(bridge && bridge === session && !manual), toggleMode() {
    if (!bridge) return false;
    manual = !manual;
    update();
    document.dispatchEvent(new Event('dwe-stack-settled'));
    return true;
  }, dispose() { controller.abort(); reset(); } };
}
