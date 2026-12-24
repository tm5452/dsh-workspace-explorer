import test from 'node:test';
import assert from 'node:assert/strict';
import { installScrollThumbs } from '../src/ui/scroll-thumbs.js';

function createFixture(embedded) {
  const handlers = new Map(), frames = new Map(), timers = new Map(), thumbs = [];
  const listen = (key, fn) => handlers.set(key, fn);
  const send = (type, target, props) => handlers.get(type)?.({ target, ...props });
  class Observer { observe() {} disconnect() {} }
  const win = {
    AbortController, MutationObserver: Observer, ResizeObserver: Observer,
    performance: { now: () => 10 }, innerWidth: 400, innerHeight: 240,
    addEventListener: listen, requestAnimationFrame(fn) { frames.set(1, fn); return 1; },
    cancelAnimationFrame: key => frames.delete(key),
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; }, clearTimeout: key => timers.delete(key),
  };
  function element() {
    const attrs = new Set();
    return { isConnected: true, dataset: {}, style: {}, clientHeight: 240, scrollHeight: 900,
      clientWidth: 400, scrollWidth: 400, scrollTop: 12, scrollLeft: 0, matches: () => true,
      getBoundingClientRect: () => ({ left: 10, top: 10, width: 400, height: 240 }),
      contains(node) { return this === node; }, closest: () => null,
      hasAttribute: k => attrs.has(k), setAttribute: k => attrs.add(k), removeAttribute: k => attrs.delete(k),
      toggleAttribute: (k, v) => v ? attrs.add(k) : attrs.delete(k), addEventListener() {}, remove() {} };
  }
  const root = element();
  const doc = { defaultView: win, documentElement: root, scrollingElement: root, createElement: element,
    head: { append() {} }, body: { append: el => thumbs.push(el) }, addEventListener: listen };
  const dispose = installScrollThumbs(doc, embedded);
  return { root, doc, element, send, timers, dispose, flush() {
    const callbacks = Array.from(frames.values());
    frames.clear();
    callbacks.forEach(callback => callback());
    return thumbs.filter(thumb => thumb.hasAttribute('data-shown')).length;
  } };
}

for (const embedded of [false, true]) {
  test('only local scrolling shows a thumb for one second, embedded=' + embedded, () => {
    const { root, doc, element, send, timers, dispose, flush } = createFixture(embedded);
    const target = embedded ? doc : root;
    send('scroll', target);
    send('pointerover', root);
    send('pointermove', root);
    assert.equal(flush(), 0);
    send('wheel', root, { deltaY: 30 });
    send('scroll', element());
    assert.equal(flush(), 0);
    send('scroll', target);
    assert.equal(flush(), 1);
    const [timer] = timers.keys();
    assert.equal(timers.get(timer), 1000);
    send('pointermove', root);
    send('scrollend', target);
    send('scroll', target);
    assert.ok(timers.has(timer));
    timer();
    assert.equal(flush(), 0);
    send('keydown', root, { key: 'PageDown' });
    send('scroll', target);
    assert.equal(flush(), 1);
    send('resize', root);
    assert.equal(flush(), 0);
    dispose();
  });
}
