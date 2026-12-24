// Watch the mount path, never the transcript subtree. NEXT replaces
// ancestors when the desktop shell or the active session changes.
export function observeSidebarColumn(observer, options, changed) {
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

// Only ordinary, completed message blocks qualify. Keep the active turn,
// recent context, process controls, history anchors and spacer live.
export function historicalMessages(children) {
  if (children.length < 40) return [];
  const rows = [];
  let tail;
  for (const node of children) {
    const data = node.dataset;
    if (data.chatTurn == null || data.chatFlowKey == null || node.hidden) continue;
    tail = data.chatTurn;
    if (data.turnProcessMember != null || data.turnProcessHidden != null) continue;
    if (data.chatFlowKind === 'user' || data.chatGroupPart === 'response' ||
        data.chatFlowKind === 'assistant-step') rows.push(node);
  }
  return rows.slice(0, -8).filter(node => node.dataset.chatTurn !== tail);
}

export function installConversationHistory(sidebar) {
  if (!globalThis.CSS?.supports?.('content-visibility', 'auto') ||
      !CSS.supports('contain-intrinsic-block-size', 'auto 1px')) return () => {};
  let list, pending, column;
  const marked = new Set();
  const measuring = new Set();
  // An estimated height would change NEXT's history anchor. Use the
  // browser's first real block size and then its last-rendered auto size.
  const sizes = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      if (!measuring.has(target) || !contentRect.height || target.parentElement !== list) continue;
      sizes.unobserve(target);
      measuring.delete(target);
      target.style.setProperty('--dwe-history-height', contentRect.height + 'px');
      target.setAttribute('data-dwe-history-row', '');
      marked.add(target);
    }
  });
  function unmark(row) {
    row.removeAttribute('data-dwe-history-row');
    row.style.removeProperty('--dwe-history-height');
    marked.delete(row);
  }
  function reconcile() {
    pending = undefined;
    const candidates = new Set(historicalMessages(list?.children ?? []));
    for (const row of marked) if (!candidates.has(row)) unmark(row);
    for (const row of measuring) if (!candidates.has(row)) {
      sizes.unobserve(row);
      measuring.delete(row);
    }
    for (const row of candidates) {
      if (marked.has(row) || measuring.has(row)) continue;
      measuring.add(row);
      sizes.observe(row);
    }
  }
  function schedule() {
    pending ??= requestAnimationFrame(reconcile);
  }
  const rows = new MutationObserver(schedule);
  const mount = new MutationObserver(() => {
    if (!list?.isConnected || list.closest('[hidden], [data-phase]:not([data-phase="active"])') ||
        (list.hasAttribute('data-chat-flow') && list.querySelector(':scope > [data-slot="conversation.chat.flow"]'))) bind();
  });
  function bind() {
    const center = column?.previousElementSibling;
    const session = sidebar.mounted.getSnapshot();
    const content = session ? center?.querySelector('[data-conversation-content][data-conversation-session="' + CSS.escape(session) + '"]') : null;
    const flow = content?.querySelector('[data-chat-flow]');
    const next = flow?.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? flow;
    mount.disconnect();
    if (next) {
      for (let node = next; node && node !== center.parentElement; node = node.parentElement) {
        mount.observe(node, { childList: true, attributeFilter: ['data-phase', 'hidden'] });
      }
    } else if (center && session) {
      mount.observe(center, { childList: true, subtree: true, attributeFilter: ['data-conversation-session'] });
    }
    if (list === next) return;
    rows.disconnect();
    list = next;
    if (list) rows.observe(list, { childList: true });
    schedule();
  }
  const stop = sidebar.mounted.subscribe(bind);
  const stopColumn = observeSidebarColumn(null, null, next => {
    column = next;
    bind();
  });
  return () => {
    stop();
    stopColumn();
    cancelAnimationFrame(pending);
    mount.disconnect();
    rows.disconnect();
    sizes.disconnect();
    for (const row of marked) unmark(row);
    measuring.clear();
  };
}

// The scrollport extends to the right edge, including the space under the
// drawer. Change its negative margin and compensating padding together.
export function setScrollExtension(conversation, extension) {
  conversation.toggleAttribute('data-dwe-scroll-extension', extension > 0);
  if (extension > 0) conversation.style.setProperty('--dwe-scroll-extension', extension + 'px');
  else conversation.style.removeProperty('--dwe-scroll-extension');
}

// Both drawer modes capture the old and new wrapping in the same scoped
// transition. Never fade the live transcript to transparent on its own.
export function startConversationFade(conversation, useScrollport, commit) {
  const content = useScrollport && (conversation.querySelector?.('[data-phase="active"] [data-conversation-content] [data-conversation-scroll]')
    ?? conversation.querySelector?.('[data-conversation-content] [data-conversation-scroll]'));
  const scope = typeof content?.startViewTransition === 'function' ? content : conversation;
  if (typeof scope.startViewTransition !== 'function') {
    commit();
    return;
  }
  let active = true;
  function cleanup() {
    if (!active) return;
    active = false;
    delete scope.dataset.dweSidebarConversationFade;
  }
  scope.dataset.dweSidebarConversationFade = '';
  try {
    const transition = scope.startViewTransition(() => { if (active) commit(); });
    transition.ready.catch(() => {});
    const finished = transition.finished.then(cleanup, cleanup);
    return { finished, cancel() {
      if (!active) return;
      cleanup();
      transition.skipTransition();
    } };
  } catch {
    cleanup();
    commit();
  }
}
