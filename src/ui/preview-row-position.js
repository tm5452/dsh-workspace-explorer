// The sticky column headings are not part of the available file area.
// Grid tiles and search hits have no headings and can have different heights.
export function readPreviewRow(list, row) {
  if (!list?.clientHeight || !row) return;
  const top = list.getBoundingClientRect().top + list.clientTop;
  const header = list.querySelector('.dwe-head')?.getBoundingClientRect();
  const inset = Math.max(0, (header?.bottom ?? top) - top);
  const height = list.clientHeight - inset;
  const bounds = row.getBoundingClientRect();
  if (height <= 0 || !bounds.height) return;
  return { row, height, half: bounds.height / 2, center: bounds.top + bounds.height / 2 - top - inset };
}

export function positionPreviewRow(list, row, before) {
  const now = readPreviewRow(list, row);
  if (!now) return;
  alignRow(list, now, before);
}

function alignRow(list, now, before) {
  // Preserve the center fraction on opening. On subsequent file changes
  // only scroll if part of the new row would be clipped.
  const desired = before ? before.center / before.height * now.height : now.center;
  const margin = Math.min(now.half, now.height / 2);
  const center = Math.max(margin, Math.min(desired, now.height - margin));
  const delta = now.center - center;
  if (Math.abs(delta) >= 0.5) list.scrollTop += delta;
}

// Do not follow ordinary scrolling. If the divider shrinks the viewport,
// only follow a row that was still visible at the previous height.
export function watchPreviewRow(list, row) {
  let previous = readPreviewRow(list, row)?.height;
  const observer = new ResizeObserver(() => {
    const now = readPreviewRow(list, row);
    if (!now) return;
    if (now.height < previous && now.center >= 0 && now.center <= previous) {
      alignRow(list, now, { center: now.center, height: previous });
    }
    previous = now.height;
  });
  observer.observe(list);
  return () => observer.disconnect();
}

// The first click may put another file (or an iframe) under the mouse.
// Keep just the original double-click point until the mouse leaves it.
// Rely on the browser's click count instead of delaying the preview.
export function retainPreviewClick(point, activate) {
  const spot = document.createElement('span');
  spot.setAttribute('aria-hidden', 'true');
  Object.assign(spot.style, {
    position: 'fixed', left: point.x - 4 + 'px', top: point.y - 4 + 'px',
    width: '9px', height: '9px', zIndex: '99998',
  });
  document.body.append(spot);
  const controller = new AbortController();
  const options = { signal: controller.signal, capture: true };
  const timer = setTimeout(clear, 600);
  function clear() {
    clearTimeout(timer);
    controller.abort();
    spot.remove();
  }
  spot.addEventListener('pointerleave', clear, options);
  for (const type of ['wheel', 'keydown', 'blur', 'resize']) window.addEventListener(type, clear, options);
  spot.addEventListener('mousedown', event => event.preventDefault(), options);
  spot.addEventListener('click', event => {
    clear();
    if (event.detail === 2 && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) activate();
  }, options);
  return clear;
}
