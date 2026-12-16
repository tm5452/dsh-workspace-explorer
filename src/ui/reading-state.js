import { movePreview } from './preview-surface.js';

export const readerIdleMs = 30 * 60 * 1000;

// Only a reader has an idle deadline. A late timer after sleep is checked
// synchronously on return, before the old reader can be displayed again.
export function watchReader(surface, setExpired, clock = globalThis) {
  let timer;
  function update() {
    clock.clearTimeout(timer);
    const now = clock.Date.now();
    const active = surface.readerAnchor;
    if (!active) surface.hiddenSince ??= now;
    const remaining = readerIdleMs - (now - (surface.hiddenSince ?? now));
    if (remaining <= 0 && !surface.expired) {
      surface.expired = true;
      surface.ready = false;
      surface.scroll = undefined;
      if (surface.pdfPosition) surface.pdfPosition = {};
      surface.generation = (surface.generation ?? 0) + 1;
      setExpired(true);
    }
    if (active) {
      surface.hiddenSince = undefined;
      if (surface.expired) {
        surface.expired = false;
        setExpired(false);
      }
    } else if (!surface.expired) timer = clock.setTimeout(update, remaining);
  }
  surface.onReaderMove = update;
  update();
  return () => {
    clock.clearTimeout(timer);
    delete surface.onReaderMove;
  };
}

function captureScroll(surface) {
  const host = surface.host;
  if (!host.isConnected || !host.clientWidth) return;
  const nodes = [...host.querySelectorAll('.dwe-text, .dwe-markdown-scroll')];
  const body = host.closest('.dwe-preview-body');
  surface.scroll = {
    nodes: nodes.map(node => ({ node, top: node.scrollTop, left: node.scrollLeft })),
    top: body?.scrollTop, left: body?.scrollLeft,
  };
}

function restoreScroll(surface) {
  const saved = surface.scroll;
  if (!saved) return;
  const body = surface.host.closest('.dwe-preview-body');
  if (body && saved.top != null) {
    body.scrollTop = saved.top;
    body.scrollLeft = saved.left;
  }
  for (const { node, top, left } of saved.nodes) {
    if (!surface.host.contains(node)) continue;
    node.scrollTop = top;
    node.scrollLeft = left;
  }
}

// An inline pane and its pinned shortcut may refer to the same reader.
// Keep one connected tree and hand it back when the independent window hides.
export function attachReader(surface, anchor, standalone, park) {
  const slot = standalone ? 'standaloneAnchor' : 'inlineAnchor';
  function sync() {
    const next = surface.standaloneAnchor ?? surface.inlineAnchor;
    if (next === surface.readerAnchor && (!next || surface.host.parentNode === next)) return;
    if (surface.readerAnchor) captureScroll(surface);
    surface.readerAnchor = next;
    surface.onReaderMove?.();
    if (!next) {
      park(surface);
      return;
    }
    movePreview(surface.host, next);
    restoreScroll(surface);
  }
  surface[slot] = anchor;
  sync();
  return () => {
    if (surface[slot] !== anchor) return;
    delete surface[slot];
    sync();
  };
}

// The folder tab owns its scroll position, including while covered by a reader.
// Keep a last visible sample for hosts that collapse before React cleans up.
export function rememberFolderScroll(view, list = view.host.querySelector('.dwe-list')) {
  if (!list?.clientHeight) return;
  const entries = list.querySelector('.dwe-entries');
  if (!entries) return;
  const position = { path: view.path, top: list.scrollTop, left: list.scrollLeft };
  view.saved.lastScroll = position;
  // The folder is restored without an active search after restarting DSH.
  if (!entries.dataset?.dweSearchResults) view.saved.folderScroll = position;
  return position;
}

export function pauseFolder(view) {
  view.saved.scroll = rememberFolderScroll(view) ?? view.saved.scroll ?? view.saved.lastScroll;
}

export function restoreFolderScroll(view) {
  const saved = view.saved.scroll;
  if (!saved || saved.path !== view.path) return;
  const list = view.host.querySelector('.dwe-list');
  if (!list?.clientHeight || !list.querySelector('.dwe-entries')) return;
  list.scrollTop = saved.top;
  list.scrollLeft = saved.left;
  view.saved.lastScroll = saved;
  delete view.saved.scroll;
}

export function parkHost(host, parking, bounds) {
  const width = bounds?.width ?? host.clientWidth;
  const height = bounds?.height ?? host.clientHeight;
  if (width && height) {
    host.style.setProperty('--dwe-parked-width', width + 'px');
    host.style.setProperty('--dwe-parked-height', height + 'px');
  }
  movePreview(host, parking);
}
