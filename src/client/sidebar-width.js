export function rightTrackWidth(columns) {
  const match = typeof columns === 'string'
    && columns.match(/(?:^|\s)(?:minmax\(\s*0(?:px)?\s*,\s*)?(\d+(?:\.\d+)?)px\s*\)?\s*(?:\[[^\]]*\]\s*)*$/);
  return match ? Number(match[1]) : undefined;
}

// The window has a 51-unit outer inset. Keep the rail inside the
// remaining inset by reducing its gap near the left edge.
export function maxDrawerWidth(room) {
  return Math.max(1, Math.round(room - 51 * 8 / 13));
}

export function railOffset(track, room) {
  return track + Math.max(0, Math.min(16 * 8 / 13, room - track - 49 * 8 / 13));
}

// During the drawer transition its current edge and settled edge can differ.
// Keep the shortcut blur on the conversation side of both.
export function shortcutBackdropEdge(bounds, sidebarLeft, overlayLeft, railLeft) {
  if (overlayLeft != null) return Math.min(bounds.right, overlayLeft, railLeft ?? Infinity);
  return Math.min(bounds.right, sidebarLeft ?? bounds.right);
}

// The right gutter occurs once per drawer, the gap once per pair.
export function trackForPair(singleTrack) {
  return Math.round(2 * singleTrack + (22 - 51) * 8 / 13);
}

export function trackForSurvivor(pairTrack, fraction) {
  return Math.round((pairTrack - (51 + 22) * 8 / 13) * fraction + 51 * 8 / 13);
}

// Read the host's settled track width, including the outer right gutter.
// NEXT only exposes the older variable while the drawer is moving.
export function sidebarTrackWidth(panel) {
  const style = panel?.style;
  return Number.parseFloat(style?.getPropertyValue('--dwe-wide-width'))
    || Number.parseFloat(style?.getPropertyValue('--dwe-overlay-width'))
    || Number.parseFloat(style?.getPropertyValue('--dwe-pending-track'))
    || Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-right-panel-width'))
    || Number.parseFloat(style?.getPropertyValue('--dsh-sidebar-width')) || 0;
}

// The width shown in settings excludes the outer gutter.
export function drawerTrack(pixels) {
  return Math.round(pixels + 51 * 8 / 13);
}

const pushPanel = '[data-sidebar-right-panel="push"]:not([hidden] *)';

export function installSidebarWidth(layout, document, preferences, getGroup) {
  const window = document.defaultView;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  let applied, requested, pairGroup;
  const overrides = new Map();
  const key = (group, pair) => 'dsh-workspace-explorer.' + (pair ? 'split-drawer-px:' : 'drawer-px:') + group;
  function save(group, pair, width) {
    const id = key(group, pair);
    overrides.set(id, width ?? null);
    try { localStorage.setItem(id, String(width ?? 'default')); } catch { /* session only */ }
  }
  function savedWidth(group, pair, viewport) {
    const id = key(group, pair);
    if (!overrides.has(id)) {
      let value;
      try {
        value = localStorage.getItem(id);
        // Convert a previous manual ratio once. Leave 1.x storage untouched.
        if (value == null) {
          const old = pair ? 'split-width:' : 'width:';
          const ratio = Number(localStorage.getItem('dsh-workspace-explorer.' + old + group));
          if (ratio > 0 && ratio <= 2) {
            value = Math.max(drawerTrack(50), Math.round(viewport * ratio));
            save(group, pair, value);
          }
        }
      } catch { /* Storage unavailable. */ }
      const px = Number(value);
      overrides.set(id, value === 'default' ? null : Number.isSafeInteger(px) && px >= drawerTrack(50) ? px : undefined);
    }
    const saved = overrides.get(id);
    // An explicit reset of the pair must not inherit a manual single width.
    return saved === null && pair ? trackForPair(defaultTrack()) : saved;
  }
  function defaultTrack() {
    return drawerTrack(preferences.get().initialSidebarPixels ?? 500);
  }
  function commit(group, width) {
    if (!group || !frame()?.clientWidth || group !== getGroup()) return;
    applied = group;
    requested = Math.max(drawerTrack(50), Math.round(width));
    save(group, pairGroup === group, requested);
  }
  let resize;
  let frameRequest;

  function frame() { return document.querySelector('[data-rightbar-col]')?.parentElement; }

  function initialize() {
    const group = getGroup();
    if (!group || applied === group) return;
    const root = frame();
    if (!root?.clientWidth || (root.hasAttribute('data-rightbar-fullscreen') && !root.hasAttribute('data-dwe-overlay-frame'))) return;
    const pair = pairGroup === group;
    const single = savedWidth(group, false, root.clientWidth) ?? defaultTrack();
    const width = pair ? savedWidth(group, true, root.clientWidth) ?? trackForPair(single) : single;
    applied = group;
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
    const pair = pairGroup === group;
    requested = pair ? trackForPair(defaultTrack()) : defaultTrack();
    layout.panels.setRightbar(requested);
    save(group, pair, undefined);
    applied = group;
    document.dispatchEvent(new Event('dwe-stack-settled'));
    return true;
  }
  function setWidth(width) {
    layout?.panels?.setRightbar?.(Math.max(1, width));
  }
  function setPair(group, pair, track) {
    if (!group || group !== getGroup()) return;
    const changed = (pairGroup === group) !== pair;
    pairGroup = pair ? group : undefined;
    if (track != null) commit(group, track);
    else if (changed || applied !== group) { applied = undefined; initialize(); }
  }
  return { initialize, applyCurrent, resize: setWidth, remember, commit, setPair,
    requested: () => applied === getGroup() ? requested : undefined,
    restoreLeft() { layout?.toggleSidebar?.(); },
    collapseLeft() { layout?.toggleSidebar?.(); },
    dispose() { cancelAnimationFrame(frameRequest); controller.abort(); } };
}
