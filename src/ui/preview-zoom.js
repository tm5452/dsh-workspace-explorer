import { isMac } from './platform.js';
import { previewMovedEvent } from './preview-surface.js';

const { useEffect, useLayoutEffect, useRef, useState } = react;

function wheelZoom(event, height, zoom, minimum = .25) {
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
  const delta = Math.max(-100, Math.min(100, event.deltaY * unit));
  return Math.max(minimum, Math.min(6, zoom * Math.exp(-delta * 0.002)));
}

function installPointerPan(element, signal, canPan, moveBy) {
  let pointer;

  function start(event) {
    if (event.button !== 0 || pointer || !canPan(event)) return;
    event.preventDefault();
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    element.setPointerCapture(pointer.id);
    element.setAttribute('data-dwe-panning', '');
  }

  function move(event) {
    if (pointer?.id !== event.pointerId) return;
    moveBy(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }

  function end(event) {
    if (pointer?.id !== event.pointerId) return;
    pointer = undefined;
    element.removeAttribute('data-dwe-panning');
  }

  element.addEventListener('pointerdown', start, { signal });
  element.addEventListener('pointermove', move, { signal });
  element.addEventListener('lostpointercapture', end, { signal });
}

// Use the Office viewer's steps. A missing manual scale means fit-to-width.
const pdfSteps = [.25, .33, .5, .67, .75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export function pdfZoomStep(current, direction) {
  return direction > 0 ? pdfSteps.find(value => value > current + .001)
    : pdfSteps.findLast(value => value < current - .001);
}

export function usePreviewZoom(viewport, renderAtZoom, position) {
  const action = useRef(null);
  const [scale, setScale] = useState(position.zoom);
  useLayoutEffect(() => {
    const element = viewport.current;
    const controller = new AbortController();
    const { signal } = controller;
    let settle;

    function updatePan() {
      const zoom = position.zoom;
      element.toggleAttribute('data-dwe-pan-ready', zoom != null && (zoom > 1 || element.scrollWidth > element.clientWidth));
    }
    function apply(value) {
      element.toggleAttribute('data-dwe-manual-zoom', value != null);
      if (value == null) element.style.removeProperty('--dwe-pdf-scale');
      else element.style.setProperty('--dwe-pdf-scale', value);
      updatePan();
    }
    apply(position.zoom);

    function change(direction, event) {
      const rect = element.getBoundingClientRect();
      const inset = previewTopInset(element, rect.top);
      const x = event?.clientX ?? rect.left + rect.width / 2;
      const y = event?.clientY ?? rect.top + (rect.height + inset) / 2;
      // Anchor the actual page, including over gaps or margins. Page gaps
      // and the header don't scale, and a PDF can mix different paper sizes.
      const page = pdfPageAt(element, element.scrollTop + y - rect.top);
      if (!page) return;
      const current = position.zoom ?? Number(page.dataset.fitScale);
      const next = event ? wheelZoom(event, element.clientHeight, current, Math.min(.25, current))
        : direction ? pdfZoomStep(current, direction) : position.zoom == null ? 1 : undefined;
      if ((direction && next == null) || next === position.zoom || (event && next === current)) return;

      const before = page.getBoundingClientRect();
      if (!before.width || !before.height) return;
      const u = (x - before.left) / before.width;
      const v = (y - before.top) / before.height;
      const atTop = !event && element.scrollTop === 0;
      position.zoom = next;
      apply(next);
      const after = page.getBoundingClientRect();
      element.scrollLeft += after.left + u * after.width - x;
      if (!atTop) element.scrollTop += after.top + v * after.height - y;
      setScale(next);
      // Update layout immediately, replace only visible bitmaps after input settles.
      clearTimeout(settle);
      settle = setTimeout(() => renderAtZoom(next), 120);
    }
    action.current = change;
    function wheel(event) {
      if (!(event.ctrlKey || (isMac && event.metaKey)) || !event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      change(0, event);
    }
    element.addEventListener('wheel', wheel, { passive: false, signal });
    const observer = new ResizeObserver(updatePan);
    observer.observe(element);
    installPointerPan(element, signal, event => event.pointerType === 'mouse'
        && element.hasAttribute('data-dwe-pan-ready'), (dx, dy) => {
      element.scrollLeft -= dx;
      element.scrollTop -= dy;
    });
    return () => {
      action.current = null;
      observer.disconnect();
      controller.abort();
      clearTimeout(settle);
    };
  }, [viewport, renderAtZoom, position]);
  return { scale, change: direction => action.current?.(direction) };
}

export function pdfPageAt(viewport, top) {
  const pages = viewport.children;
  if (!pages[0]?.dataset.pdfPage) return;
  let first = 0;
  let last = pages.length - (viewport.lastElementChild.dataset.pdfPage ? 1 : 2);
  while (first < last) {
    const mid = Math.ceil((first + last) / 2);
    if (pages[mid].offsetTop <= top) first = mid;
    else last = mid - 1;
  }
  return pages[first];
}

function topBar(viewport) {
  if (viewport.matches('.dwe-image-scroll') && viewport.closest('.dwe-preview-pane-host')) return null;
  const header = viewport.closest('.dwe-preview-body')?.previousElementSibling;
  return header?.matches('.dwe-preview-bar') ? header : null;
}

export function previewTopInset(viewport, top = viewport.getBoundingClientRect().top, header = topBar(viewport)) {
  if (!header) return 0;
  const box = header.getBoundingClientRect();
  const scale = header.closest('[data-dwe-click-motion]') && box.height && header.offsetHeight
    ? box.height / header.offsetHeight : 1;
  return Math.max(0, (box.bottom - top) / scale);
}

export function useMediaViewport(viewport) {
  const reset = useRef(null);
  const [modified, setModified] = useState(false);
  useEffect(() => {
    const element = viewport.current;
    const controller = new AbortController();
    const { signal } = controller;
    let zoom = 1;
    let x = 0;
    let y = 0;
    const image = element.firstElementChild;
    let header = null;
    let moveFrame;
    let width = 0;
    let height = 0;
    let centerX = 0;
    let centerY = 0;
    let fitWidth = 0;
    let fitHeight = 0;
    let appliedX;
    let appliedY;
    let pointer;
    let dirty = false;

    function setOffset() {
      // On each axis, keep the smaller area's center within the larger area's edges.
      const limitX = Math.max(width, fitWidth * zoom) / 2;
      const limitY = Math.max(height, fitHeight * zoom) / 2;
      x = Math.max(-limitX, Math.min(limitX, x));
      y = Math.max(-limitY, Math.min(limitY, y));
      const changed = Math.abs(zoom - 1) > 1e-6 || Math.abs(x) > .01 || Math.abs(y) > .01;
      if (dirty !== changed) {
        dirty = changed;
        setModified(changed);
      }
      if (appliedX !== x) {
        element.style.setProperty('--dwe-image-x', x + 'px');
        appliedX = x;
      }
      if (appliedY !== y) {
        element.style.setProperty('--dwe-image-y', y + 'px');
        appliedY = y;
      }
    }

    function measurePosition(view = element.getBoundingClientRect(),
      inset = previewTopInset(element, view.top)) {
      centerX = view.left + view.width / 2;
      centerY = view.top + (view.height + inset) / 2;
    }

    function measureGeometry() {
      const nextHeader = topBar(element);
      if (nextHeader !== header) {
        if (header) observer.unobserve(header);
        header = nextHeader;
        if (header) observer.observe(header);
      }
      const view = element.getBoundingClientRect();
      const inset = previewTopInset(element, view.top, header);
      // ResizeObserver can run while the reader is still thumbnail-sized.
      // Fit the image to layout pixels, not its transformed screen bounds.
      if (!element.clientWidth || element.clientHeight <= inset) return;
      width = element.clientWidth;
      height = element.clientHeight - inset;
      measurePosition(view, inset);
      const ratio = image.naturalWidth / image.naturalHeight || 1;
      const smallWindow = element.closest('[data-dwe-file-preview-float]:not([data-dwe-float-maximized])');
      fitWidth = Math.min(smallWindow ? Infinity : image.naturalWidth, width, height * ratio);
      fitHeight = fitWidth / ratio;
      const value = fitWidth + 'px';
      if (image.style.getPropertyValue('--dwe-fit-width') !== value) image.style.setProperty('--dwe-fit-width', value);
      setOffset();
    }

    function wheel(event) {
      measurePosition();
      if (!event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      const next = wheelZoom(event, height, zoom);
      if (next === zoom) return;
      const ratio = next / zoom;
      // Keep the point under the pointer in place while scaling around the image center.
      x += (event.clientX - centerX - x) * (1 - ratio);
      y += (event.clientY - centerY - y) * (1 - ratio);
      zoom = next;
      element.style.setProperty('--dwe-preview-zoom', zoom);
      setOffset();
    }

    function start(event) {
      if (event.button !== 0 || pointer || event.target.closest('button, input')) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    }

    function move(event) {
      if (pointer?.id !== event.pointerId) return;
      if (!(event.buttons & 1)) { end(); return; }
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (!pointer.dragging) {
        if (Math.hypot(dx, dy) < 6) return;
        pointer.dragging = true;
        element.setAttribute('data-dwe-panning', '');
        element.setPointerCapture(pointer.id);
      }
      if (event.cancelable) event.preventDefault();
      x += dx;
      y += dy;
      setOffset();
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }

    function end(event) {
      if (event?.pointerId !== undefined && pointer?.id !== event.pointerId) return;
      const id = pointer?.id;
      pointer = undefined;
      element.removeAttribute('data-dwe-panning');
      if (id !== undefined && element.hasPointerCapture(id)) element.releasePointerCapture(id);
    }

    reset.current = () => {
      end();
      zoom = 1;
      x = y = 0;
      element.style.removeProperty('--dwe-preview-zoom');
      measureGeometry();
    };
    element.addEventListener('wheel', wheel, { passive: false, signal });
    element.addEventListener('pointerenter', () => measurePosition(), { signal });
    element.addEventListener('pointerdown', start, { signal });
    element.addEventListener('lostpointercapture', end, { signal });
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
    window.addEventListener('blur', end, { signal });
    document.addEventListener('scroll', event => {
      if (event.target === document || event.target.contains?.(element)) measurePosition();
    }, { capture: true, passive: true, signal });
    const observer = new ResizeObserver(measureGeometry);
    observer.observe(element);
    // Moving a viewer can change the header without resizing the viewport.
    document.addEventListener(previewMovedEvent, event => {
      if (moveFrame !== undefined || !event.target.contains?.(element)) return;
      moveFrame = requestAnimationFrame(() => {
        moveFrame = undefined;
        measureGeometry();
      });
    }, { signal });
    image.addEventListener('load', measureGeometry, { signal });
    measureGeometry();
    return () => {
      reset.current = null;
      end();
      controller.abort();
      cancelAnimationFrame(moveFrame);
      observer.disconnect();
      element.style.removeProperty('--dwe-preview-zoom');
      element.style.removeProperty('--dwe-image-x');
      element.style.removeProperty('--dwe-image-y');
    };
  }, [viewport]);
  return { modified, reset: () => reset.current?.() };
}
