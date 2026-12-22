import { pathKey } from './navigation.js';
import { selectionModifier } from './platform.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// List and grid items are ordered vertically. Locate only rows intersecting the
// rectangle, even when thousands of entries are loaded in one directory.
export function hitRange(length, bounds, top, bottom) {
  function lowerBound(before) {
    let lo = 0, hi = length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (before(bounds(mid))) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  return [lowerBound(rect => rect.bottom <= top), lowerBound(rect => rect.top < bottom)];
}

export function beginMarquee(event, rows, initial, commit, dispose) {
  if (event.button !== 0 || event.isPrimary === false || event.pointerType === 'touch' || event.altKey ||
      event.target.closest('.dwe-row, .dwe-head, .dwe-new-folder, .dwe-message, button, input, a, [contenteditable]')) return;
  const list = event.currentTarget;
  const entries = list.querySelector('.dwe-entries');
  const items = entries?.hasAttribute?.('data-dwe-batched')
    ? entries.querySelectorAll('.dwe-batch > ul > li') : entries?.children;
  if (!items?.length || items.length !== rows.length) return;
  const box = list.getBoundingClientRect();
  const { clientWidth, clientHeight } = list;
  const left = box.left + list.clientLeft, right = left + clientWidth;
  const top = box.top + list.clientTop, bottom = top + clientHeight;
  const start = top + (list.querySelector('.dwe-head')?.offsetHeight ?? 0);
  const { pointerId, clientX, clientY } = event;
  if (clientX < left || clientX >= right || clientY < start || clientY >= bottom) return;
  const additive = selectionModifier(event), extend = event.shiftKey;
  const origin = { x: clientX, y: clientY + list.scrollTop };
  const ctrl = new AbortController();
  const options = { capture: true, signal: ctrl.signal };
  const bounds = new Map(), changed = new Map();
  let x = clientX, y = clientY, frame, overlay, result, parent, previous;
  let done = false, columns, lastFrame;
  const keyCache = new Map();
  function keyAt(i) {
    if (!keyCache.has(i)) keyCache.set(i, pathKey(rows[i].path));
    return keyCache.get(i);
  }

  function measure(i) {
    if (!bounds.has(i)) {
      const rect = items[i].getBoundingClientRect();
      bounds.set(i, { top: rect.top + list.scrollTop, bottom: rect.bottom + list.scrollTop,
        left: rect.left, right: rect.right });
    }
    return bounds.get(i);
  }

  function mark(i, hit) {
    if (rows[i].type === 'other') return;
    const key = keyAt(i);
    const was = initial.keys.has(key);
    const selected = additive ? hit !== was : hit || (extend && was);
    if (result.has(key) === selected) return;
    if (selected) result.add(key);
    else result.delete(key);
    const button = items[i].firstElementChild;
    if (selected === was) {
      button.removeAttribute('data-dwe-box-hit');
      changed.delete(i);
    } else {
      button.setAttribute('data-dwe-box-hit', String(selected));
      changed.set(i, button);
    }
  }

  function draw(time) {
    if (!list.isConnected || list.clientWidth !== clientWidth || list.clientHeight !== clientHeight ||
        items.length !== rows.length) return cancel();
    // Pixels per millisecond, so a high-refresh display does not race through files.
    const distance = y < start + 18 ? y - start - 18 : y > bottom - 18 ? y - bottom + 18 : 0;
    const elapsed = lastFrame == null ? 16 : clamp(time - lastFrame, 0, 32);
    lastFrame = time;
    const old = list.scrollTop;
    if (time != null && distance) {
      const delta = Math.min(.85, Math.abs(distance) * .022) * elapsed;
      list.scrollTop += Math.sign(distance) * Math.max(1, delta);
    }
    const dy = list.scrollTop;
    const a = Math.min(origin.x, clamp(x, left, right)), b = Math.max(origin.x, clamp(x, left, right));
    const end = clamp(y, start, bottom) + dy;
    const u = Math.min(origin.y, end), v = Math.max(origin.y, end);
    const [first, last] = hitRange(rows.length, measure, u, v);
    if (!columns) {
      columns = [measure(0)];
      if (items[0].parentElement.classList.contains('dwe-grid')) {
        for (let i = 1; i < rows.length && measure(i).top === columns[0].top; i++) columns.push(measure(i));
      }
    }
    // Grid columns repeat. Mouse movement inside one column changes no other rows.
    const across = columns.map(rect => a < rect.right && b > rect.left);
    // No React updates on pointermove. Repaint just the changed file buttons.
    if (previous) {
      for (let i = previous.first; i < Math.min(previous.last, first); i++) mark(i, false);
      for (let i = Math.max(previous.first, last); i < previous.last; i++) mark(i, false);
    }
    const sameColumns = previous && across.every((hit, col) => previous.across[col] === hit);
    for (let i = first; i < last; i++) {
      if (sameColumns && i >= previous.first && i < previous.last) { i = previous.last - 1; continue; }
      mark(i, across[i % across.length]);
    }
    previous = { first, last, across };
    const upper = clamp(u - dy, start, bottom), lower = clamp(v - dy, start, bottom);
    Object.assign(overlay.style, { left: a - parent.left + 'px', top: upper - parent.top + 'px',
      width: Math.max(1, b - a) + 'px', height: Math.max(1, lower - upper) + 'px' });
    if (dy !== old) schedule();
  }

  function schedule() {
    if (frame == null && overlay && !done) frame = requestAnimationFrame(time => {
      frame = undefined;
      draw(time);
    });
  }

  function move(e) {
    if (e.pointerId !== pointerId) return;
    x = e.clientX;
    y = e.clientY;
    if (!overlay) {
      if (Math.hypot(x - clientX, y - clientY) < 4) return;
      parent = list.parentElement.getBoundingClientRect();
      overlay = document.createElement('div');
      overlay.className = 'dwe-marquee';
      overlay.setAttribute('aria-hidden', 'true');
      list.parentElement.append(overlay);
      list.setAttribute('data-dwe-selecting', '');
      list.focus({ preventScroll: true });
      if (done) return;
      result = new Set(initial.keys);
      if (!additive && !extend && result.size) {
        rows.forEach((row, i) => { if (result.has(pathKey(row.path))) mark(i, false); });
      }
    }
    e.preventDefault();
    schedule();
  }

  function stop() {
    done = true;
    ctrl.abort();
    cancelAnimationFrame(frame);
    if (list.hasPointerCapture?.(pointerId)) list.releasePointerCapture(pointerId);
    if (!overlay) return;
    overlay.remove();
    list.removeAttribute('data-dwe-selecting');
    for (const button of changed.values()) button.removeAttribute('data-dwe-box-hit');
  }

  function finish(e) {
    if (e.pointerId !== pointerId || done) return;
    if (overlay) {
      x = e.clientX;
      y = e.clientY;
      draw();
      if (done) return;
      const anchor = result.has(initial.anchor) ? initial.anchor : result.values().next().value ?? null;
      commit({ keys: result, anchor });
    }
    stop();
    dispose();
    setTimeout(unguard, 0);
  }

  function cancel() {
    if (done) return;
    stop();
    dispose();
  }

  // The click following pointerup must not clear the newly committed selection.
  // Keep the guard through Escape until release or the next pointer gesture.
  function guard(e) {
    if (overlay && (e.pointerId == null || e.pointerId === pointerId)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    unguard();
  }
  function unguard() {
    list.removeEventListener('click', guard, true);
    window.removeEventListener('pointerdown', unguard, true);
    window.removeEventListener('blur', unguard);
  }
  list.addEventListener('click', guard, true);
  window.addEventListener('pointerdown', unguard, true);
  window.addEventListener('blur', unguard);
  window.addEventListener('pointermove', move, options);
  window.addEventListener('pointerup', finish, options);
  window.addEventListener('pointercancel', e => { if (e.pointerId === pointerId) cancel(); }, options);
  window.addEventListener('blur', cancel, { signal: ctrl.signal });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cancel(); }
  }, options);
  list.addEventListener('lostpointercapture', e => { if (e.pointerId === pointerId) cancel(); }, options);
  list.addEventListener('scroll', schedule, options);
  event.preventDefault();
  try { list.setPointerCapture?.(pointerId); } catch { /* The window listeners also track an uncaptured mouse. */ }
  return { cancel };
}
