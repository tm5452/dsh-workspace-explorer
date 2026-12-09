import assert from 'node:assert/strict';
import test from 'node:test';
import { exceedsPreviewFloatCoverage, installPreviewFloatBackdrop } from '../src/client/preview-float-backdrop.js';
import { previewFloatSize } from '../src/client/preview-float-size.js';
import { createPreferences } from '../src/client/preferences.js';

test('a default-sized window reaches 40 percent without triggering blur', t => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  t.after(() => storage ? Object.defineProperty(globalThis, 'localStorage', storage) : delete globalThis.localStorage);
  const { previewFloatPercent } = createPreferences().get();
  assert.equal(previewFloatPercent, 40);
  const viewport = { width: 1920, height: 1080, top: 0 };
  const rectangles = percent => [{ x: 0, y: 0, ...previewFloatSize(viewport, percent) }];
  assert.equal(exceedsPreviewFloatCoverage(viewport, rectangles(previewFloatPercent)), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, rectangles(previewFloatPercent + 1)), true);
});

class FakeElement extends EventTarget {
  attributes = new Set();
  style = { setProperty() {} };
  setAttribute(name) { this.attributes.add(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  toggleAttribute(name, on) { if (on) this.attributes.add(name); else this.attributes.delete(name); }
  getBoundingClientRect() { return { top: 0 }; }
  closest() { return null; }
  matches() { return false; }
  focus() {}
  blur() {}
  remove() {}
}

function fixture(t) {
  class FakeMouseEvent extends Event {
    button = 0;
    detail = 1;
    clientY = 100;
  }
  const window = Object.assign(new EventTarget(), { innerWidth: 1000, innerHeight: 800 });
  const frames = new Map();
  let nextFrame = 0;
  const layer = new FakeElement();
  const root = Object.assign(new FakeElement(), { clientWidth: 1000, clientHeight: 800 });
  const document = { createElement: () => layer, body: { append() {} }, documentElement: root };
  const globals = {
    document, window, Element: FakeElement, MouseEvent: FakeMouseEvent,
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: id => frames.delete(id),
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  const pane = { host: 'float', tabs: ['tab'], rect: { x: 200, y: 100, width: 300, height: 200 } };
  const layout = { floats: ['pane'], nodes: { pane } };
  const sessionId = 'session';
  const entry = { sessionId, tabId: 'tab', window: {}, target: { sessionId, paneId: 'pane', floating: true } };
  const windows = new Map();
  const backdrop = installPreviewFloatBackdrop(windows, () => ({ sessionId, layout }));
  return {
    backdrop, entry, pane, layer,
    visible: () => layer.hasAttribute('data-dwe-float-backdrop-visible'),
    attach: () => { windows.set(entry, { entry, element: { isConnected: true, closest: () => null } }); backdrop.schedule(); },
    dismiss(target) {
      const event = new FakeMouseEvent('click', { cancelable: true });
      if (target) Object.defineProperty(event, 'target', { value: target });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    },
    flush() {
      for (const [id, callback] of [...frames]) { frames.delete(id); callback(); }
    },
  };
}

test('fullscreen blur stays in the right dock and leaves the rest of the UI interactive', t => {
  const { backdrop, entry, layer, attach, dismiss, flush, visible } = fixture(t);
  const panel = new FakeElement();
  const inside = new FakeElement();
  const left = new FakeElement();
  panel.contains = target => target === inside;
  inside.closest = selector => selector.includes('[data-dockkit-host="dock"]') ? inside : null;
  attach();
  backdrop.showFor(entry);
  flush();
  backdrop.updateSidebar(0, panel);
  assert.equal(layer.hasAttribute('data-dwe-float-sidebar-only'), true);
  assert.equal(panel.hasAttribute('data-dwe-float-sidebar-backdrop'), true);
  assert.equal(dismiss(left), false);
  assert.equal(visible(), true);
  assert.equal(dismiss(inside), true);
  assert.equal(panel.hasAttribute('data-dwe-float-sidebar-backdrop'), false);
  backdrop.updateSidebar(250, undefined);
  assert.equal(layer.hasAttribute('data-dwe-float-sidebar-only'), false);
  backdrop.dispose();
});

test('conversation openings force blur when mounted and dismissal restores the coverage rule', t => {
  const { backdrop, entry, pane, visible, attach, dismiss, flush } = fixture(t);
  backdrop.showFor(entry);
  flush();
  assert.equal(visible(), false);
  attach();
  flush();
  assert.equal(visible(), true);
  dismiss();
  backdrop.resume();
  flush();
  assert.equal(visible(), false);

  backdrop.showFor(entry);
  flush();
  assert.equal(visible(), true);
  dismiss();
  pane.rect = { x: 0, y: 0, width: 700, height: 700 };
  backdrop.resume();
  flush();
  assert.equal(visible(), true);
  backdrop.dispose();
});

test('minimizing a conversation preview clears its forced blur for a regular restore', t => {
  const { backdrop, entry, visible, attach, flush } = fixture(t);
  attach();
  flush();
  assert.equal(visible(), false);
  backdrop.showFor(entry);
  flush();
  assert.equal(visible(), true);
  entry.window.dockOrder = 1;
  backdrop.schedule();
  flush();
  assert.equal(visible(), false);
  delete entry.window.dockOrder;
  backdrop.resume();
  backdrop.schedule();
  flush();
  assert.equal(visible(), false);
  backdrop.dispose();
});
