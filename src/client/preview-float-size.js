const defaultAspect = 380 / 300;
const mediaHeaderHeight = 44;

export const previewFloatBlurPercent = 40;

export function previewFloatViewport() {
  const root = document.documentElement;
  const windows = root.hasAttribute('data-windows-titlebar');
  const titlebar = windows && !root.hasAttribute('data-fullscreen')
    ? (Number.parseFloat(getComputedStyle(root).getPropertyValue('--dsh-windows-titlebar-height')) || 36) : 0;
  return { width: root.clientWidth, height: root.clientHeight, top: windows ? titlebar + 20 : 0 };
}

export function previewFloatSize({ width, height, top }, percent, mediaAspect, audio = false) {
  const availableWidth = Math.max(1, width);
  const availableHeight = Math.max(1, height - 2 * top);
  if (audio) return { width: Math.min(380, availableWidth), height: Math.min(140, availableHeight) };
  const area = Math.max(1, Math.min(availableWidth * availableHeight, width * height * percent / 100));
  if (Number.isFinite(mediaAspect) && mediaAspect > 0 && availableHeight > mediaHeaderHeight) {
    // The area includes the DockKit header, but only the body follows the media aspect ratio.
    const bodyArea = area / mediaAspect;
    const bodyHeight = 2 * bodyArea / (Math.sqrt(mediaHeaderHeight ** 2 + 4 * bodyArea) + mediaHeaderHeight);
    const fittedHeight = Math.min(availableHeight - mediaHeaderHeight, availableWidth / mediaAspect, bodyHeight);
    return { width: Math.max(1, mediaAspect * fittedHeight), height: fittedHeight + mediaHeaderHeight };
  }

  // Keep the usual shape until an edge is reached, then grow along the remaining axis.
  const fittedHeight = Math.min(availableHeight, Math.max(Math.sqrt(area / defaultAspect), area / availableWidth));
  return { width: area / fittedHeight, height: fittedHeight };
}

export function previewFloatCenter({ width, height }, rightbarWidth = 0) {
  // A fullscreen sidebar leaves no separate area to center within.
  const availableWidth = rightbarWidth > 0 && rightbarWidth < width ? width - rightbarWidth : width;
  return { x: availableWidth / 2, y: height / 2 };
}

export function placePreviewFloat(rect, viewport, point) {
  const width = rect.width;
  const fittedHeight = Math.min(rect.height, Math.max(1, viewport.height - 2 * viewport.top));
  const x = Math.max(0, Math.min(point ? point.x - width / 2 : rect.x, viewport.width - width));
  const y = point ? point.y - fittedHeight / 2 : rect.y;
  const bottom = viewport.height - viewport.top;
  return { x, y: Math.max(viewport.top, Math.min(y, bottom - fittedHeight)), width, height: fittedHeight };
}

export function translatePreviewFloat(rect, viewport, previous, current) {
  if (previous.x === current.x && previous.y === current.y) return rect;
  return placePreviewFloat(rect, viewport, {
    x: rect.x + rect.width / 2 + current.x - previous.x,
    y: rect.y + rect.height / 2 + current.y - previous.y,
  });
}

// DockKit treats its own bottom edge as the viewport limit. Include the
// bottom clearance in its geometry, but keep the actual DOM box smaller.
// Native drag, spring, interruption and hit testing stay with DockKit.
export function dockKitFloatRect(rect, { top }) {
  return { ...rect, height: rect.height + top };
}

export function visibleFloatRect(rect, { top }) {
  return { ...rect, height: Math.max(1, rect.height - top) };
}

// Work in visible pixels. DockKit's extra bottom clearance is added once,
// when the final rectangle is committed. Keep the opposite edge stationary.
export function resizePreviewFloat(start, viewport, edge, dx, dy) {
  const { x, y, width, height } = start;
  const left = edge === 'left' || edge === 'bottom-left';
  const bottom = edge === 'bottom' || edge === 'bottom-left';
  const right = x + width;
  const nextWidth = edge === 'bottom' ? width : Math.min(left ? right : viewport.width - x,
    Math.max(Math.min(220, width), width + (left ? -dx : dx)));
  const nextHeight = !bottom ? height : Math.min(viewport.height - viewport.top - y,
    Math.max(Math.min(140, height), height + dy));
  return { x: left ? right - nextWidth : x, y, width: nextWidth, height: nextHeight };
}

export function installFloatEdges(element, commit) {
  let drag;
  const handles = [];
  function start(event) {
    if (event.button !== 0 || !event.isPrimary || drag || element.inert ||
        element.hasAttribute('data-dwe-float-maximized')) return;
    const handle = event.currentTarget;
    const edge = handle.dataset.dweFloatResize;
    const { pointerId, clientX, clientY } = event;
    const { x, y, width, height } = element.getBoundingClientRect();
    if (!width || !height) return;
    event.preventDefault();
    event.stopPropagation();
    handle.setPointerCapture(pointerId);
    const viewport = previewFloatViewport();
    const origin = { x, y, width, height };
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let frame, next = origin, painted;
    function paint() {
      frame = 0;
      if (painted?.x !== next.x) element.style.setProperty('--dwe-edge-left', next.x + 'px');
      if (painted?.width !== next.width) element.style.setProperty('--dwe-edge-width', next.width + 'px');
      if (painted?.height !== next.height) element.style.setProperty('--dwe-edge-height', next.height + 'px');
      if (!painted) element.setAttribute('data-dwe-edge-sizing', '');
      painted = next;
    }
    function update(e) {
      next = resizePreviewFloat(origin, viewport, edge, e.clientX - clientX, e.clientY - clientY);
    }
    function finish(e) {
      if (e?.pointerId != null && e.pointerId !== pointerId) return;
      controller.abort();
      if (frame) cancelAnimationFrame(frame);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
      drag = undefined;
      element.removeAttribute('data-dwe-edge-sizing');
      for (const key of ['left', 'width', 'height']) element.style.removeProperty('--dwe-edge-' + key);
      if (e?.type === 'pointerup' && !element.inert && !element.hasAttribute('data-dwe-float-maximized')) {
        update(e);
        if (next.width !== width || next.height !== height) commit(dockKitFloatRect(next, viewport));
      }
    }
    drag = finish;
    handle.addEventListener('pointermove', e => {
      if (e.pointerId !== pointerId) return;
      update(e);
      if (!frame) frame = requestAnimationFrame(paint);
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finish, options);
    window.addEventListener('blur', finish, options);
    window.addEventListener('resize', finish, options);
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    }, { ...options, capture: true });
  }
  for (const edge of ['left', 'right', 'bottom', 'bottom-left']) {
    const handle = document.createElement('div');
    handle.dataset.dweFloatResize = edge;
    handle.setAttribute('aria-hidden', 'true');
    handle.addEventListener('pointerdown', start);
    element.appendChild(handle);
    handles.push(handle);
  }
  return () => {
    drag?.();
    for (const handle of handles) handle.remove();
  };
}

// DockKit switches from CSS variables to inline dimensions while moving
// or resizing. Mirror only height changes. Never overwrite its coordinates.
export function watchFloatHeight(element, viewport, ensureMinimum) {
  const { style } = element;
  let last;
  let minimum = 0;
  function start(event) {
    // Preserve the native 140px minimum for the visible box, including
    // the resize grip. Do not enlarge media that started smaller.
    minimum = event.target.closest?.('[data-dockkit-float-resize]')
      ? Math.min(140, element.offsetHeight) + viewport().top : 0;
  }
  function sync() {
    if (last === style.height) return;
    last = style.height;
    if (last) {
      const height = Math.max(minimum, Number.parseFloat(last));
      style.setProperty('--dwe-live-float-height', height + 'px');
    } else {
      style.removeProperty('--dwe-live-float-height');
      const floor = minimum;
      minimum = 0;
      if (floor && Number.parseFloat(style.getPropertyValue('--dsh-dockkit-float-height')) < floor) {
        ensureMinimum(floor);
      }
    }
  }
  element.addEventListener('pointerdown', start, true);
  const observer = new MutationObserver(sync);
  observer.observe(element, { attributes: true, attributeFilter: ['style'] });
  sync();
  return () => {
    element.removeEventListener('pointerdown', start, true);
    observer.disconnect();
    style.removeProperty('--dwe-live-float-height');
  };
}
