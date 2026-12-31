import { t as trExplorer } from '../locales/index.js';
import { installFloatEdges } from './preview-float-size.js';

export const changesReviewPrefix = 'dsh-resource://changes-review/session/';

export function reviewTurn(address, session) {
  if (!session || typeof address !== 'string') return;
  const prefix = changesReviewPrefix + encodeURIComponent(session) + '/';
  if (address.startsWith(prefix)) return /^\d+\/([1-9]\d*)$/.exec(address.slice(prefix.length))?.[1];
}

export function reviewTarget(review, sessionId) {
  const turn = reviewTurn(review?.address, sessionId);
  const index = review?.params?.index;
  if (!turn || !Number.isSafeInteger(index) || index < 0) return;
  const seq = review.address.split('/').at(-2);
  if (!Number.isSafeInteger(Number(seq))) return;
  return { turn, url: '/api/changes.diff?' + new URLSearchParams({ sessionId, seq, index }) };
}

// DSH owns the review body, selected index and authenticated snapshots.
export function createReviewWindows(sidebar, dock, position) {
  const live = new Map();
  const listeners = new Set();
  let entries = [];
  let pending;
  let frame;
  function schedule() {
    frame ??= requestAnimationFrame(sync);
  }
  function attach(float, header, sessionId, paneId, tabId, address, turn) {
    const name = trExplorer('ui.reviewTurn', { n: turn });
    const controls = document.createElement('div');
    controls.className = 'dwe-preview-float-controls';
    controls.dataset.windowDragExclude = '';
    header.insertBefore(controls, header.querySelector(':scope > [data-dockkit-float-close]'));
    const entry = {
      review: true, sessionId, tabId, address, key: address, floatControls: controls,
      target: { sessionId, paneId, tabId, address, floating: true },
      stack: { active: 1, tabs: [{ id: 1, file: { get name() { return trExplorer('ui.reviewTurn', { n: turn }); }, absolute: name } }] },
    };
    const disconnect = dock.connect(entry, float);
    const edges = installFloatEdges(float, rect => {
      if (sidebar.mounted.getSnapshot() !== sessionId) return;
      sidebar.actionsFor?.(sessionId)?.resizeFloat?.(sessionId, paneId, rect);
      dock.refreshBackdrop();
    });
    function blockDrag(event) {
      if (entry.window?.maximized && !event.target.closest?.('button')) event.stopPropagation();
    }
    header.addEventListener('pointerdown', blockDrag);
    return { entry, header, dispose() {
      header.removeEventListener('pointerdown', blockDrag);
      edges();
      disconnect();
      controls.remove();
    } };
  }
  function sync() {
    frame = undefined;
    const session = sidebar.mounted.getSnapshot();
    const layout = sidebar.mountedSurface?.()?.layout;
    const keep = new Set();
    for (const pane of Object.values(layout?.nodes ?? {})) {
      if (pane.host !== 'float') continue;
      const id = pane.activeTabId ?? pane.tabs?.[0];
      const address = layout.tabs[id]?.contentId;
      const turn = reviewTurn(address, session);
      if (!turn) continue;
      const float = document.querySelector('[data-sidebar-right-session="' + CSS.escape(session) +
        '"] [data-dockkit-float="' + CSS.escape(pane.id) + '"]');
      const header = float?.querySelector('[data-dockkit-float-grip]');
      if (!header) continue;
      keep.add(float);
      let current = live.get(float);
      const fresh = current?.entry.address !== address || current?.entry.tabId !== id || current?.header !== header;
      if (fresh) {
        current?.dispose();
        current = attach(float, header, session, pane.id, id, address, turn);
        live.set(float, current);
      }
      if (pending === address) {
        pending = undefined;
        const { entry } = current;
        if (fresh) position(entry, undefined, true);
        else {
          dock.restore(entry, { maximized: false });
          if (entry.window?.maximized) dock.maximize(entry, false);
        }
        dock.showBackdrop(entry);
      }
    }
    for (const [float, current] of live) {
      if (keep.has(float)) continue;
      live.delete(float);
      current.dispose();
    }
    const next = Array.from(live.values(), item => item.entry);
    if (next.length === entries.length && next.every((entry, i) => entry === entries[i])) return;
    entries = next;
    for (const listener of listeners) listener();
  }
  return {
    entries: () => entries,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    opened(address) { pending = address; schedule(); },
    install() {
      const stopSession = sidebar.mounted.subscribe(() => { pending = undefined; schedule(); });
      const stopTabs = sidebar.openTabs.subscribe(schedule);
      const observer = new MutationObserver(records => {
        const selector = '[data-dockkit-float], [data-dockkit-float-grip]';
        for (const record of records) {
          if (record.target.closest('[data-sidebar-right-tab]')) continue;
          for (const node of [...record.addedNodes, ...record.removedNodes]) {
            if (node.matches?.(selector) || node.querySelector?.(selector)) return schedule();
          }
        }
      });
      const stopColumn = observeSidebarColumn(observer, { childList: true, subtree: true }, schedule);
      schedule();
      return () => {
        stopSession();
        stopTabs();
        stopColumn();
        cancelAnimationFrame(frame);
        frame = pending = undefined;
        for (const item of live.values()) item.dispose();
        live.clear();
        entries = [];
      };
    },
  };
}

// Share one path index between cached readers. Only watch the flow's
// immediate children and change cards, never streaming message bodies.
export function createReviewLinks(mounted, selector, keyFor) {
  const listeners = new Set();
  const observer = new MutationObserver(schedule);
  let rows = new Map();
  const selected = new Map();
  let frame;
  let stop;
  function schedule() {
    frame ??= requestAnimationFrame(refresh);
  }
  function refresh() {
    frame = undefined;
    observer.disconnect();
    rows = new Map();
    const session = mounted.getSnapshot();
    const content = session && document.querySelector('[data-conversation-content][data-conversation-session="' +
      CSS.escape(session) + '"]');
    if (content) {
      const flow = content.querySelector('[data-chat-flow]');
      const list = flow?.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? flow;
      for (let node = list ?? content; node; node = node.parentElement) {
        observer.observe(node, { childList: true });
        if (node === content) break;
      }
      for (const card of content.querySelectorAll('[data-changed-files]')) {
        observer.observe(card, { childList: true, subtree: true });
        for (const row of card.querySelectorAll(selector)) {
          const key = keyFor(row);
          if (key) rows.set(key, row);
        }
      }
    } else if (session) {
      // The session notification can precede the conversation mount.
      const center = document.querySelector('[data-rightbar-col]')?.previousElementSibling;
      if (center) observer.observe(center, { childList: true, subtree: true, attributeFilter: ['data-conversation-session'] });
    }
    for (const notify of listeners) notify();
  }
  return {
    remember(key, review) {
      const target = reviewTarget(review, mounted.getSnapshot());
      if (!key || !target) return;
      selected.set(key, target);
      for (const notify of listeners) notify();
    },
    reset() {
      selected.clear();
      rows.clear();
      for (const notify of listeners) notify();
    },
    get(key) {
      if (selected.has(key)) return selected.get(key);
      const row = rows.get(key);
      if (key && row?.isConnected && keyFor(row) === key) return row;
    },
    subscribe(notify) {
      if (!listeners.size) {
        stop = mounted.subscribe(schedule);
        schedule();
      }
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
        if (listeners.size) return;
        stop();
        observer.disconnect();
        cancelAnimationFrame(frame);
        frame = undefined;
        rows.clear();
      };
    },
  };
}

// Watch the mount path, never the transcript subtree. NEXT replaces
// ancestors when the desktop shell or the active session changes.
function observeSidebarColumn(observer, options, changed) {
  let column;
  const mounts = new MutationObserver(bind);
  function bind() {
    if (column?.isConnected) return;
    const next = document.querySelector('[data-rightbar-col]');
    if (next === column) return;
    mounts.disconnect();
    observer?.disconnect();
    column = next;
    if (!column) {
      mounts.observe(document.body, { childList: true, subtree: true });
      return;
    }
    for (let node = column.parentElement; node; node = node.parentElement) {
      mounts.observe(node, { childList: true });
    }
    observer?.observe(column, options);
    changed?.(column);
  }
  bind();
  return () => { mounts.disconnect(); observer?.disconnect(); };
}
