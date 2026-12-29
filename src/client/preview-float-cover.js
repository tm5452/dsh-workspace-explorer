import { cloneTabIcon } from '../ui/drag-icon.js';
import { mountIcon } from '../ui/interface-icon.js';

// Keep the actual DockKit body mounted. Its scrollport and any child frames
// retain their viewport until the last frame of the whole snap sequence.
export function createSnapCover(element, header) {
  let body, cover, reveal, delay, removal;

  function cancelReveal() {
    cancelAnimationFrame(reveal);
    clearTimeout(delay);
    clearTimeout(removal);
  }

  function release() {
    if (!body) return;
    body.removeAttribute('data-dwe-snap-frozen');
    body.style.removeProperty('--dwe-frozen-width');
    body.style.removeProperty('--dwe-frozen-height');
    body = undefined;
  }

  function dispose() {
    cancelReveal();
    release();
    cover?.remove();
    cover = undefined;
  }

  function freeze() {
    if (body) return;
    const row = header.parentElement === element ? header : header.parentElement;
    const reader = row?.nextElementSibling;
    if (!reader || reader.parentElement !== element || reader.matches('[data-dockkit-float-resize], [data-dwe-float-resize]')) return;
    const style = getComputedStyle(reader);
    const width = style.width, height = style.height;
    if (!(parseFloat(width) > 0 && parseFloat(height) > 0)) return;
    const top = reader.offsetTop;
    cancelReveal();
    body = reader;
    body.style.setProperty('--dwe-frozen-width', width);
    body.style.setProperty('--dwe-frozen-height', height);
    body.setAttribute('data-dwe-snap-frozen', '');
    if (!cover) {
      cover = document.createElement('div');
      cover.className = 'dwe-preview-loading-cover dwe-snap-cover';
      cover.setAttribute('aria-hidden', 'true');
      const source = header.querySelector('[data-dwe-preview-window-title] > svg, [data-dockkit-float-title] svg');
      const icon = source ? cloneTabIcon(source) : document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      if (!source) {
        icon.setAttribute('fill', 'none');
        mountIcon(icon, 'file-default');
      }
      icon.setAttribute('width', '40');
      icon.setAttribute('height', '40');
      cover.append(icon);
      element.append(cover);
    }
    cover.style.top = top + 'px';
    cover.removeAttribute('data-ready');
  }

  function settle() {
    if (!body) return;
    release();
    // Allow the final layout and its ResizeObserver consumers to commit
    // before starting the hold. A new snap reuses the opaque cover.
    reveal = requestAnimationFrame(() => {
      reveal = requestAnimationFrame(() => {
        delay = setTimeout(() => {
          cover.setAttribute('data-ready', '');
          removal = setTimeout(dispose, 200);
        }, 300);
      });
    });
  }

  return { freeze, settle, dispose };
}
