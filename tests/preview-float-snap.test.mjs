import test from 'node:test';
import assert from 'node:assert/strict';
import { previewSnapSide } from '../src/client/sidebar-split.js';
import { createSnapCover } from '../src/client/preview-float-cover.js';
import { initialSnapBounds, dragSnapTarget, snapRegion, snapBounds, interpolateBounds } from '../src/client/preview-float-snap.js';

const bounds = { x: 500, y: 30, width: 900, height: 840 };
const seam = { left: 880, right: 894 };

test('snap hit testing includes the preview and excludes the margins and rail', () => {
  for (const [x, y] of [[499, 45], [790, 29], [1401, 42], [775, 871]]) {
    assert.equal(snapRegion(bounds, seam, x, y), undefined);
  }
  assert.equal(snapRegion(bounds, null, 650, 868), 'all');
  assert.equal(snapRegion(bounds, seam, 861, 840), 'left');
  assert.equal(snapRegion(bounds, seam, 913, 840), 'right');
  for (const x of [862, 880, 887, 894, 912]) assert.equal(snapRegion(bounds, seam, x, 436), 'all');
});

test('unequal columns always snap at their actual edges and span the full height', () => {
  assert.deepEqual(snapBounds(bounds, seam, 'left'), { ...bounds, width: 380 });
  assert.deepEqual(snapBounds(bounds, seam, 'right'), { ...bounds, x: 894, width: 506 });
  assert.deepEqual(snapBounds(bounds, seam, 'all'), bounds);
  assert.deepEqual(snapBounds(bounds, null, 'right'), bounds);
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
  assert.equal(dragSnapTarget({}, 'right'), 'right');
});

test('a direct crossing accepts the other column or seam and allows returning immediately', () => {
  for (const [from, to] of [['left', 'right'], ['right', 'all'], ['all', 'left']]) {
    const drag = { ignoredRegion: from };
    assert.equal(dragSnapTarget(drag, to), to);
    assert.equal(dragSnapTarget(drag, from), from);
    assert.equal(dragSnapTarget(drag, from), from);
  }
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
  assert.deepEqual(initialSnapBounds('active', true, undefined, 'left'), { ...bounds, width: 380 });
  assert.deepEqual(initialSnapBounds('active', true, undefined, 'right'), { ...bounds, x: 894, width: 506 });
  assert.equal(initialSnapBounds('active', false), undefined);
  assert.equal(initialSnapBounds('other', true), undefined);
  assert.equal(initialSnapBounds('active', true, { x: 50, y: 50 }), undefined);
  panel.dataset.sidebarRightPanel = 'fullscreen';
  assert.equal(initialSnapBounds('active', true), undefined);
  panel.hasAttribute = name => name === 'data-dwe-overlay';
  assert.deepEqual(initialSnapBounds('active', true), bounds);
});

test('default snap follows the source tab across folder changes, moves and tab closure', () => {
  const pane = tabs => ({ kind: 'pane', host: 'dock', tabs });
  const layout = { rootId: 'root', nodes: { root: { kind: 'split', children: ['a', 'b'] },
    a: pane(['unrelated', 'source']), b: pane(['other']) }, tabs: {} };
  const view = { address: 'browser-1', path: '/first' };
  const bindings = new Map([['source', view], ['other', { address: 'browser-2', path: '/first' }]]);
  const side = () => previewSnapSide(layout, 'browser-1', bindings);
  assert.equal(side(), 'left');
  view.path = '/different';
  assert.equal(side(), 'left');
  layout.nodes.b.tabs.push(layout.nodes.a.tabs.pop());
  assert.equal(side(), 'right');
  layout.nodes.b.tabs.pop();
  assert.equal(side(), 'all');
  assert.equal(previewSnapSide(layout, undefined, bindings), 'all');
});
