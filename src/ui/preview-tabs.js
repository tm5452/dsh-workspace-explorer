import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { fileIcon } from './file-icon.js';
import { createTabDragIcon } from './drag-icon.js';

const { createElement: h, useEffect, useRef } = react;

// Only the inline capsule folds. Keep the label and its click/drag target
// mounted, and avoid re-rendering the Explorer when the idle timer fires.
export function watchPreviewLabel(label) {
  let timer;
  const active = ':hover, :has(:focus-visible)';
  function expand() {
    clearTimeout(timer);
    label.removeAttribute('data-dwe-label-folded');
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!label.matches(active)) label.setAttribute('data-dwe-label-folded', '');
    }, 2000);
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  label.addEventListener('pointerenter', expand, options);
  label.addEventListener('focusin', expand, options);
  label.addEventListener('pointerleave', schedule, options);
  label.addEventListener('focusout', schedule, options);
  if (!label.matches(active)) schedule();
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
