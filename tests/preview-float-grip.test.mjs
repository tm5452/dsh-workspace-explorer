import test from 'node:test';
import assert from 'node:assert/strict';
import { installFloatSnap } from '../src/client/preview-float-snap.js';

function grip(t, { snapped = true, open = true, motion = true, width = 760, split = false } = {}) {
  const win = new EventTarget();
  const header = Object.assign(new EventTarget(), {
    closest: () => null, setPointerCapture() {}, hasPointerCapture: () => false,
  });
  const rect = (x, width) => ({ x, left: x, right: x + width, y: 50, top: 50, height: 700, width });
  const box = snapped ? rect(1100, 400) : rect(300, 500);
  const panel = {
    dataset: {}, hasAttribute: name => name === 'data-sidebar-right-open',
    getBoundingClientRect: () => split ? rect(700, 800) : rect(1100, 400),
    querySelector: () => split ? { getBoundingClientRect: () => rect(1090, 10), closest: () => null } : null,
  };
  const values = {};
  const element = Object.assign(new EventTarget(), {
    querySelector: () => header, getBoundingClientRect: () => box,
    setAttribute() {}, toggleAttribute() {}, removeAttribute() {},
    style: {
      setProperty(key, value) { values[key.slice(11)] = parseFloat(value); },
      removeProperty(key) { delete values[key.slice(11)]; },
    },
  });
  class Observer { observe() {} disconnect() {} }
  let frame, committed, claims = 0;
  const globals = {
    performance: { now: () => 0 }, window: win, CSS: { escape: s => s }, ResizeObserver: Observer, MutationObserver: Observer,
    document: { documentElement: { clientWidth: 1600, clientHeight: 900, hasAttribute: () => false },
      querySelector: () => open ? panel : null },
    requestAnimationFrame: fn => (frame = fn), cancelAnimationFrame: fn => { if (frame === fn) frame = null; },
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  const entry = { sessionId: 'demo', window: { snapSide: snapped ? split ? 'right' : 'all' : undefined } };
  const control = installFloatSnap(entry, element, {
    defaultSize: () => ({ width, height: 480 }), motion: () => motion,
    onSnap() { claims++; }, refresh() {}, begin() {}, persist() {}, commit(_, bounds) { committed = bounds; },
  });
  const fire = (type, x, y) => {
    const event = Object.assign(new Event(type, { cancelable: true }),
      { button: 0, isPrimary: true, pointerId: 1, clientX: x, clientY: y });
    header.dispatchEvent(event);
    if (type === 'pointerup' && !committed) win.dispatchEvent(event);
    return event;
  };
  return {
    fullscreen() { panel.dataset.sidebarRightPanel = 'fullscreen'; },
    center() { control.center(); return committed; },
    tick(ms) { frame?.(ms); return { ...values }; },
    entry,
    claims: () => claims,
    cancel: () => fire('pointercancel', 0, 0),
    down: x => fire('pointerdown', x, 70),
    move(x, ms, y = 100) { fire('pointermove', x, y); frame?.(performance.now() + ms); return { ...values }; },
    up(x, y = 100) { fire('pointerup', x, y); control.dispose(); return committed; },
  };
}

test('dragging a snapped grip preserves the right inset throughout expansion and release', t => {
  const drag = grip(t);
  drag.down(1240);
  for (const [x, ms] of [[1200, 40], [1140, 120], [1030, 230]]) {
    const frame = drag.move(x, ms);
    assert.equal(frame.x + frame.width - x, 260);
    if (ms < 210) assert.ok(frame.width > 400 && frame.width < 760);
  }
  assert.deepEqual(drag.up(980), { x: 480, y: 80, width: 760, height: 480 });
});

test('narrower return size preserves the exact right inset even without motion', t => {
  const drag = grip(t, { width: 250, motion: false });
  drag.down(1150);
  drag.move(1105, 10);
  assert.equal(drag.up(1060).x, 1160);
});

test('ordinary free grip movement keeps its native offset and size', t => {
  const drag = grip(t, { snapped: false });
  drag.down(410);
  drag.move(530, 20);
  assert.deepEqual(drag.up(550), { x: 440, y: 80, width: 500, height: 700 });
});

test('a closed sidebar leaves free grip gestures to DockKit', t => {
  const drag = grip(t, { snapped: false, open: false });
  assert.equal(drag.down(410).defaultPrevented, false);
  assert.equal(drag.up(510), undefined);
});

test('re-entering the sidebar still lands on the exact snap target', t => {
  const drag = grip(t);
  drag.down(1320);
  drag.move(900, 50);
  drag.move(1230, 80);
  assert.deepEqual(drag.up(1230), { x: 1100, y: 50, width: 400, height: 700 });
});

test('the right column releases from its own right edge and can snap onto the left', t => {
  const drag = grip(t, { split: true });
  drag.down(1400);
  const frame = drag.move(1320, 90);
  assert.equal(frame.x + frame.width, 1420);
  drag.move(960, 120);
  assert.deepEqual(drag.up(960), { x: 700, y: 50, width: 390, height: 700 });
});

test('release at the screen edge still fits the restored window into the viewport', t => {
  const drag = grip(t);
  drag.down(1250);
  drag.move(80, 80);
  assert.equal(drag.up(60).x, 0);
});

test('a fractional grip inset survives a quick release before the first animation ends', t => {
  const drag = grip(t);
  drag.down(1465.5);
  drag.move(1280, 20);
  const result = drag.up(1020);
  assert.equal(result.x + result.width - 1020, 34.5);
});

test('fullscreen detaches by interpolating both edges to the default centered size', t => {
  const drag = grip(t);
  drag.fullscreen();
  assert.deepEqual(drag.center(), { x: 420, y: 210, width: 760, height: 480 });
  assert.equal(drag.entry.window.snapSide, undefined);
  const mid = drag.tick(70);
  assert.ok(mid.x > 420 && mid.x < 1100);
  assert.ok(mid.width > 400 && mid.width < 760);
  assert.ok(mid.x + mid.width > 1180 && mid.x + mid.width < 1500);
  assert.deepEqual(drag.tick(220), {});
});

test('fullscreen disables drop targets even if the grip started before the switch', t => {
  const drag = grip(t, { snapped: false });
  drag.down(410);
  drag.fullscreen();
  drag.move(1200, 40);
  assert.equal(drag.up(1200).width, 500);
});

test('a new free grip in fullscreen stays native', t => {
  const drag = grip(t, { snapped: false });
  drag.fullscreen();
  drag.down(410);
  drag.move(1180, 50);
  assert.equal(drag.up(1180), undefined);
});

test('fullscreen with reduced motion goes directly to the centered layout', t => {
  const drag = grip(t, { motion: false });
  drag.fullscreen();
  assert.equal(drag.center().x, 420);
  assert.deepEqual(drag.tick(1), {});
});

test('a manual snap takes over only after a successful drop', t => {
  const drag = grip(t, { snapped: false });
  drag.down(410);
  drag.move(1190, 40);
  assert.equal(drag.claims(), 0);
  drag.cancel();
  assert.equal(drag.claims(), 0);
  drag.down(410);
  drag.move(1190, 40);
  drag.up(1200);
  assert.equal(drag.claims(), 1);
});
