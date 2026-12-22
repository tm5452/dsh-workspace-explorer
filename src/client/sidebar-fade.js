import { observeSidebarColumn } from './conversation-layout.js';
import { isPreviewTab } from './preview-collections.js';

export function installSidebarFade(sidebar, folderKind) {
  if (typeof sidebar.mountedSurface !== 'function') return () => {};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shown = new Map();
  const readers = new Set();
  const animations = new Map();
  let sessionId;
  let panel;

  function stopAnimation(paneId) {
    animations.get(paneId)?.cancel();
    animations.delete(paneId);
  }

  function reset() {
    for (const paneId of animations.keys()) stopAnimation(paneId);
    shown.clear();
    readers.clear();
    sessionId = undefined;
    panel = undefined;
  }

  function sync() {
    const currentSession = sidebar.mounted.getSnapshot();
    const layout = sidebar.mountedSurface()?.layout;
    if (!currentSession || !layout) {
      reset();
      return;
    }
    const currentPanel = panel?.isConnected && panel.dataset?.sidebarRightSession === currentSession ? panel : document.querySelector(
      '[data-sidebar-right-panel][data-sidebar-right-session="' + CSS.escape(currentSession) + '"]',
    );
    if (!currentPanel) return;
    const handoff = currentPanel.closest?.('[data-dwe-sidebar-handoff]');
    if (handoff) for (const paneId of animations.keys()) stopAnimation(paneId);
    const first = currentSession !== sessionId || panel !== currentPanel;
    if (first) {
      reset();
      sessionId = currentSession;
      panel = currentPanel;
    }
    for (const paneId of shown.keys()) {
      if (layout.nodes[paneId]?.kind === 'pane') continue;
      stopAnimation(paneId);
      shown.delete(paneId);
      readers.delete(paneId);
    }
    for (const pane of Object.values(layout.nodes)) {
      if (pane.kind !== 'pane' || shown.get(pane.id) === pane.activeTabId) continue;
      // The live reader owns its transition. Fading the parent tab too would
      // composite both the folder and the reader a second time in each pane.
      const wasReader = readers.delete(pane.id);
      const reader = isPreviewTab(layout.tabs?.[pane.activeTabId]);
      if (reader) readers.add(pane.id);
      if (handoff || reader || wasReader || !pane.activeTabId || first || reducedMotion.matches || (pane.host === 'dock' && !layout.expanded)) {
        stopAnimation(pane.id);
        shown.set(pane.id, pane.activeTabId);
        continue;
      }
      const id = CSS.escape(pane.id);
      const container = panel.querySelector('[data-dockkit-pane="' + id + '"], [data-dockkit-float="' + id + '"]');
      const body = container?.querySelector('div[data-sidebar-right-tab="' + CSS.escape(pane.activeTabId) + '"]');
      if (!body || body.closest('[hidden], [aria-hidden="true"]')) continue;
      shown.set(pane.id, pane.activeTabId);
      stopAnimation(pane.id);
      const folder = folderKind && layout.tabs?.[pane.activeTabId]?.kind === folderKind;
      const animation = body.animate([{ opacity: folder ? .6 : 0 }, { opacity: 1 }],
        { duration: folder ? 100 : 180, easing: 'ease-out' });
      animations.set(pane.id, animation);
      animation.onfinish = () => {
        if (animations.get(pane.id) === animation) animations.delete(pane.id);
      };
    }
  }

  const observer = new MutationObserver(records => {
    if (records.some(({ target }) => !target.closest?.('.dwe-host, .dwe-panel-layer, .dwe-preview-surface, .dwe-parked-hosts, .dwe-parked-preview-surfaces')
        && (!panel?.isConnected || panel.contains(target)))) sync();
  });
  const stopColumn = observeSidebarColumn(observer, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['hidden', 'aria-hidden', 'aria-selected', 'data-sidebar-right-open'],
  }, sync);
  const disposeMounted = sidebar.mounted.subscribe(sync);
  return () => {
    stopColumn();
    disposeMounted();
    reset();
  };
}
