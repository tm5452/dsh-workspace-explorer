import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { fileIcon } from './file-icon.js';
import { createTabDragIcon } from './drag-icon.js';

const { createElement: h, useEffect, useRef } = react;

const verticalReader = '.cm-scroller, .dwe-text, .dwe-markdown-scroll, .dwe-pdf-scroll, .dwe-diff-scroll, .dshpx-scroll';
const frames = '.dwe-office-frame, .dwe-html-preview';

// The portal may acquire a reader after the label mounts, or exchange a
// document for a diff. Track the document viewport, not nested code blocks.
function watchReaderPosition(anchor, report, signal) {
  const body = anchor.parentElement;
  const options = { signal, capture: true, passive: true };
  let reader, embedded, htmlTop = true;
  function update() {
    if (!reader) return report(undefined);
    const top = body.scrollTop <= 0 && (reader.matches('.dwe-html-preview') ? htmlTop : reader.scrollTop <= 0);
    report(top);
  }
  function scroll(event) {
    if (event.target === body || event.target === reader) update();
    else if (event.target.matches?.(verticalReader)) {
      reader = event.target;
      update();
    }
  }
  function connect() {
    const frame = anchor.querySelector(frames);
    if (frame !== embedded) htmlTop = true;
    embedded = frame;
    reader = anchor.querySelector('.dwe-diff-scroll') ?? anchor.querySelector(verticalReader) ?? frame;
    if (frame?.matches('.dwe-office-frame')) {
      const doc = frame.contentDocument;
      if (doc) {
        reader = doc.querySelector('.de-grid, .de-scroll') ?? frame;
        doc.addEventListener('scroll', officeScroll, options);
      }
    }
    if (frame?.matches('.dwe-html-preview')) frame.contentWindow?.postMessage('dwe-query-top', '*');
    update();
  }
  function officeScroll(event) {
    if (!anchor.contains(embedded) || event.target.ownerDocument !== embedded?.contentDocument ||
        !event.target.matches?.('.de-scroll, .de-grid')) return;
    reader = event.target;
    update();
  }
  body.addEventListener('scroll', scroll, options);
  anchor.addEventListener('load', event => {
    if (event.target.matches?.(frames)) connect();
  }, options);
  window.addEventListener('message', event => {
    if (!embedded?.matches('.dwe-html-preview') || event.source !== embedded.contentWindow ||
        event.data?.type !== 'dwe-html-top' || typeof event.data.top !== 'boolean') return;
    htmlTop = event.data.top;
    update();
  }, options);
  const observer = new MutationObserver(records => {
    if (!reader || (!embedded && !anchor.contains(reader)) || (embedded && !anchor.contains(embedded)) ||
        records.some(record => [...record.addedNodes].some(node => node.matches?.('.dwe-file-comparison')))) connect();
  });
  observer.observe(anchor, { childList: true, subtree: true });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  connect();
}

// Keep the click and drag target mounted throughout the fold.
export function watchPreviewLabel(label, anchor) {
  let timer, atTop;
  const active = ':hover, :has(:focus-visible)';
  function expand() {
    clearTimeout(timer);
    label.removeAttribute('data-dwe-label-folded');
  }
  function fold() {
    if (!atTop && !label.matches(active)) label.setAttribute('data-dwe-label-folded', '');
  }
  function schedule() {
    clearTimeout(timer);
    if (!atTop) timer = setTimeout(fold, atTop === false ? 1000 : 2000);
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  label.addEventListener('pointerenter', expand, options);
  label.addEventListener('focusin', expand, options);
  label.addEventListener('pointerleave', schedule, options);
  label.addEventListener('focusout', schedule, options);
  if (!label.matches(active)) schedule();
  if (anchor) watchReaderPosition(anchor, top => {
    if (top === atTop) return;
    atTop = top;
    clearTimeout(timer);
    if (top) expand();
    else if (top === false) fold();
    else schedule();
  }, controller.signal);
  return () => {
    controller.abort();
    expand();
  };
}

export function PreviewFileLabel({ item, canDragOut, startPreviewDrag, contextMenu, labelRef, onLocate, onOpen }) {
    useExplorerLocale();
  const strip = useRef(null);
  const dragging = useRef(null);
  const didDrag = useRef(false);
  const pendingLocate = useRef();
  const { file } = item;

  function reset() {
    const drag = dragging.current;
    if (!drag) return;
    dragging.current = null;
    drag.listeners.abort();
    drag.external?.cancel();
    drag.badge?.dispose();
    if (drag.badge) document.documentElement.removeAttribute('data-dwe-preview-dragging');
  }

  useEffect(() => () => {
    clearTimeout(pendingLocate.current);
    reset();
  }, [file.absolute, canDragOut]);

  function click(event) {
    clearTimeout(pendingLocate.current);
    if (event.detail && didDrag.current) return;
    if (!onLocate) {
      if (!event.detail) onOpen?.(file, event.currentTarget);
      return;
    }
    // Keyboard activation has no second click. Mouse double-clicks must not navigate first.
    if (!event.detail || !onOpen) onLocate(file);
    else if (event.detail === 1) pendingLocate.current = setTimeout(() => onLocate(file), 280);
  }

  function doubleClick(event) {
    clearTimeout(pendingLocate.current);
    if (didDrag.current || event.shiftKey || event.ctrlKey || event.metaKey) return;
    event.stopPropagation();
    onOpen(file, event.currentTarget, true);
  }

  function start(event) {
    if (event.button !== 0 || !event.isPrimary || dragging.current) return;
    clearTimeout(pendingLocate.current);
    didDrag.current = false;
    if (!canDragOut) return;
    const source = event.currentTarget;
    const { clientX, clientY, pointerId, pointerType, isPrimary } = event;
    const listeners = new AbortController();
    const capture = { capture: true, signal: listeners.signal };
    const drag = { listeners };
    dragging.current = drag;

    window.addEventListener('pointermove', event => {
      if (event.pointerId !== pointerId) return;
      if (!(event.buttons & 1)) { reset(); return; }
      const { clientX: x, clientY: y } = event;
      if (!drag.badge) {
        if (Math.hypot(x - clientX, y - clientY) <= 6) return;
        didDrag.current = true;
        document.documentElement.setAttribute('data-dwe-preview-dragging', '');
        drag.external = startPreviewDrag?.(strip.current, file, { clientX, clientY, pointerId, pointerType, isPrimary });
        drag.badge = createTabDragIcon(source.querySelector('.dwe-preview-icon :is(svg, img)'));
      }
      drag.external?.move(x, y);
      drag.badge.move(x, y);
    }, capture);
    window.addEventListener('pointerup', event => {
      if (event.pointerId !== pointerId) return;
      drag.external?.finish(event.clientX, event.clientY);
      reset();
    }, capture);
    window.addEventListener('pointercancel', reset, capture);
    window.addEventListener('keydown', event => { if (event.key === 'Escape') reset(); }, capture);
    window.addEventListener('blur', reset, { signal: listeners.signal });
  }

  return h('div', { ref: strip, className: 'dwe-preview-tabs', role: 'group', 'aria-label': trExplorer('ui.previewFile'), 'data-dwe-reference-only': true },
    h('div', { className: 'dwe-preview-name', onContextMenu: event => {
      clearTimeout(pendingLocate.current);
      contextMenu?.(event, item);
    } },
      h('button', {
        ref: labelRef, type: 'button', className: 'dwe-preview-drag', 'data-draggable': canDragOut || undefined,
        'data-dwe-locate': onLocate || onOpen ? true : undefined,
        title: (onLocate ? trExplorer('ui.clickToLocateInTheFile') : '') + (onOpen ? trExplorer('ui.doubleClickToOpenAsConfigured') : '') + file.absolute,
        onDragStart: event => event.preventDefault(), onPointerDown: start,
        onClick: onLocate || onOpen ? click : undefined, onDoubleClick: onOpen ? doubleClick : undefined,
      }, h('span', { className: 'dwe-preview-icon', 'aria-hidden': true }, fileIcon(file.name, 'file')),
      h('span', { className: 'dwe-preview-filename' }, file.name))));
}

export function headerBackdrop() {
  return h('div', { className: 'dwe-header-tint', 'aria-hidden': true });
}
