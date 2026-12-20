import test from 'node:test';
import assert from 'node:assert/strict';

test('tiles share one observer per root and release it after the last tile leaves', async t => {
  const old = globalThis.IntersectionObserver;
  const react = globalThis.react;
  const observers = [];
  globalThis.react = {};
  globalThis.IntersectionObserver = class {
    constructor(callback, options) { this.callback = callback; this.options = options; observers.push(this); }
    observe() {}
    unobserve() {}
    disconnect() { this.disconnected = true; }
  };
  t.after(() => {
    if (old) globalThis.IntersectionObserver = old;
    else delete globalThis.IntersectionObserver;
    if (react) globalThis.react = react;
    else delete globalThis.react;
  });
  const { observeTile, setTileListActive } = await import('../src/ui/thumbnail.js');
  const list = {}, ownerDocument = {};
  const tiles = Array.from({ length: 2000 }, () => ({ closest: () => list, ownerDocument }));
  const hits = [];
  const release = tiles.map((tile, i) => observeTile(tile, () => hits.push(i)));
  const stopShortcut = observeTile({ closest: () => null, ownerDocument }, () => hits.push('rail'));
  assert.equal(observers.length, 2);
  assert.equal(observers[0].options.root, list);
  assert.equal(observers[1].options.root, null);
  release[0]();
  observers[0].callback(tiles.slice(0, 3).map(target => ({ target })));
  assert.deepEqual(hits, [1, 2]);
  assert.ok(!observers[0].disconnected);
  const intersect = target => ({target, isIntersecting:true});
  observers[0].callback([intersect(tiles[1])]);
  setTileListActive(list,false);
  observers[0].callback([{target:tiles[1],isIntersecting:false}, intersect(tiles[2])]);
  assert.deepEqual(hits,[1,2,1,1]);
  setTileListActive(list,true);
  assert.deepEqual(hits,[1,2,1,1,2]);
  release.forEach(stop => stop());
  stopShortcut();
  assert.ok(observers.every(observer => observer.disconnected));
});
