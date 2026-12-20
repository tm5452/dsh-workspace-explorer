import assert from 'node:assert/strict';
import test from 'node:test';
import { matchFolderTabs, restoreSidebarPlacement } from '../src/client/preview-windows.js';
import { createPreviewCollections, newCollectionAddress, normalizePreviewFile } from '../src/client/preview-collections.js';

test('group handoff only reuses live native slots with a matching folder identity', () => {
  const views = [{ address: 'one' }, { address: 'two', nativeSlots: new Map([['s', { tabId: 'b', contentId: 'guide' }]]) },
    { address: 'three' }, { address: 'four' }];
  const inventory = ['one', 'guide', 'three', 'four', 'one'].map((contentId, i) =>
    ({ tabId: 'abcde'[i], contentId, sessionId: 's' }));
  const layout = { nodes: { left: { host: 'dock', tabs: ['a','b','e'] }, float: { host: 'float', tabs: ['c'] } } };
  const result = matchFolderTabs(views, inventory, layout, 's');
  assert.deepEqual([...result.matches], [['a', views[0]], ['b', views[1]]]);
  assert.deepEqual([...result.remaining], views.slice(2));
  assert.equal(matchFolderTabs(views, inventory, layout, 'other').matches.size, 0);
  inventory[1].contentId = 'another';
  assert.equal(matchFolderTabs(views, inventory, layout, 's').matches.has('b'), false);
});

test('100 unchanged split restores perform no native moves, resizes or focus changes', () => {
  const layout = { rootId: 'root', activePaneId: 'right', mode: 'push', nodes: {
    root: { kind: 'split', children: ['left','right'], sizes: [.4,.6] },
    left: { tabs: ['native','a','terminal','b'], activeTabId: 'b' }, right: { tabs: ['c'], activeTabId: 'c' },
  } };
  const calls = [];
  const sidebar = { mountedSurface: () => ({ layout }), focus: id => calls.push(['focus', id]),
    actionsFor: () => ({ placeTab: (...args) => calls.push(args), resizeSplit: () => calls.push('resize') }) };
  const saved = { mode: 'push', active: 'c', sizes: [.4,.6], floats: [],
    panes: [{ tabs: ['a','b'], active: 'b' }, { tabs: ['c'], active: 'c' }] };
  for (let i = 0; i < 100; i++) restoreSidebarPlacement(sidebar, 's', saved, key => key);
  assert.deepEqual(calls, []);
  layout.nodes.root.sizes = [.5,.5];
  layout.nodes.left.activeTabId = 'a';
  restoreSidebarPlacement(sidebar, 's', saved, key => key);
  assert.deepEqual(calls, [['focus','b'], 'resize']);
});

test('restoring 60 cached shortcuts reads the index once and performs no writes', t => {
  const old = globalThis.localStorage;
  const values = new Map();
  let reads = 0, writes = 0;
  globalThis.localStorage = {
    getItem(key) { reads++; return values.get(key); },
    setItem(key, value) { writes++; values.set(key, value); },
    removeItem(key) { writes++; values.delete(key); },
  };
  t.after(() => { if (old === undefined) delete globalThis.localStorage; else globalThis.localStorage = old; });
  const sidebar = { mounted: { getSnapshot: () => 's' } };
  const collection = createPreviewCollections(sidebar, () => {}, () => {});
  for (let i = 0; i < 60; i++) {
    const entry = collection.record('group', 's', newCollectionAddress());
    collection.pin(entry, normalizePreviewFile({ absolute: '/files/' + i + '.pdf' }));
  }
  reads = writes = 0;
  collection.restoreShortcuts('group', 's');
  assert.equal(collection.entries().length, 60);
  assert.deepEqual([reads, writes], [1, 0]);
  const cold = createPreviewCollections(sidebar, () => {}, () => {});
  cold.restoreShortcuts('group', 's');
  assert.equal(cold.entries().length, 60);
  assert.equal(writes, 0);
});
