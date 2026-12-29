export function installSidebarWidth(layout, document, preferences, getGroup) {
  const window = document.defaultView;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const overrides = new Map();
  function widthKey(group, fixed) {
    return (fixed ? 'dsh-workspace-explorer.width-px:' : 'dsh-workspace-explorer.width:') + group;
  }
  let applied, resize, frameRequest, timer, watched;
  let viewport = window.innerWidth;
  let sliding, slideTimer;
  function stopSlide() {
    clearTimeout(slideTimer);
    sliding?.removeAttribute('data-dwe-ratio-slide');
    sliding = undefined;
  }
  const observer = new window.MutationObserver(() => initialize(true));

  function frame() {
    const root = document.querySelector('[data-rightbar-col]')?.parentElement;
    if (root && root !== watched) {
      observer.disconnect();
      watched = root;
      observer.observe(root, { attributes: true, attributeFilter: ['data-rightbar-fullscreen'] });
      applied = undefined;
    }
    return root;
  }

  function preferredWidth(group, available) {
    const state = preferences.get();
    const fixed = state.sidebarWidthMode === 'fixed';
    const key = widthKey(group, fixed);
    if (!overrides.has(key)) {
      let saved;
      try { saved = Number(localStorage.getItem(key)); } catch { /* Storage unavailable. */ }
      const valid = fixed ? Number.isSafeInteger(saved) && saved >= 50 : saved > 0 && saved < 1;
      overrides.set(key, valid ? saved : null);
    }
    const manual = overrides.get(key);
    if (!fixed) return available * (manual ?? state.initialSidebarPercent / 100);
    // DSH clamps setRightbar to 70% of its viewport. Cache only the effective
    // width as applied so a larger window restores the requested pixels.
    return Math.min(manual ?? state.initialSidebarPixels, available * 0.7);
  }

  function initialize(smooth = false) {
    const group = getGroup();
    const root = frame();
    if (!group || !root?.clientWidth || !layout?.panels?.setRightbar) return;
    if (root.hasAttribute('data-rightbar-fullscreen')) { applied = undefined; return; }
    if (resize || timer != null || frameRequest != null) return;
    // Send the requested fixed width to DSH. Each host clamps to its own minimum.
    const preferred = Math.round(preferredWidth(group, root.clientWidth));
    const width = preferences.get().sidebarWidthMode === 'fixed' ? preferred : Math.max(300, preferred);
    if (applied?.group === group && applied.width === width) return;
    applied = { group, width };
    if (smooth && preferences.get().motionEnabled && !root.hasAttribute('data-rightbar-collapsed') &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopSlide();
      sliding = root;
      root.setAttribute('data-dwe-ratio-slide', '');
      // Establish the starting tracks before the host commits the single width update.
      window.getComputedStyle(root).gridTemplateColumns;
      slideTimer = setTimeout(stopSlide, 350);
    }
    layout.panels.setRightbar(width);
  }

  window.addEventListener('resize', () => {
    if (viewport === window.innerWidth) return;
    viewport = window.innerWidth;
    stopSlide();
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      initialize(true);
    }, 150);
  }, options);

  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.target.closest?.('[data-side="rightbar"]')) return;
    stopSlide();
    resize = { pointerId: event.pointerId, group: getGroup(), x: event.clientX,
      fixed: preferences.get().sidebarWidthMode === 'fixed' };
  }, options);
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== resize?.pointerId) return;
    const { group, x, fixed } = resize;
    resize = undefined;
    if (!group || x === event.clientX) return initialize();
    cancelAnimationFrame(frameRequest);
    frameRequest = requestAnimationFrame(() => {
      frameRequest = undefined;
      const root = frame();
      const width = root?.querySelector('[data-rightbar-col]')?.getBoundingClientRect().width;
      if (group !== getGroup() || !width || !root.clientWidth || width >= root.clientWidth ||
          root.hasAttribute('data-rightbar-fullscreen')) return initialize();
      const key = widthKey(group, fixed);
      const value = fixed ? Math.round(width) : width / root.clientWidth;
      overrides.set(key, value);
      applied = { group, width: Math.round(width) };
      try { localStorage.setItem(key, String(value)); } catch { /* Keep the in-memory override. */ }
      if (fixed !== (preferences.get().sidebarWidthMode === 'fixed')) initialize(true);
    });
  }, options);
  window.addEventListener('pointercancel', event => {
    if (event.pointerId !== resize?.pointerId) return;
    resize = undefined;
    initialize();
  }, options);
  function applyCurrent() {
    const group = getGroup();
    const root = frame();
    if (!group || !root?.clientWidth || root.hasAttribute('data-rightbar-fullscreen') || !layout?.panels?.setRightbar) return false;
    const key = widthKey(group, preferences.get().sidebarWidthMode === 'fixed');
    overrides.set(key, null);
    try { localStorage.removeItem(key); } catch { /* Current session only. */ }
    applied = undefined;
    initialize(true);
    return true;
  }
  let previous = preferences.get();
  const unsubscribe = preferences.subscribe(() => {
    const next = preferences.get();
    const changed = next.sidebarWidthMode !== previous.sidebarWidthMode ||
      next.initialSidebarPercent !== previous.initialSidebarPercent ||
      next.initialSidebarPixels !== previous.initialSidebarPixels;
    previous = next;
    if (!changed) return;
    initialize(true);
  });
  return { initialize, applyCurrent, dispose() {
    clearTimeout(timer);
    cancelAnimationFrame(frameRequest);
    observer.disconnect();
    stopSlide();
    unsubscribe();
    controller.abort();
  } };
}
