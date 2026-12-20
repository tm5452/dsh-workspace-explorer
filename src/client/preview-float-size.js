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
