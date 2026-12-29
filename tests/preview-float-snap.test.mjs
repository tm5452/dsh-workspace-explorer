import test from 'node:test';
import assert from 'node:assert/strict';
import { explorerCss } from '../src/ui/styles.js';
import { createSnapCover } from '../src/client/preview-float-cover.js';
import { initialSnapBounds, dragSnapTarget, snapRegion, interpolateBounds } from '../src/client/preview-float-snap.js';

const bounds = { x: 500, y: 30, width: 900, height: 840 };
const seam = { left: 880, right: 894 };

test('native split panes, seam and bottom previews share one target', () => {
  for (const [x,y] of [[499,45],[790,29],[1401,42],[775,871]]) assert.equal(snapRegion(bounds,x,y),undefined);
  for (const x of [500,700,880,890,1200,1400]) for (const y of [30,555,869]) assert.equal(snapRegion(bounds,x,y),'all');
});

test('reversing a size transition starts at the last rendered bounds', () => {
  const free = { x: 50, y: 130, width: 390, height: 240 };
  const entering = interpolateBounds(free, bounds, .35);
  const leaving = interpolateBounds(entering, free, .18);
  for (const key of ['width', 'height']) {
    assert.ok(free[key] < leaving[key] && leaving[key] < entering[key] && entering[key] < bounds[key]);
  }
  assert.deepEqual(interpolateBounds(leaving, bounds, 0), leaving);
  assert.deepEqual(interpolateBounds(leaving, bounds, 2), bounds);
});

test('interrupted snaps share one freeze and cancel stale reveals and removals', t => {
  const frames = new Set(), timers = new Map();
  const tick = () => {
    for (const fn of [...frames]) { frames.delete(fn); fn(); }
  };
  const queue = set => fn => { set.add(fn); return fn; };
  let reads = 0;
  function node() {
    const attrs = new Map();
    return { attrs, style: { setProperty() {}, removeProperty() {} },
      setAttribute: (name, value) => attrs.set(name, value), removeAttribute: name => attrs.delete(name),
      matches: () => false, querySelectorAll: () => [], append(child) { this.child = child; },
      remove() { this.removed = true; } };
  }
  const mocks = {
    document: { createElement: node },
    requestAnimationFrame: queue(frames), cancelAnimationFrame: id => frames.delete(id),
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; }, clearTimeout: id => timers.delete(id),
    getComputedStyle() { reads++; return { width: '320.5px', height: '260px' }; },
  };
  const original = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, mocks);
  t.after(() => {
    for (const key of Object.keys(mocks)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else delete globalThis[key];
    }
  });
  const shell = node();
  const reader = { ...node(), offsetTop: 44, parentElement: shell };
  const header = { parentElement: { nextElementSibling: reader }, querySelector: () => ({ cloneNode: node }) };
  const cover = createSnapCover(shell, header);
  cover.freeze();
  const first = shell.child;
  assert.equal(first.style.top, '44px');
  assert.equal(first.child.attrs.get('width'), '40');
  for (let i = 0; i < 6; i++) cover.freeze();
  assert.equal(reads, 1);
  assert.ok(reader.attrs.has('data-dwe-snap-frozen'));
  cover.settle();
  assert.ok(!reader.attrs.has('data-dwe-snap-frozen'));
  tick();
  cover.freeze();
  tick();
  assert.equal(shell.child, first);
  assert.ok(!first.attrs.has('data-ready'));
  cover.settle();
  tick();
  tick();
  assert.deepEqual([...timers.values()], [300]);
  assert.ok(!first.attrs.has('data-ready'));
  const pending = [...timers.keys()][0];
  cover.freeze();
  assert.equal(timers.size, 0);
  assert.equal(shell.child, first);
  cover.settle();
  tick();
  tick();
  assert.deepEqual([...timers.values()], [300]);
  assert.ok(!timers.has(pending));
  const reveal = [...timers.keys()][0];
  timers.delete(reveal);
  reveal();
  assert.ok(first.attrs.has('data-ready'));
  assert.deepEqual([...timers.values()], [200]);
  cover.freeze();
  assert.equal(timers.size, 0);
  assert.ok(!first.attrs.has('data-ready'));
  cover.dispose();
  assert.ok(first.removed);
  assert.ok(!reader.attrs.has('data-dwe-snap-frozen'));
  assert.equal(frames.size, 0);
});

test('a fresh drag releases its starting region through mouseup, then re-arms on exit', () => {
  const drag = { ignoredRegion: 'all' };
  assert.equal(dragSnapTarget(drag, 'all'), undefined);
  assert.equal(dragSnapTarget(drag, 'all'), undefined);
  assert.equal(dragSnapTarget(drag, undefined), undefined);
  assert.equal(dragSnapTarget(drag, 'all'), 'all');
});

test('initial placement covers all visible columns but respects a closed sidebar and an explicit drop', t => {
  const panel = {
    dataset: { sidebarRightPanel: 'push' },
    getBoundingClientRect: () => ({ left: 500, right: 1400, top: 30, width: 900, height: 840 }),
    querySelector: () => null,
    hasAttribute: () => false,
  };
  const mock = {
    CSS: { escape: s => s },
    document: { querySelector: selector => selector.includes('[data-sidebar-right-session="active"]') ? panel : null },
    getComputedStyle: () => ({ paddingLeft: '54px' }),
  };
  const old = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, mock);
  t.after(() => {
    for (const key of Object.keys(mock)) {
      if (old[key]) Object.defineProperty(globalThis, key, old[key]);
      else delete globalThis[key];
    }
  });
  assert.deepEqual(initialSnapBounds('active', true), bounds);
  panel.querySelector = () => ({ getBoundingClientRect: () => ({ ...seam, height: 840 }) });
  assert.deepEqual(initialSnapBounds('active', true), bounds);
  assert.equal(initialSnapBounds('active', false), undefined);
  assert.equal(initialSnapBounds('other', true), undefined);
  assert.equal(initialSnapBounds('active', true, { x: 50, y: 50 }), undefined);
  panel.dataset.sidebarRightPanel = 'fullscreen';
  assert.deepEqual(initialSnapBounds('active', true), { ...bounds, x: 554, width: 846 });
});

test('snap animation preserves reader input and the square outline sits immediately outside the float', () => {
  const frozen = explorerCss.match(/\[data-dwe-snap-frozen\] \{([^}]+)\}/)[1];
  assert.doesNotMatch(frozen, /pointer-events|user-select/);
  assert.doesNotMatch(explorerCss, /\[data-dwe-snap-moving\] iframe/);
  const frame = explorerCss.match(/\[data-dwe-snapped\]:not\(\[data-dwe-float-maximized\]\) \{([^}]+)\}/)[1];
  assert.match(frame, /border-radius: 0/);
  assert.match(frame, /outline: 1px solid/);
  assert.match(frame, /outline-offset: 0 !important/);
});
