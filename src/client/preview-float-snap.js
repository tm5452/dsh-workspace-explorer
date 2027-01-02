import { createSnapCover } from './preview-float-cover.js';
import { previewFloatViewport, previewFloatCenter, placePreviewFloat } from './preview-float-size.js';

const axes = ['x', 'y', 'width', 'height'];
const snapped = 'data-dwe-snapped';
const moving = 'data-dwe-snap-moving';
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function snapRegion(bounds, seam, x, y) {
  const { x: left, y: top, width, height } = bounds;
  if (x < left || x > left + width || y < top || y > top + height) return;
  if (!seam) return 'all';
  const reach = Math.min(18, (seam.left - left) / 4, (left + width - seam.right) / 4);
  if (x < seam.left - reach) return 'left';
  if (x > seam.right + reach) return 'right';
  return 'all';
}

// Ignore the starting region only until this drag first crosses a boundary.
// The free area counts as a crossing. Never suppress a later return.
export function dragSnapTarget(drag, region) {
  if (drag.ignoredRegion && region === drag.ignoredRegion) return;
  drag.ignoredRegion = undefined;
  return region;
}

export function snapBounds(bounds, seam, side) {
  if (!seam || side === 'all') return bounds;
  return side === 'left' ? { ...bounds, width: seam.left - bounds.x }
    : { ...bounds, x: seam.right, width: bounds.x + bounds.width - seam.right };
}

export function interpolateBounds(from, to, progress) {
  const t = 1 - (1 - clamp(progress, 0, 1)) ** 3;
  const result = {};
  for (const key of axes) result[key] = from[key] + (to[key] - from[key]) * t;
  return result;
}

function fullscreen(panel) {
  // The compact drawer borrows the native fullscreen mode for its overlay.
  return panel.dataset.sidebarRightPanel === 'fullscreen' && !panel.hasAttribute('data-dwe-overlay');
}

function readArea(session) {
  const panel = document.querySelector('[data-sidebar-right-panel][data-sidebar-right-open][data-sidebar-right-session="' + CSS.escape(session) + '"]');
  if (!panel || fullscreen(panel)) return;
  const box = panel.getBoundingClientRect();
  const bounds = { x: box.left, y: box.top, width: box.width, height: box.height };
  if (bounds.width <= 0 || bounds.height <= 0) return;
  const divider = panel.querySelector(':scope > .dwe-column-gap');
  const rect = divider?.getBoundingClientRect();
  const seam = rect?.height && rect.left > bounds.x && rect.right < box.right ? rect : undefined;
  return { bounds, seam, panel, divider };
}

// A conversation file or a missing origin defaults to the entire drawer.
export function initialSnapBounds(session, expanded, point, side = 'all') {
  const area = expanded && !point && readArea(session);
  if (area) return snapBounds(area.bounds, area.seam, side);
}

// The host owns the float and reader. Override only the shell rectangle while
// following the pointer or the sidebar. Publish a single layout on release.
export function installFloatSnap(entry, element, { commit, defaultSize, refresh, persist, motion, begin, onSnap }) {
  const header = element.querySelector('[data-dockkit-float-grip]');
  if (!header) return;
  const cover = createSnapCover(element, header);
  const session = entry.sessionId;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  let drag, frame, tween, goal, painted, side = entry.window?.snapSide;
  let observed, observedDivider;
  // A restored layout can retain the exact dock rectangle even after the
  // transient entry (including its previous free size) has been discarded.
  if (!side && !entry.window?.maximized && !element.inert) {
    const area = readArea(session);
    if (area) {
      const box = element.getBoundingClientRect();
      const match = (area.seam ? ['left', 'right', 'all'] : ['all']).find(key => {
        const candidate = snapBounds(area.bounds, area.seam, key);
        return axes.every(axis => Math.abs(candidate[axis] - box[axis]) < 1);
      });
      if (match) side = match;
    }
  }
  const resize = new ResizeObserver(syncArea);
  const layout = new MutationObserver(syncArea);
  function watch(area) {
    if (area?.panel === observed && area?.divider === observedDivider) return;
    resize.disconnect();
    layout.disconnect();
    observed = area?.panel;
    observedDivider = area?.divider;
    if (!observed) return;
    resize.observe(observed);
    if (observedDivider) resize.observe(observedDivider);
    layout.observe(observed, { attributeFilter: ['style', 'data-dwe-paired', 'data-dwe-preview-split',
      'data-sidebar-right-panel', 'data-sidebar-right-open', 'data-dwe-overlay'] });
  }
  function syncArea() {
    if (drag || !side) return;
    const area = readArea(session);
    if (!area) {
      if (!observed) watch({ panel: element.closest('[data-sidebar-right-panel]') });
      return;
    }
    watch(area);
    const rect = snapBounds(area.bounds, area.seam, side);
    if (goal && axes.every(key => rect[key] === goal[key])) return;
    goal = rect;
    if (!tween) paint(rect);
  }
  function paint(rect) {
    for (const key of axes) {
      if (painted?.[key] !== rect[key]) element.style.setProperty('--dwe-snap-' + key, rect[key] + 'px');
    }
    painted = rect;
  }
  function clear() {
    cover.settle();
    cancelAnimationFrame(frame);
    frame = tween = goal = painted = undefined;
    element.removeAttribute(moving);
    for (const key of axes) element.style.removeProperty('--dwe-snap-' + key);
  }
  function tick(now) {
    frame = undefined;
    if (tween && now - tween.time >= 210) tween = undefined;
    const rect = tween ? interpolateBounds(tween.start, goal, (now - tween.time) / 210) : goal;
    // While undocking, follow the pointer immediately and animate only the left edge.
    if (tween?.keepRight) rect.x = goal.x + goal.width - rect.width;
    paint(rect);
    if (tween) frame = requestAnimationFrame(tick);
    else if (!drag && !side) clear();
    else {
      if (!drag) element.removeAttribute(moving);
      cover.settle();
    }
  }
  function mark(next) {
    if (side === next) return;
    side = next;
    element.toggleAttribute(snapped, Boolean(side));
    refresh();
  }
  function remember(next) {
    if (entry.window?.snapSide === next) return;
    entry.window = { ...entry.window, snapSide: next };
    persist(entry);
  }
  function aim(rect, next, animate) {
    if (animate) {
      const keepRight = Boolean(drag) && !next && Boolean(side) && painted.width !== rect.width;
      tween = motion() ? { start: painted, time: performance.now(), keepRight } : undefined;
      if (tween && next !== side) cover.freeze();
    }
    goal = rect;
    mark(next);
    frame ??= requestAnimationFrame(tick);
  }
  function update(e, release) {
    const x = e.clientX, y = e.clientY;
    if (!drag.started) {
      if (Math.hypot(x - drag.x, y - drag.y) < 3) return;
      drag.started = true;
      begin(entry);
      watch();
      cancelAnimationFrame(frame);
      frame = undefined;
      paint(element.getBoundingClientRect());
      element.setAttribute(moving, '');
    }
    const area = drag.area?.panel.hasAttribute('data-sidebar-right-open') && !fullscreen(drag.area.panel) ? drag.area : undefined;
    const region = area && snapRegion(area.bounds, area.seam, x, y);
    const next = dragSnapTarget(drag, region);
    if (next) {
      aim(snapBounds(area.bounds, area.seam, next), next, next !== side);
      return;
    }
    const { width, height } = drag.size;
    const free = { x: x - drag.grabX, y: y - drag.grabY, width, height };
    const legal = placePreviewFloat(free, drag.viewport);
    const outside = legal.x !== free.x || legal.y !== free.y;
    if (!release && outside && motion()) {
      for (const k of ['x', 'y']) legal[k] += 42 * Math.tanh((free[k] - legal[k]) / 160);
    }
    aim(legal, undefined, Boolean(side || (release && outside && !tween)));
  }
  function finish(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    const saved = drag;
    if (event?.type === 'pointerup') update(event, true);
    drag = undefined;
    if (header.hasPointerCapture(saved.id)) header.releasePointerCapture(saved.id);
    if (!saved.started) return;
    if (event?.type !== 'pointerup') {
      mark(saved.side);
      clear();
      if (side) {
        goal = saved.goal;
        paint(goal);
        syncArea();
      }
      return;
    }
    entry.snapReturnSize = side ? saved.size : undefined;
    remember(side);
    commit(entry, goal);
    if (side) {
      syncArea();
      onSnap?.(entry);
    }
    refresh();
  }
  function start(e) {
    if (e.button !== 0 || !e.isPrimary || drag || element.inert || entry.window?.maximized ||
        e.target.closest('button, .dwe-preview-float-controls, [data-dockkit-float-resize]')) return;
    const area = readArea(session);
    if (!area && !side && !tween) return;
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const viewport = previewFloatViewport();
    const size = side ? entry.snapReturnSize ?? defaultSize(entry, viewport) :
      tween && goal ? goal : box;
    const width = Math.min(size.width, viewport.width);
    const height = Math.min(size.height, viewport.height - 2 * viewport.top);
    e.stopPropagation();
    header.setPointerCapture(e.pointerId);
    // A float spanning both columns can be picked up in either column or on the seam.
    const ignoredRegion = side && area && snapRegion(area.bounds, area.seam, e.clientX, e.clientY);
    // Measure the visible shell, including an interrupted undock. Free drags retain their grip.
    const grabX = side || tween?.keepRight ? width - (box.right - e.clientX) : e.clientX - box.left;
    drag = { id: e.pointerId, area, side, ignoredRegion, goal, viewport, size: { width, height },
      x: e.clientX, y: e.clientY, grabX, grabY: e.clientY - box.top };
  }
  function releaseForResize(e) {
    if (!side || drag || !e.target.closest('[data-dockkit-float-resize], [data-dwe-float-resize]')) return;
    commit(entry, goal);
    mark(undefined);
    remember(undefined);
    entry.snapReturnSize = undefined;
    clear();
    watch();
  }
  header.addEventListener('pointerdown', start, options);
  header.addEventListener('pointermove', e => { if (drag?.id === e.pointerId) update(e, false); }, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(type, finish, options);
  element.addEventListener('pointerdown', releaseForResize, { ...options, capture: true });
  window.addEventListener('blur', finish, options);
  window.addEventListener('resize', () => { finish(); syncArea(); }, options);
  window.addEventListener('keydown', e => {
    if (drag && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish();
    }
  }, { ...options, capture: true });
  if (side) {
    const box = element.getBoundingClientRect();
    goal = box;
    paint(box);
    element.setAttribute(snapped, '');
    remember(side);
    syncArea();
    refresh();
  }
  function center() {
    if (drag) finish();
    if (!side) return;
    watch();
    const viewport = previewFloatViewport();
    const rect = placePreviewFloat(defaultSize(entry, viewport), viewport, previewFloatCenter(viewport));
    // Retain the visible rectangle until DockKit has committed the free layout.
    element.setAttribute(moving, '');
    entry.snapReturnSize = undefined;
    aim(rect, undefined, true);
    remember(undefined);
    commit(entry, rect);
  }
  function place(bounds, target = 'all') {
    if (drag) finish();
    watch();
    cover.dispose();
    clear();
    mark(bounds ? target : undefined);
    if (bounds) {
      goal = bounds;
      paint(bounds);
      syncArea();
    }
  }
  function dispose() {
    lifetime.abort();
    if (drag && header.hasPointerCapture(drag.id)) header.releasePointerCapture(drag.id);
    watch();
    cover.dispose();
    clear();
    element.removeAttribute(snapped);
  }
  return { place, center, dispose };
}
