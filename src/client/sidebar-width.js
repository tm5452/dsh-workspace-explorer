// Read the host's settled track width, including the outer right gutter.
// NEXT only exposes the older variable while the drawer is moving.
export function sidebarTrackWidth(panel) {
  const style = panel?.style;
  return Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-right-panel-width'))
    || Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-width')) || 0;
}

const pushPanel = '[data-sidebar-right-panel="push"]:not([hidden] *)';

export function installSidebarWidth(layout, document, preferences, getGroup) {
  const window = document.defaultView;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const prefix = 'dsh-workspace-explorer.width:';
  let applied;
  let resize;
  let frameRequest;

  function frame() { return document.querySelector('[data-rightbar-col]')?.parentElement; }

  function initialize() {
    const group = getGroup();
    if (!group || applied === group) return;
    const root = frame();
    if (!root?.clientWidth || root.hasAttribute('data-rightbar-fullscreen')) return;
    let ratio;
    try { ratio = Number(localStorage.getItem(prefix + group)); } catch { /* Storage unavailable. */ }
    applied = group;
    const width = Math.round(root.clientWidth * (ratio || preferences.get().initialSidebarPercent / 100));
    const panel = root.querySelector(pushPanel);
    if (sidebarTrackWidth(panel) !== width) {
      layout?.panels?.setRightbar?.(width);
    }
  }

  document.addEventListener('pointerdown', event => {
    if (event.button === 0 && event.target.closest?.('[data-side="rightbar"]')) {
      resize = { pointerId: event.pointerId, group: getGroup() };
    }
  }, options);
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== resize?.pointerId) return;
    const { group } = resize;
    resize = undefined;
    remember(group);
  }, options);
  function remember(group) {
    if (!group) return;
    cancelAnimationFrame(frameRequest);
    frameRequest = requestAnimationFrame(() => {
      const root = frame();
      const width = sidebarTrackWidth(root?.querySelector(pushPanel))
        || root?.querySelector('[data-rightbar-col]')?.getBoundingClientRect().width;
      if (group !== getGroup() || !width || !root.clientWidth || root.hasAttribute('data-rightbar-fullscreen')) return;
      applied = group;
      try { localStorage.setItem(prefix + group, String(width / root.clientWidth)); } catch { /* Storage unavailable. */ }
    });
  }
  window.addEventListener('pointercancel', () => { resize = undefined; }, options);
  function applyCurrent() {
    const group = getGroup();
    const root = frame();
    if (!group || !root?.clientWidth || root.hasAttribute('data-rightbar-fullscreen') || !layout?.panels?.setRightbar) return false;
    const ratio = preferences.get().initialSidebarPercent / 100;
    layout.panels.setRightbar(Math.round(root.clientWidth * ratio));
    try { localStorage.setItem(prefix + group, String(ratio)); } catch { /* current session only */ }
    applied = group;
    return true;
  }
  function setWidth(width) {
    layout?.panels?.setRightbar?.(Math.max(1, width));
  }
  return { initialize, applyCurrent, resize: setWidth, remember, dispose() { cancelAnimationFrame(frameRequest); controller.abort(); } };
}
