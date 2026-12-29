import test from 'node:test';
import assert from 'node:assert/strict';
import { installSidebarWidth } from '../src/client/sidebar-width.js';

test('sidebar settles once, holds the minimum, and resumes the manual ratio after overlay', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const window = new EventTarget();
  const document = new EventTarget();
  const attrs = new Set(), saved = new Map(), widths = [];
  let mutation, frame, actual = 360;
  Object.assign(window, {
    innerWidth: 1200, matchMedia: () => ({ matches: false }), getComputedStyle: () => ({}),
    MutationObserver: class {
      constructor(callback) { mutation = callback; }
      observe() {}
      disconnect() {}
    },
  });
  const root = {
    get clientWidth() { return window.innerWidth; },
    hasAttribute: key => attrs.has(key), setAttribute: key => attrs.add(key),
    removeAttribute: key => attrs.delete(key), querySelector: () => column,
  };
  const column = { parentElement: root, getBoundingClientRect: () => ({ width: actual }) };
  Object.assign(document, { defaultView: window, closest: () => true, querySelector: () => column });
  for (const [key, value] of Object.entries({
    localStorage: { getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v), removeItem: k => saved.delete(k) },
    requestAnimationFrame: fn => { frame = fn; return 1; }, cancelAnimationFrame: () => {},
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  let settings = { initialSidebarPercent: 30, sidebarWidthMode: 'ratio', initialSidebarPixels: 500, motionEnabled: true };
  let notify;
  function update(patch) { settings = { ...settings, ...patch }; notify(); }
  const api = installSidebarWidth({ panels: { setRightbar: px => widths.push(px) } }, document,
    { get: () => settings, subscribe(fn) { notify = fn; return () => {}; } }, () => 'g');
  function resize(width, ms = 150) {
    window.innerWidth = width;
    window.dispatchEvent(new Event('resize'));
    t.mock.timers.tick(ms);
  }
  api.initialize();
  resize(1350, 110);
  api.initialize();
  resize(1500, 149);
  assert.deepEqual(widths, [360]);
  t.mock.timers.tick(1);
  assert.deepEqual(widths, [360, 450]);
  assert.ok(attrs.has('data-dwe-ratio-slide'));
  document.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientX: 1050, pointerId: 1 }));
  assert.ok(!attrs.has('data-dwe-ratio-slide'));
  actual = 600;
  window.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 900, pointerId: 1 }));
  frame();
  resize(1200);
  resize(750);
  resize(720);
  attrs.add('data-rightbar-fullscreen');
  mutation();
  resize(650);
  resize(1250);
  assert.deepEqual(widths, [360, 450, 480, 300]);
  attrs.delete('data-rightbar-fullscreen');
  mutation();
  assert.equal(widths.at(-1), 500);
  assert.equal([...saved.values()][0], '0.4');
  update({ sidebarWidthMode: 'fixed' });
  update({ initialSidebarPixels: 750 });
  assert.equal(widths.at(-1), 750);
  resize(1600);
  assert.equal(widths.at(-1), 750);
  document.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientX: 850, pointerId: 2 }));
  actual = 637;
  window.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 963, pointerId: 2 }));
  frame();
  assert.equal(saved.get('dsh-workspace-explorer.width-px:g'), '637');
  resize(800);
  assert.equal(widths.at(-1), 560);
  resize(1250);
  assert.equal(widths.at(-1), 637);
  update({ sidebarWidthMode: 'ratio' });
  assert.equal(widths.at(-1), 500);
  update({ sidebarWidthMode: 'fixed' });
  assert.equal(widths.at(-1), 637);
  api.applyCurrent();
  assert.equal(widths.at(-1), 750);
  assert.equal(saved.size, 1);
  update({ initialSidebarPixels: 50 });
  assert.equal(widths.at(-1), 50);
  document.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0, clientX: 1030, pointerId: 3 }));
  actual = 237;
  window.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 1013, pointerId: 3 }));
  frame();
  assert.equal(saved.get('dsh-workspace-explorer.width-px:g'), '237');
  for (const minimum of [180, 300]) {
    let effective;
    const restored = installSidebarWidth({ panels: { setRightbar: px => { effective = Math.max(minimum, px); } } },
      document, { get: () => settings, subscribe: () => () => {} }, () => 'g');
    restored.initialize();
    assert.equal(effective, Math.max(minimum, 237));
    restored.applyCurrent();
    assert.equal(effective, minimum);
    restored.dispose();
    saved.set('dsh-workspace-explorer.width-px:g', '237');
  }
  api.applyCurrent();
  update({ sidebarWidthMode: 'ratio' });
  assert.equal(widths.at(-1), 500);
  api.applyCurrent();
  assert.equal(widths.at(-1), 375);
  resize(1800, 100);
  api.dispose();
  t.mock.timers.tick(400);
  assert.equal(widths.at(-1), 375);
  assert.equal(attrs.size, 0);
});
