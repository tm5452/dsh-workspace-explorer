import assert from 'node:assert/strict';
import test from 'node:test';
import { installSidebarMotion } from '../src/client/sidebar-motion.js';

const widthProperty = '--dwe-sidebar-conversation-width';

function fixture(t, opening, { nativeTrack = true, drawer = false, delayed = false, viewTransitions = true, motionOff = true, reducedMotion = false } = {}) {
  const frames = new Map();
  const timers = new Map();
  const fades = [];
  const columns = (opening ? [0, 300] : [300, 0]).map(width => '0px minmax(400px, 1fr) minmax(0px, ' + width + 'px)');
  const before = opening ? 1000 : 700;
  let next = 0;
  let collapsed = opening;
  const observers = [];
  let finish;
  const finished = new Promise(resolve => { finish = resolve; });
  const grid = {
    transitionProperty: 'grid-template-columns', startTime: 80, currentTime: 20, finished,
    effect: {
      getTiming: () => ({ duration: 300, delay: 0, easing: 'linear' }),
      getKeyframes: () => [columns[0], columns[0]].map(gridTemplateColumns => ({ gridTemplateColumns, easing: 'ease-out' })),
    },
  };
  class FakeElement extends EventTarget {
    dataset = {};
    properties = new Map();
    style = {
      setProperty: (name, value) => this.properties.set(name, value),
      removeProperty: name => this.properties.delete(name),
    };
    hasAttribute() { return false; }
    matches() { return false; }
    querySelectorAll() { return []; }
  }
  const conversation = new FakeElement();
  conversation.getBoundingClientRect = () => ({
    left: 50, width: Number.parseFloat(conversation.properties.get(widthProperty)) || before,
  });
  const body = new FakeElement();
  conversation.querySelector = selector => selector.includes('data-conversation-scroll') ? body : null;
  if (viewTransitions) {
    for (const target of [conversation, body]) target.startViewTransition = commit => {
      let end;
      const finished = new Promise(resolve => { end = resolve; });
      const fade = { target, commit, end, ready: Promise.resolve(), finished, skipTransition: end };
      fades.push(fade);
      return fade;
    };
  }
  const frame = {
    dataset: {},
    querySelector: selector => selector.includes('.dwe-panel-layer') ? (drawer ? panel : null) : column,
    style: { gridTemplateColumns: columns.at(-1) },
    hasAttribute: name => name === 'data-rightbar-collapsed' && collapsed,
    getAnimations: () => nativeTrack ? [grid] : [],
  };
  const column = {
    previousElementSibling: conversation, parentElement: frame,
    getBoundingClientRect: () => ({ width: collapsed ? 0 : 300 }),
  };
  const panel = new FakeElement();
  panel.closest = () => column;
  panel.dataset.sidebarRightPanel = 'push';
  const button = new FakeElement();
  button.closest = () => button;
  const document = Object.assign(new EventTarget(), {
    body: {}, documentElement: { hasAttribute: name => name === 'data-dwe-motion-off' && motionOff },
    querySelector: selector => selector.includes('fullscreen') ? null : panel,
  });
  let dispose;
  t.after(() => dispose?.());
  for (const [key, value] of Object.entries({
    document, Element: FakeElement, CSS: { escape: value => value }, matchMedia: () => ({ matches: reducedMotion }),
    ResizeObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { constructor(callback) { observers.push(callback); } observe() {} disconnect() {} },
    requestAnimationFrame: callback => { frames.set(++next, callback); return next; },
    cancelAnimationFrame: id => frames.delete(id),
    setTimeout: (callback, delay) => { timers.set(++next, { callback, delay }); return next; },
    clearTimeout: id => timers.delete(id),
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  dispose = installSidebarMotion({ mounted: { getSnapshot: () => 'session', subscribe: () => () => {} } });
  const event = new Event('click');
  Object.defineProperty(event, 'target', { value: button });
  document.dispatchEvent(event);
  function toggle() {
    collapsed = !collapsed;
    observers[0]([{ target: frame }]);
  }
  if (!delayed) toggle();
  for (const [id, callback] of [...frames]) { frames.delete(id); callback(); }
  return {
    conversation, body, frame, fades, timers, toggle, finish,
    disableLowMotion() {
      motionOff = false;
      observers[1]();
    },
  };
}

test('closing crossfades only the conversation content and switches to the wide layout once', async t => {
  const { conversation, body, fades, timers, finish } = fixture(t, false);
  assert.equal(conversation.properties.get(widthProperty), '700px');
  assert.deepEqual(fades.map(fade => fade.target), [body]);
  assert.equal(body.dataset.dweSidebarConversationFade, '');
  fades[0].commit();
  assert.equal(conversation.properties.get(widthProperty), '1000px');
  assert.equal(timers.size, 0);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(conversation.properties.get(widthProperty), '1000px');
  fades[0].end();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(conversation.properties.has(widthProperty), false);
  assert.equal(body.dataset.dweSidebarConversationFade, undefined);
});

test('opening switches directly to the narrow layout during the crossfade capture', async t => {
  const { conversation, fades, timers, finish } = fixture(t, true);
  assert.equal(conversation.properties.get(widthProperty), '1000px');
  assert.deepEqual(fades.map(fade => fade.target), [conversation]);
  assert.equal(timers.size, 0);
  fades[0].commit();
  assert.equal(conversation.properties.get(widthProperty), '700px');
  fades[0].end();
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(conversation.properties.has(widthProperty), false);
});

test('a delayed close still captures both layouts without a native grid transition', async t => {
  const { conversation, body, fades, toggle } = fixture(t, false, { nativeTrack: false, delayed: true });
  assert.equal(conversation.properties.get(widthProperty), '700px');
  assert.equal(fades.length, 0);
  toggle();
  assert.equal(fades[0].target, body);
  fades[0].commit();
  assert.equal(conversation.properties.get(widthProperty), '1000px');
  fades[0].end();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(conversation.properties.has(widthProperty), false);
});

test('when the system requests reduced motion, the low-effects open skips the crossfade', async t => {
  const { conversation, fades, timers, toggle } = fixture(t, true, { nativeTrack: false, delayed: true, reducedMotion: true });
  toggle();
  assert.equal(conversation.properties.get(widthProperty), '700px');
  assert.equal(fades.length, 0);
  assert.equal(timers.size, 0);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(conversation.properties.has(widthProperty), false);
});

for (const opening of [false, true]) {
  test('the floating drawer settles the conversation track once on ' + (opening ? 'open' : 'close'), t => {
    const { frame, fades, conversation } = fixture(t, opening, { drawer: true, motionOff: false });
    assert.equal(frame.dataset.dweSidebarTrackInstant, '');
    assert.equal(conversation.properties.has(widthProperty), false);
    assert.equal(fades.length, 0);
  });

  test('normal mode leaves native sidebar ' + (opening ? 'opening' : 'closing') + ' alone', t => {
    const { conversation, frame, fades, timers } = fixture(t, opening, { motionOff: false });
    assert.equal(conversation.properties.has(widthProperty), false);
    assert.equal(frame.dataset.dweSidebarTrackInstant, undefined);
    assert.equal(fades.length, 0);
    assert.equal(timers.size, 0);
  });
}

test('disabling low-effects mode clears a pending layout and restores native transitions', t => {
  const { conversation, frame, fades, disableLowMotion } = fixture(t, true);
  assert.equal(frame.dataset.dweSidebarTrackInstant, '');
  disableLowMotion();
  fades[0].commit();
  assert.equal(frame.dataset.dweSidebarTrackInstant, undefined);
  assert.equal(conversation.properties.has(widthProperty), false);
  assert.equal(conversation.dataset.dweSidebarConversationFade, undefined);
});
