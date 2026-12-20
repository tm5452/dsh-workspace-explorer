import { isCollectionAddress } from './preview-collections.js';

export function isFloatingPane(panel, layout) {
  // Some DSH versions expose only the pane ID in the tab slot.
  return panel.isFloating ?? (layout?.nodes[panel.id]?.host === 'float');
}

export function beginNativePreviewDockDrag(source, tabId, pointer) {
  const surface = source.closest('[data-dockkit-surface]');
  const nativeTab = tabId && surface?.querySelector('[data-dockkit-tab="' + CSS.escape(tabId) + '"]');
  if (!nativeTab) return;
  const root = document.documentElement;
  let dragging = true;
  root.setAttribute('data-dwe-dock-preview-drag', '');
  // Hand the existing pointer to the hidden DockKit tab to reuse its split targets and feedback.
  nativeTab.dispatchEvent(new PointerEvent('pointerdown', {
    ...pointer, bubbles: true, cancelable: true, button: 0, buttons: 1,
  }));

  function stop(cancelNative) {
    if (!dragging) return;
    dragging = false;
    root.removeAttribute('data-dwe-dock-preview-drag');
    if (cancelNative) window.dispatchEvent(new PointerEvent('pointercancel', pointer));
  }
  return {
    finish(x, y) {
      const target = document.elementFromPoint(x, y);
      const pane = target?.closest('[data-dockkit-pane]');
      const dock = pane && surface.contains(pane) && !target.closest('[data-dockkit-strip], [data-dwe-file-preview-float]');
      stop(!dock);
      return dock;
    },
    cancel: () => stop(true),
  };
}

export function captureSidebarPlacement(layout, getKey) {
  if (!layout) return;
  const root = layout.nodes[layout.rootId];
  if (!root) return;
  const panes = root.kind === 'split' ? root.children.map(id => layout.nodes[id]) : [root];
  function capture(pane) {
    return {
      tabs: pane.tabs.map(getKey).filter(Boolean),
      active: getKey(pane.activeTabId), rect: pane.rect,
    };
  }
  return {
    panes: panes.map(capture), floats: layout.floats.map(id => capture(layout.nodes[id])).filter(pane => pane.tabs.length),
    sizes: root.sizes, active: getKey(layout.nodes[layout.activePaneId]?.activeTabId), mode: layout.mode,
    hasPreview: Object.values(layout.tabs).some(tab => isCollectionAddress(tab.contentId)),
  };
}

// Reuse only live dock tabs belonging to this group's folder instances.
// A guide-created folder can have a generic resource address. It must
// match its original session AND tab id rather than just the folder path.
export function matchFolderTabs(views, inventory, layout, sessionId) {
  const remaining = new Set(views);
  const byAddress = new Map(views.map(view => [view.address, view]));
  const byTab = new Map();
  for (const view of views) {
    const slot = view.nativeSlots?.get(sessionId);
    if (slot) byTab.set(slot.tabId, { view, contentId: slot.contentId });
  }
  const docked = new Set(Object.values(layout?.nodes ?? {}).flatMap(pane => pane.host === 'dock' ? pane.tabs : []));
  const matches = new Map();
  for (const tab of inventory) {
    if (tab.sessionId !== sessionId || !docked.has(tab.tabId)) continue;
    const candidate = byTab.get(tab.tabId);
    const view = byAddress.get(tab.contentId) ??
      (candidate && candidate.contentId === tab.contentId ? candidate.view : undefined);
    if (view && remaining.delete(view)) matches.set(tab.tabId, view);
  }
  return { matches, remaining };
}

export function restoreSidebarPlacement(sidebar, sessionId, placement, getTabId, canFocus = () => true) {
  if (!placement) return;
  const actions = sidebar.actionsFor?.(sessionId);
  const current = () => sidebar.mountedSurface?.()?.layout;
  const layout = current();
  if (!layout || !actions) return;
  const dockIds = () => {
    const state = current();
    const root = state.nodes[state.rootId];
    return root.kind === 'split' ? root.children : [root.id];
  };
  let ids = dockIds();
  if (placement.panes.length === 2 && ids.length === 1) {
    const seed = placement.panes[1].tabs.map(getTabId).find(Boolean);
    const pane = layout.nodes[ids[0]];
    if (seed && pane.tabs.length > 1) actions.dropTab?.(sessionId, seed, pane.id, 'right');
    else actions.splitPane?.(sessionId, pane.id);
    ids = dockIds();
  }
  placement.panes.forEach((pane, column) => {
    const paneId = ids[column] ?? ids[0];
    // Saved positions only contain Explorer tabs. Native tabs in between
    // them must not cause a reorder on every return to the session.
    const wanted = pane.tabs.map(getTabId).filter(Boolean);
    const members = new Set(wanted);
    const existing = current().nodes[paneId]?.tabs.filter(id => members.has(id)) ?? [];
    if (wanted.some((id, index) => existing[index] !== id)) {
      wanted.forEach((id, index) => {
        if (current().nodes[paneId]?.tabs[index] !== id) actions.placeTab?.(sessionId, id, paneId, index);
      });
    }
    const active = canFocus(pane.active) ? getTabId(pane.active) : pane.tabs.filter(canFocus).map(getTabId).find(Boolean);
    if (active && current().nodes[paneId]?.activeTabId !== active) sidebar.focus(active);
  });
  const root = current().nodes[current().rootId];
  if (root.kind === 'split' && placement.sizes &&
      placement.sizes.some((size, index) => size !== root.sizes?.[index])) {
    actions.resizeSplit?.(sessionId, root.id, placement.sizes);
  }
  for (const pane of placement.floats) {
    for (const key of pane.tabs) {
      const id = getTabId(key);
      if (id) actions.floatTab?.(sessionId, id, pane.rect);
    }
  }
  const active = canFocus(placement.active) && getTabId(placement.active);
  if (active && current().nodes[current().activePaneId]?.activeTabId !== active) sidebar.focus(active);
  if (placement.mode && current().mode !== placement.mode) actions.setMode?.(sessionId, placement.mode);
}
