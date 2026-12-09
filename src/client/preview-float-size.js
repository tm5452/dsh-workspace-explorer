const defaultAspect = 380 / 300;
const mediaHeaderHeight = 44;

export const previewFloatBlurPercent = 40;

export function previewFloatSize({ width, height, top }, percent, mediaAspect) {
  const availableWidth = Math.max(1, width);
  const availableHeight = Math.max(1, height - top);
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
  const { width, height } = rect;
  const x = Math.max(0, Math.min(point ? point.x - width / 2 : rect.x, viewport.width - width));
  const y = Math.max(viewport.top, Math.min(point ? point.y - height / 2 : rect.y, viewport.height - height));
  return { x, y, width, height };
}

export function translatePreviewFloat(rect, viewport, previous, current) {
  if (previous.x === current.x && previous.y === current.y) return rect;
  return placePreviewFloat(rect, viewport, {
    x: rect.x + rect.width / 2 + current.x - previous.x,
    y: rect.y + rect.height / 2 + current.y - previous.y,
  });
}
