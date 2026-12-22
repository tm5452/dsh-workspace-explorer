// The window has a 51-unit outer inset. Keep the rail inside the
// remaining inset by reducing its gap near the left edge.
export function maxDrawerWidth(room) {
  return Math.max(1, Math.round(room - 51 * 8 / 13));
}

export function railOffset(track, room) {
  return track + Math.max(0, Math.min(16 * 8 / 13, room - track - 49 * 8 / 13));
}

// Read the host's settled track width, including the outer right gutter.
// NEXT only exposes the older variable while the drawer is moving.
export function sidebarTrackWidth(panel) {
  const style = panel?.style;
  return Number.parseFloat(style?.getPropertyValue('--dwe-wide-width'))
    || Number.parseFloat(style?.getPropertyValue('--dwe-overlay-width'))
    || Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-right-panel-width'))
    || Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-width')) || 0;
}

const pushPanel = '[data-sidebar-right-panel="push"]:not([hidden] *)';

export function installSidebarWidth(layout, document, preferences, getGroup) {
  const window = document.defaultView;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const prefix = 'dsh-workspace-explorer.width:';
  let applied, requested;
  function commit(group, width) {
    const root = frame();
    if (!group || !root?.clientWidth || group !== getGroup()) return;
    applied = group;
    requested = width;
    try { localStorage.setItem(prefix + group, String(width / root.clientWidth)); } catch { /* session only */ }
  }
  let resize;
  let frameRequest;

  function frame() { return document.querySelector('[data-rightbar-col]')?.parentElement; }

  function initialize() {
    const group = getGroup();
    if (!group || applied === group) return;
    const root = frame();
    if (!root?.clientWidth || (root.hasAttribute('data-rightbar-fullscreen') && !root.hasAttribute('data-dwe-overlay-frame'))) return;
    let ratio;
    try { ratio = Number(localStorage.getItem(prefix + group)); } catch { /* Storage unavailable. */ }
    applied = group;
    const width = Math.round(root.clientWidth * (ratio || preferences.get().initialSidebarPercent / 100));
    requested = width;
    const panel = root.querySelector(pushPanel);
    if (sidebarTrackWidth(panel) !== width) {
      layout?.panels?.setRightbar?.(width);
    }
    document.dispatchEvent?.(new Event('dwe-stack-settled'));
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
      commit(group, width);
    });
  }
  window.addEventListener('pointercancel', () => { resize = undefined; }, options);
  function applyCurrent() {
    const group = getGroup();
    const root = frame();
    if (!group || !root?.clientWidth || !layout?.panels?.setRightbar ||
        (root.hasAttribute('data-rightbar-fullscreen') && !root.hasAttribute('data-dwe-overlay-frame'))) return false;
    const ratio = preferences.get().initialSidebarPercent / 100;
    requested = Math.round(root.clientWidth * ratio);
    layout.panels.setRightbar(requested);
    try { localStorage.setItem(prefix + group, String(ratio)); } catch { /* current session only */ }
    applied = group;
    document.dispatchEvent(new Event('dwe-stack-settled'));
    return true;
  }
  function setWidth(width) {
    layout?.panels?.setRightbar?.(Math.max(1, width));
  }
  return { initialize, applyCurrent, resize: setWidth, remember, commit,
    requested: () => applied === getGroup() ? requested : undefined,
    restoreLeft() { layout?.toggleSidebar?.(); },
    collapseLeft() { layout?.toggleSidebar?.(); },
    dispose() { cancelAnimationFrame(frameRequest); controller.abort(); } };
}
