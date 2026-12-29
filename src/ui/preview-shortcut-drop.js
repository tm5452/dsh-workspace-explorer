export function shortcutDropTarget({ x, y, width, height, shelf, fullscreen }) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const left = Math.max(0, shelf.left - (fullscreen ? 0 : 10));
  const right = Math.min(width - 6, shelf.right + 10);
  const inColumn = x >= shelf.left && x < shelf.right;
  if (inColumn || (x >= left && x < right)) {
    if (y >= shelf.top - 10 && y <= shelf.bottom + 10) return { mode: 'reorder' };
    return;
  }
  return { mode: 'window', x, y };
}
