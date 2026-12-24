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
  return { row, height, scrollTop: list.scrollTop, half: bounds.height / 2, center: bounds.top + bounds.height / 2 - top - inset };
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

// Keep a fixed fraction across interrupted transitions instead of accumulating
// pixel rounding. Manual scrolling establishes a new anchor, or opts out.
export function watchPreviewRow(list, row, initial) {
  let previous = initial ?? readPreviewRow(list, row);
  let scrollTop = previous?.scrollTop ?? list.scrollTop;
  const observer = new ResizeObserver(() => {
    const now = readPreviewRow(list, row);
    if (!now) return;
    if (!previous || previous.height === now.height) {
      previous = now;
    } else {
      const delta = list.scrollTop - scrollTop;
      const clamped = delta < 0 && now.height > previous.height &&
        list.scrollTop >= list.scrollHeight - list.clientHeight - 1;
      if (Math.abs(delta) > 1 && !clamped) previous.center = now.center;
      if (previous.center >= 0 && previous.center <= previous.height) {
        alignRow(list, now, previous);
        previous = { height: now.height, center: previous.center / previous.height * now.height };
      } else previous = now;
    }
    scrollTop = list.scrollTop;
  });
  observer.observe(list);
  return () => observer.disconnect();
}
