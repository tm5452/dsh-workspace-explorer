import { browserId } from '../browser-tools.js';
import { t as trExplorer } from '../locales/index.js';
import { createTabDragIcon } from './drag-icon.js';
import { disks } from './workspace.js';
import { localPath, pathName, underPath } from './navigation.js';
import { createDropFrame } from './drop-overlay.js';
import { consumeDesktopDrop, createPreviewPageOverlay, isDesktopFileDrag, previewPageAt, visiblePreviewPage } from '../client/preview-drop.js';

const { useEffect, useRef } = react;
const dragType = 'application/x-dsh-workspace-explorer-file';
const stripSelector = '[data-dockkit-strip]';
const conversationContent = '[data-conversation-content]';
const editable = '[data-composer-input]:is([contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"])';
const imageTypes = new Map([
  ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'],
  ['gif', 'image/gif'], ['webp', 'image/webp'],
]);

function tabFrameBounds(strip) {
  const { left, top, right, bottom } = strip.getBoundingClientRect();
  return { left: left + 3, top: top + 2, right, bottom: bottom + 8 };
}

function sessionStrip(strip, sessionId) {
  return Boolean(strip && strip.closest('[data-sidebar-right-session]')?.dataset.sidebarRightSession === sessionId
    && strip.getClientRects().length && !strip.closest('[hidden], [inert], [aria-hidden="true"], [data-dockkit-float]'));
}

export function sourceStrip(source, sessionId) {
  const owner = source.closest('[data-sidebar-right-session]');
  if (owner && owner.dataset.sidebarRightSession !== sessionId) return;
  const paneId = source.closest('[data-dockkit-pane]')?.dataset.dockkitPane
    || source.closest('[data-dwe-origin-pane]')?.dataset.dweOriginPane;
  const strips = [...document.querySelectorAll('[data-sidebar-right-session="' + CSS.escape(sessionId) + '"] ' + stripSelector)]
    .filter(strip => sessionStrip(strip, sessionId));
  return strips.find(strip => paneId && (strip.dataset.dockkitStrip === paneId ||
    strip.closest('[data-dockkit-pane]')?.dataset.dockkitPane === paneId)) ??
    strips.find(strip => owner?.contains(strip)) ?? strips[0];
}

function tabStripAt(target, x, y) {
  const strip = target?.closest(stripSelector);
  if (strip) return strip;
  const nearby = target?.closest('[data-dockkit-pane]')?.querySelector(':scope > ' + stripSelector);
  if (!nearby) return null;
  const { left, top, right, bottom } = tabFrameBounds(nearby);
  return x >= left && x < right && y >= top && y < bottom ? nearby : null;
}

export function beginPreviewTabDrag(sessionId, reference, open) {
  const conversation = createDropFrame('conversation');
  const preview = open && createPreviewPageOverlay();
  const destination = element => preview && previewPageAt(element, sessionId);
  function hide() { conversation.hide(); preview?.hide(); }
  return {
    move(x, y) {
      const element = document.elementFromPoint(x, y);
      const page = destination(element);
      preview?.show(page ?? visiblePreviewPage(sessionId), Boolean(page));
      const area = conversationDropArea(sessionId)?.area;
      if (!area) { conversation.hide(); return; }
      const bounds = conversationFrameBounds(area, sessionId);
      conversation.show(bounds, !page && conversationHit(area, sessionId, element, x, y, bounds));
    },
    finish(x, y) {
      hide();
      const element = document.elementFromPoint(x, y);
      const page = destination(element);
      if (page) open(page.dataset.dwePreviewPane, page.dataset.dwePreviewPage);
      else if (conversationHit(conversationDropArea(sessionId)?.area, sessionId, element, x, y)) reference();
    },
    cancel: hide,
  };
}

function conversationFrameBounds(area, sessionId) {
  const { left, top, right, bottom } = area.getBoundingClientRect();
  const column = document.querySelector('[data-rightbar-col]');
  if (column?.previousElementSibling === area && document.documentElement?.clientWidth) {
    const clearance = parseFloat(getComputedStyle(column).getPropertyValue('--dwe-panel-top')) || 0;
    const overlay = column.parentElement?.hasAttribute('data-dwe-overlay-frame');
    return { container: overlay ? column.parentElement : undefined, left, top: top + clearance, right: document.documentElement.clientWidth, bottom,
      chatGutter: Math.max(0, document.documentElement.clientWidth - right) };
  }
  const selector = '[data-sidebar-right-panel][data-sidebar-right-session="' + CSS.escape(sessionId) + '"] [data-dockkit-strip]';
  const tabs = [...document.querySelectorAll(selector)].find(strip =>
    strip.getClientRects().length && !strip.closest('[hidden], [inert], [aria-hidden="true"]'));
  return { left, top: tabs ? tabFrameBounds(tabs).top : top + 4, right, bottom };
}

// In overlay mode the panel and rail own their pixels, including transparent gaps.
function conversationHit(area, sessionId, target, x, y, bounds) {
  if (!area || !target) return false;
  const region = bounds ?? conversationFrameBounds(area, sessionId);
  const { left, right, top, bottom } = region;
  if (x < left || x >= right || y < top || y >= bottom) return false;
  if (!area.contains(target)) {
    if (region.container) return false;
    const rail = target.closest?.('.dwe-sidebar-header-controls');
    return Boolean(rail && !rail.hasAttribute('data-dwe-shortcuts-fullscreen'));
  }
  if (region.container) {
    const drawer = region.container.querySelector('[data-dwe-overlay][data-sidebar-right-open]:not([hidden] *)');
    const lower = drawer?.querySelector('.dwe-panel-lower:not([inert])');
    for (const node of [drawer, lower, document.querySelector('.dwe-sidebar-header-controls')]) {
      if (!node || node.hidden) continue;
      const box = node.getBoundingClientRect();
      if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) return false;
    }
  }
  return true;
}

function composerCard(target, sessionId) {
  if (!sessionId || !(target instanceof Element)) return null;
  const conversation = target.closest(conversationContent);
  if (conversation?.dataset.conversationSession !== sessionId) return null;
  const card = target.closest('[data-composer-card]');
  return card?.querySelector(editable) ? card : null;
}

function conversationDropArea(sessionId) {
  if (!sessionId) return;
  const selector = conversationContent + '[data-conversation-session="' + CSS.escape(sessionId) + '"]';
  for (const content of document.querySelectorAll(selector)) {
    if (content.closest('[data-sidebar-right-panel], [hidden], [inert], [aria-hidden="true"]')) continue;
    if (!content.getClientRects().length || !content.querySelector(editable)) continue;
    const parent = content.parentElement;
    const center = document.querySelector('[data-rightbar-col]')?.previousElementSibling;
    const area = center?.contains(content) ? center : content.closest(':has(> header [data-conversation-header-leading])') ?? parent ?? content;
    return { area, content };
  }
}

export function insertPaths(input, items) {
  const referencesOnly = typeof input?.addReferences === 'function';
  if (!referencesOnly && typeof input?.addFiles !== 'function') return false;
  if (input.canInsertReferences?.() === false) return false;
  if (items.some(({ path }) => path.startsWith('/') && /[\u0000-\u001f\u007f-\u009f"]/u.test(path))) {
    input.notify?.('error', trExplorer('ui.cannotReferenceThisPathAttachThe'));
    return true;
  }
  const references = items.map(({ path, name, folder }) => {
    const absolute = path.startsWith('/') ? path : path.replaceAll('\\', '/');
    const target = folder && !absolute.endsWith('/') ? absolute + '/' : absolute;
    const ref = /\s/u.test(target) ? '@"' + target + '"' : '@' + target;
    const label = name || pathName(path);
    return { source: 'reference', ref, label, appearance: folder ? 'folder' : 'file', clipboardText: ref };
  });
  // Restore the draft selection before the insertion moves it past the new chips.
  input.focus?.();
  // Do not retry a rejected public insertion through the shell's internal API.
  return (referencesOnly ? input.addReferences(references) : input.addFiles(references, [])) !== false;
}

export function installConversationPathDrop(mounted, getInput) {
  const lifetime = new AbortController();
  const capture = { capture: true, signal: lifetime.signal };
  const { show: showFrame, hide: reset, dispose } = createDropFrame('conversation');

  function start(event) {
    if (!event.dataTransfer?.types.includes(dragType)) return;
    const sessionId = mounted.getSnapshot();
    const area = conversationDropArea(sessionId)?.area;
    if (area) showFrame(conversationFrameBounds(area, sessionId), false);
  }

  function hover(event) {
    const desktop = isDesktopFileDrag(event);
    if (!desktop && !event.dataTransfer?.types.includes(dragType)) return;
    const sessionId = mounted.getSnapshot();
    const area = conversationDropArea(sessionId)?.area;
    if (!area) { reset(); return; }
    const bounds = conversationFrameBounds(area, sessionId);
    const active = conversationHit(area, sessionId, event.target, event.clientX, event.clientY, bounds)
      && !previewPageAt(event.target, sessionId);
    showFrame(bounds, active);
    if (!desktop || !active) return;
    // Let DSH arm its native fallback until we have paths and a working input.
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function drop(event) {
    reset();
    if (!isDesktopFileDrag(event)) return;
    const sessionId = mounted.getSnapshot();
    const area = conversationDropArea(sessionId)?.area;
    if (!conversationHit(area, sessionId, event.target, event.clientX, event.clientY)
        || previewPageAt(event.target, sessionId)) return;
    const files = event.dataTransfer?.files;
    const bridge = window.__DSH_HOST_PATHS__;
    if (!files?.length) return;
    let items;
    try {
      const entries = [...(event.dataTransfer.items ?? [])].filter(item => item.kind === 'file');
      items = [...files].map((file, index) => ({
        path: localPath(bridge.pathFor(file)), name: file.name,
        folder: entries[index]?.webkitGetAsEntry?.()?.isDirectory === true,
      }));
    }
    catch { /* The host could not resolve the native file paths. */ }
    if (!items || items.some(item => !item.path)) return;
    try {
      if (!insertPaths(getInput(sessionId), items)) return;
    } catch { return; }
    consumeDesktopDrop(event);
  }

  const stop = mounted.subscribe(reset);
  document.addEventListener('dragstart', start, { signal: lifetime.signal });
  document.addEventListener('dragenter', hover, capture);
  document.addEventListener('dragover', hover, capture);
  document.addEventListener('dragleave', event => {
    if (!event.relatedTarget) reset();
  }, capture);
  document.addEventListener('drop', drop, capture);
  window.addEventListener('dragend', reset, capture);
  window.addEventListener('blur', reset, capture);
  return () => {
    lifetime.abort();
    stop();
    dispose();
  };
}

export async function sendComposerFiles(sessionId, getInput, items, mode, root, signal, target, progress) {
  if (!sessionId || signal?.aborted) return;
  function targetCard(target) {
    return composerCard(target, sessionId);
  }

  function currentCard() {
    const conversation = '[data-conversation-session="' + CSS.escape(sessionId) + '"]';
    return [...document.querySelectorAll(conversation + ' [data-composer-card]')]
      .find(card => card.getClientRects().length && targetCard(card) === card);
  }

  if (mode === 'reference') {
    if (!insertPaths(getInput(sessionId), items)) throw new Error(trExplorer('ui.cannotReferenceFilePath'));
    return;
  }
  const card = target ?? currentCard();
  if (!card || targetCard(card) !== card) throw new Error(trExplorer('ui.noMessageComposerAvailable'));
  const data = new DataTransfer();
  if (mode === 'text') {
    data.setData('text/plain', items.map(item => item.path).join('\n'));
    const editor = card.querySelector(editable);
    editor.focus({ preventScroll: true });
    editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
    return;
  }
  const large = items.find(file => file.size > 32 * 1024 * 1024);
  if (large) throw new Error(large.name + trExplorer('ui.exceeds32MBUseAReference'));
  let index = 0;
  for (const file of items) {
    progress?.(trExplorer('ui.readingAttachment') + (++index) + '/' + items.length + ' · ' + file.name);
    const bytes = await disks.readBytes(file.path, signal, root).catch(error => {
      throw new Error(file.name + ' · ' + error.message);
    });
    if (signal?.aborted) return;
    if (!card.isConnected || targetCard(card) !== card) throw new Error(trExplorer('ui.conversationChangedAttachInTheOriginal'));
    const extension = file.name.split('.').at(-1)?.toLowerCase();
    data.items.add(new File([bytes], file.name, {
      type: imageTypes.get(extension) ?? 'application/octet-stream',
    }));
  }
  // Pass attachments through DSH's existing validation and draft intake.
  card.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
}

export function useComposerDrop(sessionId, openFolderTab, openPreviewFiles, reportError, root, getInput, progress) {
  const nativeDrag = useRef(null);
  const pointerStart = useRef(null);
  const sendToComposer = useRef(null);

  useEffect(() => {
    if (!sessionId) return;
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const capture = { signal, capture: true };
    const stripFrame = createDropFrame('tabs');
    const previewFrame = createPreviewPageOverlay();

    let reading = false;
    async function insert(items, mode, card) {
      if (mode === 'attachment' && reading) return;
      if (mode === 'attachment') reading = true;
      reportError('');
      try {
        await sendComposerFiles(sessionId, getInput, items, mode, root, signal, card, progress);
        if (!signal.aborted && mode === 'attachment') progress?.(trExplorer('ui.checkTheAttachmentsInYourDraft'));
      } catch (error) {
        if (!signal.aborted) { progress?.(''); reportError(trExplorer('ui.cannotAddToChat') + (error?.message || String(error))); }
      } finally {
        if (mode === 'attachment') reading = false;
      }
    }
    sendToComposer.current = insert;

    function start(event) {
      const drag = nativeDrag.current;
      const source = event.target;
      if (!(drag?.folder || drag?.preview) || !event.dataTransfer?.types.includes(drag.type) || !(source instanceof Element)) return;
      showTargets(drag, source);
    }

    function showTargets(drag, source) {
      if (drag.folder) drag.strip = sourceStrip(source, sessionId);
      if (drag.folder && drag.strip) stripFrame.show(tabFrameBounds(drag.strip), false);
      if (drag.preview || drag.pointer) document.documentElement.setAttribute('data-dwe-explorer-file-drag', '');
      if (drag.preview) {
        previewFrame.show(visiblePreviewPage(sessionId), false);
      }
    }

    function over(event) {
      const drag = nativeDrag.current;
      if (!drag || !event.dataTransfer?.types.includes(drag.type)) return;
      if (!hoverAt(event, drag)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }

    function hoverAt(event, drag) {
      const page = drag.preview && previewPageAt(event.target, sessionId);
      const strip = dropStrip(event, drag);
      if (strip) drag.strip = strip;
      if (drag.folder && !page && sessionStrip(drag.strip, sessionId)) stripFrame.show(tabFrameBounds(drag.strip), Boolean(strip));
      else stripFrame.hide();
      if (drag.preview) previewFrame.show(page ?? visiblePreviewPage(sessionId), Boolean(page));
      const area = conversationDropArea(sessionId)?.area;
      const bounds = area && conversationFrameBounds(area, sessionId);
      const chat = !page && !strip && conversationHit(area, sessionId, event.target, event.clientX, event.clientY, bounds);
      if (drag.pointer) {
        if (bounds) chatFrame.show(bounds, chat);
        else chatFrame.hide();
      }
      return page || strip || chat;
    }

    function resetNative() {
      if (nativeDrag.current?.preview) document.documentElement.removeAttribute('data-dwe-explorer-file-drag');
      nativeDrag.current = null;
      stripFrame.hide();
      previewFrame.hide();
    }

    function dropStrip({ target, clientX, clientY }, drag) {
      if (!drag.folder || !(target instanceof Element)) return null;
      const strip = tabStripAt(target, clientX, clientY);
      if (strip) return sessionStrip(strip, sessionId) ? strip : null;
      const owner = target.closest('[data-sidebar-right-session]');
      if (owner && owner.dataset.sidebarRightSession !== sessionId) return null;
      if (!sessionStrip(drag.strip, sessionId) || target.closest('[data-dockkit-float]')) return null;
      const { left, top, right, bottom } = tabFrameBounds(drag.strip);
      return clientX >= left && clientX < right && clientY >= top && clientY < bottom ? drag.strip : null;
    }

    function drop(event) {
      const drag = nativeDrag.current;
      if (!drag || event.dataTransfer?.getData(drag.type) !== drag.token) return;
      dropAt(event, drag);
    }

    function dropAt(event, drag) {
      const page = drag.preview && previewPageAt(event.target, sessionId);
      const strip = dropStrip(event, drag);
      const destination = strip || page ? null : conversationDropArea(sessionId);
      resetNative();
      if (!page && !strip && !conversationHit(destination?.area, sessionId, event.target, event.clientX, event.clientY)) return;
      if (!drag.pointer) {
        event.preventDefault();
        event.stopPropagation();
      }
      if (page || strip) {
        reportError('');
        const paneId = page?.dataset.dwePreviewPane ?? (strip?.closest('[data-dockkit-pane]')?.dataset.dockkitPane || strip?.dataset.dockkitStrip);
        if (drag.preview) {
          const files = drag.items.filter(item => !item.folder).map(item => ({ absolute: item.path, name: item.name, size: item.size }));
          openPreviewFiles(files, root, paneId, sessionId, page?.dataset.dwePreviewPage);
        }
        else openFolderTab(drag.folder, paneId);
      } else void insert(drag.items, 'reference');
    }

    // Linux desktop shells may cancel HTML drag or discard custom MIME data.
    // Track only primary drags initiated by this explorer's own React handlers.
    const chatFrame = createDropFrame('conversation');
    let cancelPointer;
    pointerStart.current = (event, data) => {
      if (event.button !== 0 || event.isPrimary === false || event.pointerType === 'touch') return;
      const source = event.currentTarget;
      if (source.disabled || !event.nativeEvent?.isTrusted) return;
      const owner = source.closest('[data-sidebar-right-session]');
      if (owner && owner.dataset.sidebarRightSession !== sessionId) return;
      cancelPointer?.();
      const { pointerId, clientX, clientY } = event;
      const drag = { ...data, pointer: true };
      const controller = new AbortController();
      const options = { capture: true, signal: controller.signal };
      let badge;
      function cancel() {
        controller.abort();
        cancelPointer = undefined;
        if (!badge) return;
        badge.dispose();
        if (source.hasPointerCapture(pointerId)) source.releasePointerCapture(pointerId);
        chatFrame.hide();
        document.documentElement.removeAttribute('data-dwe-explorer-file-drag');
        resetNative();
      }
      function point(e) {
        return { target: document.elementFromPoint(e.clientX, e.clientY), clientX: e.clientX, clientY: e.clientY };
      }
      function move(e) {
        if (e.pointerId !== pointerId) return;
        if (!(e.buttons & 1) || !source.isConnected) return cancel();
        if (!badge) {
          if (Math.hypot(e.clientX - clientX, e.clientY - clientY) < 5) return;
          source.setPointerCapture(pointerId);
          badge = createTabDragIcon(source.querySelector('svg, img'));
          showTargets(drag, source);
          const guard = new AbortController();
          const guardOptions = { capture: true, signal: guard.signal };
          window.addEventListener('click', click => {
            if (click.detail === 0) return;
            guard.abort();
            click.preventDefault();
            click.stopImmediatePropagation();
          }, guardOptions);
          window.addEventListener('pointerdown', () => guard.abort(), guardOptions);
          signal.addEventListener('abort', () => guard.abort(), { once: true, signal: guard.signal });
        }
        badge.move(e.clientX, e.clientY);
        hoverAt(point(e), drag);
      }
      cancelPointer = cancel;
      window.addEventListener('pointermove', move, options);
      window.addEventListener('pointerup', e => {
        if (e.pointerId !== pointerId) return;
        const release = badge && e.button === 0 && point(e);
        cancel();
        if (release?.target && source.isConnected) dropAt(release, drag);
      }, options);
      const lost = e => { if (e.pointerId === pointerId) cancel(); };
      window.addEventListener('pointercancel', lost, options);
      source.addEventListener('lostpointercapture', lost, options);
      window.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); }, options);
      window.addEventListener('blur', e => { if (e.target === window) cancel(); }, options);
      window.addEventListener('dragstart', e => { if (source.contains(e.target)) e.preventDefault(); }, options);
    };

    document.addEventListener('dragstart', start, { signal });
    document.addEventListener('dragenter', over, capture);
    document.addEventListener('dragover', over, capture);
    document.addEventListener('dragleave', event => {
      if (!event.relatedTarget) {
        stripFrame.hide();
        previewFrame.hide();
      }
    }, capture);
    document.addEventListener('drop', drop, capture);
    window.addEventListener('dragend', resetNative, { signal });
    window.addEventListener('blur', resetNative, { signal });
    return () => {
      lifetime.abort();
      if (reading) progress?.('');
      cancelPointer?.();
      pointerStart.current = null;
      chatFrame.dispose();
      sendToComposer.current = null;
      resetNative();
      stripFrame.dispose();
      previewFrame.dispose();
    };
  }, [sessionId, openFolderTab, openPreviewFiles, reportError, root, getInput]);

  function startTransfer(event, type, data) {
    if (!sessionId) {
      event.preventDefault();
      return;
    }
    if (event.type === 'pointerdown') return pointerStart.current?.(event, data);
    const token = browserId();
    nativeDrag.current = { token, type, ...data };
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(type, token);
  }

  return {
    startDrag: (event, items, tab = {}) => startTransfer(event, dragType, { items, ...tab }),
    startPreviewDrag: (_source, file) => beginPreviewTabDrag(sessionId,
      () => sendToComposer.current?.([{ path: file.absolute, name: file.name }], 'reference'),
      (paneId, address) => openPreviewFiles([file], root, paneId, sessionId, address)),
    send: (items, mode) => sendToComposer.current?.(items, mode),
  };
}
