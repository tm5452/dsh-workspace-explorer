import { t as trExplorer } from '../locales/index.js';
import { isPreviewTab } from './preview-collections.js';

export function splitDockPair(layout) {
  const root = layout?.nodes[layout.rootId];
  if (root?.kind !== 'split' || root.children.length !== 2) return;
  const panes = root.children.map(id => layout.nodes[id]);
  if (panes.every(pane => pane?.kind === 'pane' && pane.host === 'dock')) return panes;
}

// Resolve the originating tab on each open, including inactive tabs that moved
// to another column. Folder navigation does not change the browser address.
export function previewSnapSide(layout, origin, bindings) {
  if (!origin) return 'all';
  const pair = splitDockPair(layout);
  const index = pair?.findIndex(pane => pane.tabs.some(id =>
    layout.tabs?.[id]?.contentId === origin || bindings?.get(id)?.address === origin));
  return index === 0 ? 'left' : index === 1 ? 'right' : 'all';
}

export function mergeSidebarPane(sidebar, sessionId, paneId) {
  if (sidebar.mounted.getSnapshot() !== sessionId) return false;
  const current = () => sidebar.mountedSurface()?.layout;
  const layout = current();
  const panes = splitDockPair(layout);
  const source = panes?.find(pane => pane.id === paneId);
  const target = panes?.find(pane => pane.id !== paneId);
  const actions = sidebar.actionsFor?.(sessionId);
  if (!source || !target || !actions?.placeTab || !actions.closeTab) return false;

  const incoming = source.tabs.filter(id => layout.tabs[id]?.kind !== 'guide');
  // DockKit settles the split as soon as the departing pane becomes empty.
  for (const id of incoming) {
    const destination = current()?.nodes[target.id];
    if (destination) actions.placeTab(sessionId, id, target.id, destination.tabs.length);
  }
  const afterMoves = current();
  for (const id of afterMoves?.nodes[paneId]?.tabs ?? []) {
    if (afterMoves.tabs[id]?.kind === 'guide') actions.closeTab(sessionId, id);
  }
  const remaining = current();
  const destination = remaining?.nodes[target.id];
  if (!destination || remaining.nodes[paneId]) return false;

  const kept = target.activeTabId;
  const moved = [source.activeTabId, ...incoming].find(id => {
    const tab = remaining.tabs[id];
    return destination.tabs.includes(id) && tab?.kind !== 'guide' && !isPreviewTab(tab);
  });
  const focus = remaining.tabs[kept]?.kind === 'guide' ? moved ?? kept : kept;
  if (destination.tabs.includes(focus)) sidebar.focus(focus);
  return true;
}

function cloneSplitIcon(icon) {
  // A restored split may hide the host's split button before we can read its icon.
  const glyph = icon?.cloneNode(true) ?? document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  if (!icon) {
    glyph.setAttribute('viewBox', '0 0 16 16');
    glyph.setAttribute('fill', 'none');
    glyph.innerHTML = '<rect x="1.5" y="1.5" width="13" height="13" rx="1" stroke="currentColor"/>'
      + '<path d="M8 1.5V14.5" stroke="currentColor"/>';
  }
  glyph.setAttribute('aria-hidden', 'true');
  glyph.setAttribute('focusable', 'false');
  return glyph;
}

export function createSidebarSplitControls(mergePane) {
  const buttons = new Map();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let closing;

  function resetClose() {
    if (!closing) return;
    for (const [button, animation] of closing.animations) {
      animation.cancel();
      button.inert = false;
    }
    closing = undefined;
  }

  function requestMerge(sessionId, paneId) {
    if (closing) return;
    if (motion.matches) {
      mergePane(sessionId, paneId);
      return;
    }
    const animations = [...buttons.values()].map(button => {
      const opacity = getComputedStyle(button).opacity;
      button.inert = true;
      return [button, button.animate([{ opacity }, { opacity: 0 }], {
        duration: 150, easing: 'ease-out', fill: 'forwards',
      })];
    });
    const pending = { sessionId, paneId, animations };
    closing = pending;
    void Promise.allSettled(animations.map(([, animation]) => animation.finished)).then(() => {
      if (closing !== pending) return;
      if (mergePane(sessionId, paneId)) closing = undefined;
      else resetClose();
    });
  }

  function sync(panel, sessionId, paneIds = [], icon) {
    if (closing && (closing.sessionId !== sessionId || !paneIds.includes(closing.paneId))) resetClose();
    if (!paneIds.length && !buttons.size) return;
    const strips = new Set([...(panel?.querySelectorAll('[data-dockkit-strip]') ?? [])]
      .filter(strip => paneIds.includes(strip.dataset.dockkitStrip)));
    for (const [strip, button] of buttons) {
      if (!strips.has(strip) || !strip.contains(button)) {
        strip.removeAttribute('data-dwe-split-pane-strip');
        button.remove();
        buttons.delete(strip);
      }
    }
    for (const strip of strips) {
      if (buttons.has(strip)) continue;
      const paneId = strip.dataset.dockkitStrip;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dwe-pane-control dwe-merge-sidebar-pane';
      button.title = trExplorer('ui.mergePanes');
      button.setAttribute('aria-label', button.title);
      button.setAttribute('data-window-drag-exclude', '');
      button.append(cloneSplitIcon(icon));
      button.addEventListener('click', event => {
        event.stopPropagation();
        requestMerge(sessionId, paneId);
      });
      strip.setAttribute('data-dwe-split-pane-strip', '');
      strip.append(button);
      buttons.set(strip, button);
    }
  }

  return { sync };
}
