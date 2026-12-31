import { copyPathText } from '../browser-tools.js';
import { t as trExplorer, localText } from '../locales/index.js';
import { previewActions } from '../ui/preview-actions.js';
import { disks } from '../ui/workspace.js';
import { openSystemFile } from '../ui/file-commands.js';
import { fileManagerLabel } from '../ui/platform.js';
import { conversationMenuIcon } from '../ui/interface-icon.js';
import { localPath } from '../ui/navigation.js';
import { changedFileButton } from './conversation-drop.js';

const kind = 'dsh-workspace-explorer.conversation-file';
const actions = () => [
  ...Object.entries(previewActions).map(([id, action]) => [id, ...action]),
  ['locate', trExplorer('ui.locateFile'), 'dock-to-sidebar'],
  ['reveal', trExplorer('ui.showIn', { app: localText(fileManagerLabel) }), 'reveal'],
  ['system', trExplorer('ui.openWithDefaultApp'), 'external'],
  ['path', trExplorer('ui.copyPath'), 'path'],
];

// Resolve the original target separately so Save As still uses the host's
// file source, name, dialog and permissions. Never synthesize a download.
async function nativeFileActions(menus, target, signal, current) {
  const original = menus.resolve(target);
  // The registry disposes the selected occurrence immediately BEFORE run().
  // Keep its native callbacks alive until that synchronous dispatch finishes.
  signal.addEventListener('abort', () => queueMicrotask(() => original.dispose()), { once: true });
  await original.ready;
  if (signal.aborted) return [];
  return original.source.getSnapshot()
    .filter(item => item.id.startsWith('file-actions.'))
    .map(item => ({
      ...item,
      run: () => { if (current(target.value.sessionId)) original.select(item.id); },
    }));
}

export async function runConversationAction(action, { sessionId, path, line }, menus, {
  current, statFile, locate, openLocal, openPreviewFloat, findPreviewFile, pin,
}) {
  const metadata = await statFile(sessionId, path);
  if (!current(sessionId)) return;
  const absolute = metadata?.absolute ?? localPath(path);
  if (action === 'path' && absolute) {
    await copyPathText(absolute);
    window.dispatchEvent(new Event('dwe-clipboard-change'));
    menus.notify(trExplorer('ui.pathCopied'), true);
    return;
  }
  if (!absolute) throw new Error(trExplorer('ui.cannotLocateThisFile'));
  if (action === 'system') return openSystemFile(absolute, undefined, openLocal);
  if (action === 'reveal') {
    const found = await disks.locate(absolute);
    if (current(sessionId)) await openLocal(found.path, 'reveal');
    return;
  }
  let file = metadata;
  if (!file) {
    const found = await disks.locate(absolute);
    if (!current(sessionId)) return;
    if (found.type !== 'file') throw new Error(trExplorer('ui.selectARegularFile'));
    file = { absolute: found.path, name: found.name, size: found.size };
  }
  file = { ...file, line };
  if (action === 'locate') {
    if (!locate(file)) throw new Error(trExplorer('ui.cannotLocateThisFile'));
    return;
  }
  if (action === 'shortcut') {
    const existing = findPreviewFile(sessionId, file);
    if (existing) {
      if (existing.unpinned) pin(existing);
      return;
    }
  }
  const opened = openPreviewFloat(sessionId, { file, maximized: action === 'fullscreen',
      minimized: action === 'shortcut' });
  if (!opened) throw new Error(action === 'shortcut' ? trExplorer('ui.cannotPinToSidebar') : trExplorer('ui.cannotOpenPreview'));
}

// A durable upload is a file card, not a link. Match its position in this
// exact message, including repeated names. Never infer a disk path from text.
export function uploadedFile(scope, card, sessionId) {
  const key = card.closest('[data-chat-node-key]')?.dataset.chatNodeKey;
  if (!key) return;
  const binding = scope.get?.('sessions')?.binding?.(sessionId);
  if (!binding) return;
  const chat = scope.get('uiConversation')?.binding(binding)?.target('chat')?.getSnapshot();
  const content = chat?.nodes?.source(key)?.getSnapshot()?.data?.content;
  if (!Array.isArray(content)) return;
  const files = content.filter(block => block?.type === 'file' && block.attachment);
  const cards = Array.from(card.parentElement.querySelectorAll(':scope > span[title]'));
  if (files.length !== cards.length) return;
  const ref = files[cards.indexOf(card)]?.attachment;
  if (ref?.attachmentId && ref.name === card.title) return ref;
}

export function installConversationFileMenu(scope, handlers) {
  const { current, changedPath } = handlers;
  const menus = scope.contextMenus ?? scope.get?.('contextMenus');
  if (!menus?.open || !menus.register || !menus.resolve) return;
  const open = menus.open;
  const lifetime = new AbortController();
  const options = { capture: true, signal: lifetime.signal };
  let origin, clearOrigin;
  function forgetOrigin() {
    clearTimeout(clearOrigin);
    origin = undefined;
  }
  let pending;
  function cancelLookup() {
    pending?.abort();
    pending = undefined;
  }

  async function openUpload(ref, card, sessionId, point) {
    const controller = pending = new AbortController();
    const active = () => !controller.signal.aborted && card.isConnected && inConversation(card, sessionId);
    try {
      const { path } = await disks.locateAttachment(ref, controller.signal);
      if (active() && uploadedFile(scope, card, sessionId)?.attachmentId === ref.attachmentId) {
        open.call(menus, { kind, value: { kind: 'file', value: { path, sessionId } } }, point);
      }
    } catch (error) {
      if (active()) menus.notify(error?.message || trExplorer('ui.cannotLocateUploadedFile'));
    } finally {
      if (pending === controller) pending = undefined;
    }
  }

  function inConversation(element, sessionId) {
    const content = element?.closest?.('[data-conversation-content]');
    return content && content.dataset.conversationSession === sessionId && current(sessionId);
  }

  // DSH resolves mentions, attachment links, tool output and delivery cards to
  // session paths itself. Redirect only file targets raised inside this chat.
  function chatFile(target, element) {
    const value = target?.value;
    return (target?.kind === 'file' || target?.kind === 'image') &&
      typeof value?.path === 'string' && value.path && !value.hostId && inConversation(element, value.sessionId);
  }
  function route(target, point, ...rest) {
    const source = origin?.element ?? document.activeElement;
    return open.call(this, chatFile(target, source) ? { kind, value: target } : target, point, ...rest);
  }

  // Some host triggers retain the original open function. Re-route the
  // matching occurrence before DSH publishes the menu, never a later one.
  const stopActive = menus.active?.subscribe?.(() => {
    const target = menus.active.getSnapshot();
    const gesture = origin;
    if (!gesture || !chatFile(target, gesture.element)) return;
    queueMicrotask(() => {
      if (lifetime.signal.aborted || gesture !== origin || menus.active.getSnapshot() !== target ||
          !chatFile(target, gesture.element)) return;
      open.call(menus, { kind, value: target }, gesture.point());
    });
  });

  function capture(event) {
    if (event.type === 'contextmenu' || event.key === 'Escape') {
      forgetOrigin();
      cancelLookup();
    }
    if (event.defaultPrevented || (event.type === 'keydown' && (event.repeat || event.isComposing
        || event.ctrlKey || event.altKey || event.metaKey
        || !(event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey)))) return;
    const element = event.target;
    // Browser event dispatch can run a microtask checkpoint between
    // document capture and React's delegated contextmenu listener.
    forgetOrigin();
    origin = { element, point() {
      if (event.clientX || event.clientY) return { x: event.clientX, y: event.clientY };
      const rect = element.getBoundingClientRect();
      return { x: rect.left, y: rect.bottom };
    } };
    clearOrigin = setTimeout(forgetOrigin, 0);
    // Quote buttons and the changes list have a click handler but no file target.
    const card = element.closest?.('[data-message-attachments] > span[title]');
    const trigger = card ?? element.closest?.('button[data-dwe-quote-path], ' + changedFileButton);
    if (!trigger || trigger.disabled) return;
    const sessionId = trigger.closest('[data-conversation-content]')?.dataset.conversationSession;
    if (!sessionId || !inConversation(trigger, sessionId)) return;
    const ref = card && uploadedFile(scope, card, sessionId);
    const path = !card && localPath(trigger.dataset.dweQuotePath ?? changedPath(trigger));
    if (!ref && !path) return;
    cancelLookup();
    event.preventDefault();
    event.stopPropagation();
    if (!card) trigger.focus({ preventScroll: true });
    const rect = trigger.getBoundingClientRect();
    const point = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : { x: rect.left, y: rect.bottom };
    if (ref) return void openUpload(ref, card, sessionId, point);
    open.call(menus, { kind, value: { kind: 'file', value: { path, sessionId } } }, point);
  }

  const removeIcons = scope.slots.inject('contextMenu.icon', function* () {
    for (const [id, , glyph] of actions()) {
      yield scope.slots.register({ name: 'contextMenu.icon', key: kind + '.' + id }, () => conversationMenuIcon(glyph));
    }
  });
  const removeActions = menus.register({
    id: kind, target: kind, order: 100,
    resolve: target => actions().map(([id, label]) => ({
      id, label, icon: { key: kind + '.' + id }, separatorBefore: id === 'locate',
      failureLabel: trExplorer('ui.fileOperationFailed'),
      run: async () => {
        if (!current(target.value.sessionId)) return;
        try { await runConversationAction(id, target.value, menus, handlers); }
        catch (error) { menus.notify(error?.message || trExplorer('ui.fileOperationFailed')); }
      },
    })),
  });
  const removeNative = menus.register({
    id: kind + '.native', target: kind, order: 200,
    resolve: (target, signal) => nativeFileActions(menus, target, signal, current),
  });
  menus.open = route;
  document.addEventListener('pointerdown', cancelLookup, options);
  document.addEventListener('contextmenu', capture, options);
  document.addEventListener('keydown', capture, options);
  return () => {
    cancelLookup();
    lifetime.abort();
    forgetOrigin();
    stopActive?.();
    if (menus.open === route) menus.open = open;
    if (menus.active?.getSnapshot()?.kind === kind) menus.close();
    removeNative();
    removeActions();
    removeIcons?.();
  };
}
