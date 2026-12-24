import assert from 'node:assert/strict';
import test from 'node:test';
import { exceedsPreviewFloatCoverage, installPreviewFloatBackdrop, spansPreviewAxis } from '../src/client/preview-float-backdrop.js';

const viewport = { width: 100, height: 100, top: 0 };
const rect = (x, y, width, height) => ({ x, y, width, height });

test('the backdrop requires more than 39 percent of the viewport', () => {
  assert.equal(exceedsPreviewFloatCoverage(viewport, []), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 39)]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 39.01)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 40)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 41)]), true);
});

test('overlapping small windows contribute their combined area only once', () => {
  const first = rect(0, 0, 30, 80);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [first, rect(18.75, 0, 30, 80)]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [first, rect(19, 0, 30, 80)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [
    rect(0, 0, 45, 35), rect(0, 20, 45, 35), rect(0, 50, 45, 35),
  ]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [
    rect(0, 0, 45, 35), rect(0, 20, 45, 35), rect(0, 50, 45, 35), rect(70, 0, 20, 50),
  ]), true);
});

test('saved bounds are fitted to the current viewport and symmetric titlebar insets', () => {
  const inset = { ...viewport, top: 10 };
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 100, 31.2)]), false);
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 100, 31.21)]), true);
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 39, 200)]), false);
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 40, 200)]), true);
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 25, 90), rect(14, 0, 25, 90)]), false);
  assert.equal(exceedsPreviewFloatCoverage(inset, [rect(0, 0, 25, 90), rect(15, 0, 25, 90)]), true);
  assert.equal(exceedsPreviewFloatCoverage({ ...viewport, top: 50 }, [rect(90, -40, 300, 400)]), false);
  assert.equal(exceedsPreviewFloatCoverage({ ...viewport, top: 30.5 }, [rect(90, -40, 300, 400)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(-60, 0, 21, 100), rect(19, 0, 22, 100)]), true);
});

test('either pair of opposite edges counts, but a single edge and a corner do not', () => {
  const inset = { ...viewport, top: 10 };
  assert.equal(spansPreviewAxis(inset, rect(0, 22, 100, 8)), true);
  assert.equal(spansPreviewAxis(inset, rect(40, 10, 12, 80)), true);
  assert.equal(spansPreviewAxis(inset, rect(0, 10, 12, 79)), false);
  assert.equal(spansPreviewAxis(inset, rect(0, 10, 99, 10)), false);
  assert.equal(spansPreviewAxis(inset, rect(0, 10, 100, 0)), false);
});

function backdropFixture(t) {
  class Box {
    attrs = new Set();
    isConnected = true;
    closest() { return null; }
    matches() { return false; }
    hasAttribute(name) { return this.attrs.has(name); }
    setAttribute(name) { this.attrs.add(name); }
    toggleAttribute(name, active) { if (active) this.attrs.add(name); else this.attrs.delete(name); }
    getBoundingClientRect() { return { top: 0 }; }
    focus() { document.activeElement = this; }
    blur() { document.activeElement = null; }
    remove() {}
  }
  let layer, frame;
  const root = Object.assign(new Box(), { clientWidth: 100, clientHeight: 100 });
  const mocks = {
    Element: Box, MouseEvent: class extends Event {}, window: new EventTarget(),
    document: { documentElement: root, createElement: () => new Box(), body: { append(node) { layer = node; } } },
    requestAnimationFrame: callback => { frame = callback; return 1; }, cancelAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} },
  };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, mocks);
  const windows = new Map();
  const layout = { nodes: {}, floats: [] };
  const backdrop = installPreviewFloatBackdrop(windows, () => ({ sessionId: 'a', layout }));
  t.after(() => {
    backdrop.dispose();
    for (const key of Object.keys(mocks)) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key]);
      else delete globalThis[key];
    }
  });
  function open(id, bounds) {
    const entry = { tabId: id, sessionId: 'a', window: {}, target: { sessionId: 'a', floating: true, paneId: id } };
    windows.set(entry, { entry, element: new Box() });
    layout.floats.push(id);
    layout.nodes[id] = { host: 'float', tabs: [id], rect: bounds };
    return entry;
  }
  function visible() {
    backdrop.schedule();
    frame();
    return layer.hasAttribute('data-dwe-float-backdrop-visible');
  }
  function dismiss() {
    const click = new MouseEvent('click', { cancelable: true });
    Object.defineProperties(click, { target: { value: layer }, button: { value: 0 }, detail: { value: 1 } });
    window.dispatchEvent(click);
    assert.equal(layer.hasAttribute('data-dwe-float-backdrop-visible'), false);
  }
  return { open, visible, dismiss, backdrop, windows };
}

test('a late media fit can activate edge blur, dragging keeps it and resizing returns to coverage', t => {
  const { open, visible, backdrop } = backdropFixture(t);
  const bounds = rect(5, 0, 15, 30);
  const entry = open('one', bounds);
  assert.equal(visible(), false);
  bounds.height = 100;
  backdrop.fit(entry);
  assert.equal(visible(), true);
  bounds.x = 50;
  assert.equal(visible(), true);
  bounds.width = 18;
  assert.equal(visible(), false);
  bounds.width = 40;
  assert.equal(visible(), true);
  bounds.width = 18;
  assert.equal(visible(), false);
  backdrop.hide(entry);
  assert.equal(visible(), true);
});

test('dismissing blur suppresses edge checks until reopening, without suppressing area checks on interaction', t => {
  const { open, visible, dismiss, backdrop } = backdropFixture(t);
  const bounds = rect(0, 10, 100, 9);
  const entry = open('one', bounds);
  assert.equal(visible(), true);
  dismiss();
  backdrop.resume();
  assert.equal(visible(), false);
  backdrop.fit(entry);
  assert.equal(visible(), false);
  bounds.height = 50;
  assert.equal(visible(), true);
  dismiss();
  assert.equal(visible(), false);
  backdrop.resume();
  assert.equal(visible(), true);
});

test('only a direct conversation open forces blur for a small non-edge float', t => {
  const { open, visible, dismiss, backdrop } = backdropFixture(t);
  const bounds = rect(5, 20, 14, 22);
  const entry = open('one', bounds);
  assert.equal(visible(), false);
  backdrop.showFor(entry);
  assert.equal(visible(), true);
  bounds.x = 20;
  assert.equal(visible(), true);
  dismiss();
  backdrop.resume();
  assert.equal(visible(), false);
  backdrop.showFor(entry);
  assert.equal(visible(), true);
  bounds.width = 15;
  assert.equal(visible(), false);
  const other = open('two', rect(70, 0, 10, 100));
  assert.equal(visible(), true);
  other.window.dockOrder = 1;
  assert.equal(visible(), false);
  delete other.window.dockOrder;
  assert.equal(visible(), true);
  other.window.maximized = true;
  assert.equal(visible(), false);
});

test('snapping excludes both forced and area blur until the float is dragged free', t => {
  const { open, visible, backdrop, windows } = backdropFixture(t);
  const bounds = rect(0, 0, 100, 100);
  const entry = open('snapped', bounds);
  const { element } = windows.get(entry);
  backdrop.showFor(entry);
  assert.equal(visible(), true);
  element.toggleAttribute('data-dwe-snapped', true);
  assert.equal(visible(), false);
  backdrop.showFor(entry);
  assert.equal(visible(), false);
  element.toggleAttribute('data-dwe-snapped', false);
  entry.window.snapSide = 'all';
  element.toggleAttribute('data-dwe-snap-moving', true);
  assert.equal(visible(), false);
  element.toggleAttribute('data-dwe-snap-moving', false);
  entry.window.snapSide = undefined;
  Object.assign(bounds, rect(0, 0, 30, 40));
  assert.equal(visible(), false);
  Object.assign(bounds, rect(0, 0, 80, 80));
  assert.equal(visible(), true);
});
