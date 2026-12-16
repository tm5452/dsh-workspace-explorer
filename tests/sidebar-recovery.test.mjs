import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreviewGuideGuard, installSidebarClose, openSidebar, protectedGuides } from '../src/client/sidebar-close.js';
import { createPreviewCollections, newCollectionAddress, normalizePreviewFile, PREVIEW_KIND } from '../src/client/preview-collections.js';

const pane = (host, tabs) => ({ id: host, kind: 'pane', host, tabs });

test('reopening with only floating tabs seeds the dock with a guide', () => {
  const layout = { nodes: { dock: pane('dock', []), floating: pane('float', ['preview']) }, tabs: { preview: {} } };
  const calls = [];
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    isExpanded: () => false,
    openTab(kind) { calls.push(kind); },
    toggleExpanded() { calls.push('expand'); },
  };
  openSidebar(sidebar, 'elsewhere');
  openSidebar(sidebar, 'session');
  layout.nodes.dock.tabs.push('preview');
  openSidebar(sidebar, 'session');
  assert.deepEqual(calls, ['guide', 'expand']);
});

test('closing the last docked tab replaces it even when a preview is floating', () => {
  const layout = { rootId: 'dock', expanded: true,
    nodes: { dock: pane('dock', ['file']), floating: pane('float', ['preview']) },
    tabs: { file: { kind: 'explorer' }, preview: { kind: PREVIEW_KIND } } };
  const calls = [];
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    openTab(kind, options) { calls.push([kind, options]); },
    closeIn(session, id) { calls.push([session, id]); },
  };
  const dispose = installSidebarClose(sidebar, () => false);
  sidebar.closeIn('session', 'file');
  sidebar.closeIn('session', 'preview');
  assert.deepEqual(calls, [['guide', { paneId: 'dock', replaceTab: 'file' }], ['session', 'preview']]);
  dispose();
});

test('reattaching a preview skips a stale inventory row and reuses the viewer', () => {
  const address = newCollectionAddress();
  const layout = { tabs: {}, nodes: {} };
  const inventory = [{ sessionId: 'session', id: 'old', kind: PREVIEW_KIND, contentId: address }];
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    openTabs: { getSnapshot: () => inventory },
  };
  const collections = createPreviewCollections(sidebar, (address, { kind }) => {
    const native = { sessionId: 'session', id: 'new', kind, contentId: address };
    layout.tabs.new = native;
    inventory.push(native);
  }, () => {});
  const entry = collections.record('group', 'session', address);
  const surface = {};
  const target = { ...normalizePreviewFile({ absolute: 'C:/Test/report.pdf', name: 'report.pdf' }), surface };
  assert.ok(collections.open(entry, 'session', [target], undefined, { focus: false }));
  assert.equal(entry.tabId, 'old');
  assert.ok(collections.open(entry, 'session', [], undefined, { focus: false, allowEmpty: true, rebind: true }));
  assert.equal(entry.tabId, 'new');
  collections.sync('group', 'session');
  assert.equal(entry.tabId, 'new');
  assert.equal(entry.stack.tabs[0].surface, surface);
});

test('a private preview cannot consume the last visible tab or make the guide closable', () => {
  const layout = { rootId: 'dock', expanded: true,
    nodes: { dock: pane('dock', ['normal', 'preview']) },
    tabs: { normal: { kind: 'explorer' }, preview: { kind: PREVIEW_KIND } } };
  const calls = [];
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    openTab(kind, options) { calls.push([kind, options]); },
    closeIn(session, id) { calls.push([session, id]); },
  };
  const dispose = installSidebarClose(sidebar, () => false);
  sidebar.closeIn('session', 'normal');
  layout.tabs.normal.kind = 'guide';
  assert.deepEqual(protectedGuides(layout), ['normal']);
  sidebar.closeIn('session', 'normal');
  assert.deepEqual(calls, [['guide', { paneId: 'dock', replaceTab: 'normal' }]]);
  dispose();
});

test('a pinned file survives restart and native pane removal without a native tab', t => {
  const original = globalThis.localStorage;
  const stored = new Map();
  globalThis.localStorage = { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value),
    removeItem: key => stored.delete(key) };
  t.after(() => {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  });
  const address = newCollectionAddress();
  const layout = { tabs: {}, nodes: {} };
  let inventory = [];
  let opens = 0;
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    openTabs: { getSnapshot: () => inventory },
    closeIn(_session, tabId) {
      delete layout.tabs[tabId];
      inventory = inventory.filter(tab => tab.id !== tabId);
    },
  };
  function openNative(address, { kind }) {
    const id = String(++opens);
    const tab = { id, sessionId: 'session', kind, contentId: address };
    layout.tabs[id] = tab;
    inventory.push(tab);
  }
  const first = createPreviewCollections(sidebar, openNative, () => {});
  const entry = first.record('group', 'session', address);
  const surface = {};
  const target = normalizePreviewFile({ absolute: 'C:/Test/report.pdf', name: 'report.pdf' });
  entry.shortcut = { floating: false, displayed: false };
  first.pin(entry, { ...target, surface });
  assert.equal(opens, 0);
  assert.equal(entry.tabId, undefined);
  const second = createPreviewCollections(sidebar, openNative, () => {});
  second.restoreShortcuts('group', 'session');
  const [restored] = second.entries();
  assert.equal(restored.address, entry.address);
  assert.equal(restored.tabId, undefined);
  assert.equal(restored.needsOpen, true);
  assert.equal(opens, 0);

  assert.ok(first.open(entry, 'session', [], undefined, { focus: false, allowEmpty: true }));
  const tab = entry.tabId;
  first.park(entry);
  assert.equal(layout.tabs[tab], undefined);
  assert.equal(first.afterPark(entry, () => assert.fail('synchronous close is already finished')), false);
  assert.equal(entry.stack.tabs[0].surface, surface);
  assert.ok(first.open(entry, 'session', [], undefined, { focus: false, allowEmpty: true }));
  sidebar.closeIn('session', entry.tabId);
  first.sync('group', 'session');
  assert.equal(entry.tabId, undefined);
  assert.equal(entry.stack.tabs[0].surface, surface);
  assert.equal(opens, 2);
});

test('repeated minimize and restore reuse one native preview only while the same folder stays selected', () => {
  const dock = pane('dock', ['folder']);
  const layout = { expanded: true, rootId: 'dock', nodes: { dock }, tabs: { folder: { kind: 'files' } } };
  const inventory = [];
  let opens = 0, closes = 0;
  const sidebar = {
    mounted: { getSnapshot: () => 'session' },
    mountedSurface: () => ({ layout }),
    openTabs: { getSnapshot: () => inventory },
    closeIn(_, id) {
      closes++;
      delete layout.tabs[id];
      inventory.splice(inventory.findIndex(tab => tab.id === id), 1);
      dock.tabs.splice(dock.tabs.indexOf(id), 1);
    },
  };
  const previews = createPreviewCollections(sidebar, (contentId, { kind }) => {
    const id = 'reader' + ++opens;
    dock.tabs.push(id);
    inventory.push(layout.tabs[id] = { id, sessionId: 'session', kind, contentId });
  }, () => {});
  const entry = previews.record('group', 'session', newCollectionAddress());
  const target = normalizePreviewFile({ absolute: 'C:/Test/report.pdf', name: 'report.pdf' });
  assert.ok(previews.open(entry, 'session', [target], undefined, { focus: false }));
  const id = entry.tabId;
  for (let i = 0; i < 100; i++) {
    dock.activeTabId = 'folder';
    assert.ok(previews.retainDocked(entry, dock.id));
    previews.sync('group', 'session');
    assert.equal(previews.isRetained(entry, layout, dock), true);
    assert.equal(entry.dockSelected, false);
    assert.equal(entry.tabId, id);
    entry.dockSelected = true;
    dock.activeTabId = id;
    assert.equal(previews.isRetained(entry, layout, dock), false);
  }
  assert.deepEqual([opens, closes], [1, 0]);
  dock.activeTabId = 'folder';
  assert.ok(previews.retainDocked(entry, dock.id));
  layout.expanded = false;
  assert.equal(previews.isRetained(entry, layout, dock), false);
  assert.equal(previews.retainDocked(entry, dock.id), false);
  layout.expanded = true;
  layout.rootId = 'split';
  assert.equal(previews.retainDocked(entry, dock.id), false);
  layout.rootId = 'dock';
  assert.ok(previews.retainDocked(entry, dock.id));
  dock.activeTabId = 'another';
  layout.tabs.another = { kind: 'files' };
  dock.tabs.push('another');
  assert.equal(previews.isRetained(entry, layout, dock), false);
  previews.park(entry);
  assert.equal(closes, 1);
  assert.equal(entry.tabId, undefined);
});

test('two panes independently retain readers and invalidate them on merge or folder switch', () => {
  const left = { ...pane('dock', ['a','one']), id:'left', activeTabId:'a' };
  const right = { ...pane('dock', ['b','two']), id:'right', activeTabId:'b' };
  const layout = { rootId:'root', expanded:true, nodes:{left,right,root:{kind:'split',children:['left','right']}},
    tabs:{a:{kind:'files'},b:{kind:'files'},one:{kind:PREVIEW_KIND},two:{kind:PREVIEW_KIND}} };
  const sidebar = { mounted:{getSnapshot:()=>'s'}, mountedSurface:()=>({layout}) };
  const previews = createPreviewCollections(sidebar, ()=>assert.fail(), ()=>{});
  const entries = ['one','two'].map(tabId=>({sessionId:'s',tabId,stack:{tabs:[{}]}}));
  const [one,two] = entries;
  for (let i=0; i<100; i++) {
    assert.ok(previews.retainDocked(one, 'left'));
    assert.ok(previews.retainDocked(two, 'right'));
    assert.ok(previews.isRetained(one, layout, left));
    assert.ok(previews.isRetained(two, layout, right));
    previews.forgetDock(one);
    assert.ok(previews.isRetained(two, layout, right));
  }
  assert.ok(previews.retainDocked(one, 'left'));
  left.activeTabId='one';
  assert.ok(!previews.isRetained(one,layout,left));
  assert.ok(previews.isRetained(two,layout,right));
  layout.rootId='right';
  assert.ok(!previews.isRetained(two,layout,right));
});

test('delayed guide insertion cannot cause a loop of open and focus across panes', () => {
  const calls = [];
  const ensure = createPreviewGuideGuard({openTab:(kind,{paneId})=>calls.push([kind,paneId])});
  const layout = {tabs:{x:{kind:PREVIEW_KIND},y:{kind:PREVIEW_KIND}}};
  const entries = ['x','y'].map(tabId=>({tabId,sessionId:'s'}));
  const panes = entries.map(({tabId})=>({id:'pane'+tabId,tabs:[tabId]}));
  for(let i=0;i<100;i++) entries.forEach((e,j)=>ensure(e,layout,panes[j]));
  assert.deepEqual(calls,[['guide','panex'],['guide','paney']]);
  layout.tabs.f = {kind:'files'};
  panes[0].tabs.push('f');
  assert.equal(ensure(entries[0],layout,panes[0]),false);
  panes[0].tabs.pop();
  assert.equal(ensure(entries[0],layout,panes[0]),true);
});

test('100 double-pane cycles keep native tab counts bounded until the split merges', () => {
  const nodes = { root:{kind:'split',children:['left','right']} };
  const tabs = {};
  const layout = { rootId:'root', expanded:true, nodes, tabs };
  const inventory = [];
  let opens = 0, closes = 0;
  const sidebar = {
    mounted:{getSnapshot:()=>'s'}, mountedSurface:()=>({layout}),
    openTabs:{getSnapshot:()=>inventory},
    closeIn(_, id) {
      closes++;
      delete tabs[id];
      inventory.splice(inventory.findIndex(t=>t.id===id), 1);
      for (const pane of Object.values(nodes)) if (pane.tabs) pane.tabs = pane.tabs.filter(t=>t!==id);
    },
  };
  const previews = createPreviewCollections(sidebar, (contentId,{kind,paneId})=>{
    const id = 'preview'+ ++opens;
    inventory.push(tabs[id] = {id,kind,contentId,sessionId:'s'});
    nodes[paneId].tabs.push(id);
  }, ()=>{});
  const pairs = nodes.root.children.map(id=>{
    const folder = id+'-folder';
    tabs[folder] = {kind:'files'};
    const pane = nodes[id] = {id,kind:'pane',host:'dock',tabs:[folder],activeTabId:folder};
    const entry = previews.record('group','s',newCollectionAddress());
    previews.pin(entry,normalizePreviewFile({absolute:'C:/Test/'+id+'.pdf',name:id+'.pdf'}));
    return {pane,folder,entry};
  });
  for(let i=0;i<100;i++) {
    for(const {pane,entry} of pairs) {
      if(!entry.tabId) assert.ok(previews.open(entry,'s',[],pane.id,{focus:false,allowEmpty:true,rebind:true}));
      previews.forgetDock(entry);
      entry.dockSelected=true;
      pane.activeTabId=entry.tabId;
    }
    for(const {pane,entry,folder} of pairs) {
      pane.activeTabId=folder;
      if(!previews.retainDocked(entry,pane.id)) previews.park(entry);
    }
    previews.sync('group','s');
    for(const {pane,entry} of pairs) if(!previews.isRetained(entry,layout,pane)) previews.park(entry);
  }
  assert.deepEqual([opens,closes,inventory.length],[2,0,2]);
  nodes.left.tabs.push(...nodes.right.tabs);
  layout.rootId='left';
  delete nodes.root;
  delete nodes.right;
  for(const {entry} of pairs) if(!previews.isRetained(entry,layout,nodes.left)) previews.park(entry);
  assert.deepEqual([closes,inventory.length],[2,0]);
  assert.equal(previews.entries().length,2);
});

test('a retiring native tab preserves click parity until the host confirms removal',async()=>{
  for(const count of [1,2,3,4]){
    const address=newCollectionAddress();
    const tab={id:'tab',sessionId:'session',contentId:address,kind:PREVIEW_KIND};
    const layout={tabs:{tab},nodes:{}};
    let inventory=[tab];
    const sidebar={
      mounted:{getSnapshot:()=>'session'},
      mountedSurface:()=>({layout}),
      openTabs:{getSnapshot:()=>inventory},
      closeIn(){},
    };
    const records=createPreviewCollections(sidebar,()=>{},()=>{});
    const entry=records.record('group','session',address);
    entry.tabId=tab.id;
    entry.sessionId=tab.sessionId;
    let activated=0;
    records.park(entry);
    for(let i=1;i<=count;i++) assert.ok(records.afterPark(entry,()=>{activated=i;},true));
    inventory=[];
    delete layout.tabs.tab;
    records.sync('group','session');
    await Promise.resolve();
    assert.equal(activated,count%2 ? count : 0);
  }
});
