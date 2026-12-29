import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewFloatDock } from '../src/client/preview-float-dock.js';
import { releaseShortcut } from '../src/ui/preview-shortcut-release.js';
import { installSidebarFade } from '../src/client/sidebar-fade.js';
import { PREVIEW_KIND } from '../src/client/preview-collections.js';
import { explorerCss } from '../src/ui/styles.js';

function rect(left, top, width, height) {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

class Box {
  constructor(bounds) { this.bounds = bounds; }
  isConnected = true;
  style = { removeProperty(key) { delete this[key]; } };
  classList = { add() {} };
  children = [];
  animations = [];
  dispatchEvent() {}
  moveBefore(child) {
    if(child.parentNode) child.parentNode.children=child.parentNode.children.filter(c=>c!==child);
    this.append(child);
  }
  appendChild(child){this.moveBefore(child);}
  append(...nodes) { for(const child of nodes) child.parentNode=this; this.children.push(...nodes); }
  remove() {
    this.isConnected = false;
    if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(c=>c!==this);
  }
  querySelector() { return null; }
  setAttribute(key) { this.flags.add(key); }
  removeAttribute(key) { this.flags.delete(key); }
  addEventListener() {}
  flags = new Set();
  hasAttribute(key) { return this.flags.has(key); }
  toggleAttribute(key, on) { if (on) this.flags.add(key); else this.flags.delete(key); }
  matches() { return false; }
  querySelectorAll() { return []; }
  cloneNode() { return new Box(this.bounds); }
  reads = 0;
  getBoundingClientRect() { this.reads++; return this.bounds; }
  animate(frames, options) {
    const animation = { frames, options: {...options}, currentTime: 100, turns: 0,
      effect: { setKeyframes: keys => { animation.frames = keys; },
        updateTiming: timing => Object.assign(animation.options,timing) },
      play() { this.playState='running'; },
      reverse() { this.turns++; }, cancel() { this.cancelled = true; } };
    this.animations.push(animation);
    return animation;
  }
}

function fixture(t, enabled = true) {
  const frames = new Map();
  let id = 0;
  globalThis.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
  globalThis.cancelAnimationFrame = token => frames.delete(token);
  globalThis.matchMedia = () => ({matches:false});
  globalThis.getComputedStyle = () => ({getPropertyValue:()=>''});
  globalThis.document = {body:new Box(), createElement:()=>new Box()};
  t.after(()=>{
    for (const key of ['requestAnimationFrame','cancelAnimationFrame','matchMedia','document','getComputedStyle']) delete globalThis[key];
  });
  const glyph = new Box(rect(562, 122, 16, 16));
  const button = new Box(rect(556,116,28,28));
  button.querySelector = selector => selector.includes('svg') ? glyph : undefined;
  const panel = new Box(rect(600, 30, 680, 810));
  const strip = new Box(rect(960,30,320,42));
  const pane = new Box(rect(960,30,320,810));
  panel.querySelector = () => strip;
  pane.querySelector = () => strip;
  pane.closest = selector => selector === '[data-sidebar-right-panel]' ? panel : null;
  const page = new Box(rect(960,72,320,768));
  page.closest = () => pane;
  const title = new Box(rect(964,75,148,28));
  const titleGlyph = new Box(rect(970,81,16,16));
  const name = new Box(rect(992,81,106,16));
  name.textContent='Report.docx';
  title.querySelector = selector => selector.includes('svg') ? titleGlyph : name;
  page.querySelector = selector => selector.includes('preview-drag') ? title : null;
  page.matches = selector => selector === '[data-dwe-docked-preview]';
  const host=new Box(page.bounds);
  host.querySelector=()=>page;host.append(page);
  panel.append(host);
  const slot=new Box(page.bounds);
  slot.closest=()=>pane;
  const entry = {host,previewSlot:slot,window:{shortcutOrder:1}};
  const dock = createPreviewFloatDock({motionEnabled:()=>enabled,
    showFolder(item) {
      item.shown = (item.shown ?? 0) + 1;
      return () => { item.hidden = (item.hidden ?? 0) + 1; };
    },
  });
  dock.setShortcutSlot(entry,{querySelector:()=>button});
  const tick = () => {
    const pending = [...frames.values()];frames.clear();
    pending.forEach(fn=>fn(performance.now()));
  };
  return {dock,button,strip,panel,page,entry,tick,frames};
}

test('a new float still gets the manual release handoff', t => {
  const { button } = fixture(t);
  const target = {bounds:rect(600,72,680,768), floating:true};
  const cancel = releaseShortcut({dispose() {}}, button, {mode:'window', x:600, y:72},
    {x:0, y:0}, () => true, () => target, () => target, () => {});
  const stage = document.body.children.at(-1);
  assert.equal(stage.children[0].style.height, '768px');
  assert.ok(stage.children[0].animations[0].frames.length > 12);
  cancel();
  assert.ok(!stage.isConnected);
});

test('the plugin motion switch preserves drag feedback and a pending drop, while session teardown cancels it',()=>{
  const dock = createPreviewFloatDock({motionEnabled:()=>false});
  let cancelled=0;
  dock.startShortcutRelease(()=>()=>cancelled++);
  dock.stopMotion();
  assert.equal(cancelled,0);
  dock.clearShortcutFlights();
  assert.equal(cancelled,1);
  assert.doesNotMatch(explorerCss,/data-dwe-motion-off[^{}]*\.(?:dwe-drop-|dwe-float-dock-drag|dwe-shortcut-drop-label)/);
  assert.match(explorerCss,/\.dwe-drop-card\s*\{\s*animation: dwe-drop-card-in/);
  assert.match(explorerCss,/preview-add-shortcut"\]\s*\{\s*transition: opacity 150ms ease-out, background-color 120ms ease-out/);
});

test('the header paints its own light or dark tint before any child layers, and closing suppresses loading', () => {
  const bar = explorerCss.match(/:is\(\.dwe-head, \.dwe-preview-bar\) \{([^}]+)\}/)[1];
  assert.match(bar, /--dwe-header-rgb: 255 255 255/);
  assert.match(bar, /background-color: rgb\(var\(--dwe-header-rgb\) \/ 40%\)/);
  assert.doesNotMatch(bar, /background-image|opacity:/);
  assert.match(explorerCss, /body\[data-ds-dark-theme\] :is\(\.dwe-head, \.dwe-preview-bar\) \{[^}]*--dwe-header-rgb: 21 21 23/);
  assert.ok(!explorerCss.includes('[data-dwe-retracting] .dwe-preview-loading-cover { display: none'));
  assert.ok(explorerCss.includes('.dwe-preview-loading-cover.dwe-snap-cover'));
  assert.match(explorerCss, /\.dwe-preview-loading-cover\[data-ready\] \{ transition: opacity 180ms/);
});

test('only search keeps two-button gutters and the round preview toggle floats above the normal footer', () => {
  assert.doesNotMatch(explorerCss, /\.dwe-search[^{}]*:focus[^{}]*\{[^}]*--dwe-blue/);
  assert.match(explorerCss, /\.dwe-search \{[^}]*background: var\(--dwe-tint\)/);
  assert.match(explorerCss, /\.dwe-search-pages \{[^}]*margin-inline-end: auto/);
  assert.match(explorerCss, /\.dwe-status-bar \{[^}]*min-height:[^}]*flex: none; display: flex/);
  assert.match(explorerCss, /\.dwe-folder-content > button\.dwe-tool\[data-dwe-tool="preview"\] \{[^}]*position: absolute;[^}]*bottom: var\(--dwe-zoom-inset\);[^}]*border-radius: 50% !important; corner-shape: round !important/);
  assert.match(explorerCss, /\.dwe-list \{[^}]*scroll-padding-bottom:/);
  assert.match(explorerCss, /\.dwe-list \{[^}]*--dwe-file-gutter: 24px/);
  assert.match(explorerCss, /\.dwe-list > \.dwe-entries\[data-dwe-search-results\] \{ padding-inline: min\(calc\(2 \* var\(--dwe-tool-size\)\), 20%\)/);
  const uses = explorerCss.split('}').filter(rule => rule.includes('var(--dwe-file-gutter)'));
  assert.equal(uses.length, 1);
  assert.match(uses[0], /\.dwe-list > :is\(\.dwe-head, \.dwe-entries, \.dwe-new-folder\)/);
});


test('reader updates do not rescan the dock or fade the parent tab, ordinary tabs still fade', t => {
  fixture(t);
  let observe, scans = 0;
  const saved = { CSS: globalThis.CSS, MutationObserver: globalThis.MutationObserver };
  globalThis.CSS = {escape: id => id};
  globalThis.MutationObserver = class {
    constructor(callback) { observe = callback; }
    observe() {}
    disconnect() {}
  };
  t.after(() => { for (const [key,value] of Object.entries(saved)) {
    if (value === undefined) delete globalThis[key]; else globalThis[key]=value;
  } });
  const panel = new Box();
  panel.querySelector = () => panel;
  panel.contains = () => true;
  panel.closest = () => null;
  document.querySelector = () => { scans++; return panel; };
  const pane = {kind:'pane',host:'dock',id:'a',activeTabId:'files'};
  const layout = {expanded:true,nodes:{a:pane},tabs:{files:{},reader:{kind:PREVIEW_KIND},other:{}}};
  const stop = installSidebarFade({mounted:{getSnapshot:()=>'session',subscribe:()=>()=>{}},mountedSurface:()=>({layout})});
  pane.activeTabId = 'reader';
  observe([{target:panel}]);
  const before = scans;
  const target = {closest:selector => selector.includes('.dwe-preview-surface') ? panel : null};
  for(let i=0;i<1000;i++) observe([{target}]);
  assert.equal(scans,before);
  pane.activeTabId='files';
  observe([{target:panel}]);
  assert.equal(panel.animations.length,0);
  pane.activeTabId='other';
  observe([{target:panel}]);
  assert.equal(panel.animations.length,1);
  stop();
  assert.ok(panel.animations[0].cancelled);
});

test('only inline Office scrolls under the frosted header, keeping standalone controls below it',()=>{
  const selectors=explorerCss.split('--dwe-preview-top-inset: var(--dwe-preview-bar-height)')[0].split('}').at(-1);
  const start=selectors.indexOf('.dwe-preview-pane-host ');
  const common=selectors.indexOf('),\n.dwe-preview-bar + .dwe-preview-body:has(');
  assert.ok(start>=0&&common>start);
  assert.ok(selectors.slice(start,common).includes('.dwe-office-preview'));
  assert.ok(!selectors.slice(common).includes('.dwe-office-preview'));
  assert.ok(selectors.slice(common).includes('.dwe-pdf-scroll'));
  assert.ok(!explorerCss.includes('.dwe-office-preview[data-dwe-outline]'));
  assert.ok(explorerCss.includes('.dwe-preview-body:has(.dwe-preview-media-action)'));
});

test('double-click uses one centered scale and opacity track for both sizes, replacing a minimized restore',t=>{
  const {dock,entry,button,page,tick}=fixture(t);
  const saved=globalThis.window;
  globalThis.window=new Box();
  t.after(()=>{if(saved)globalThis.window=saved;else delete globalThis.window;});
  const service=createPreviewFloatDock({motionEnabled:()=>true,focus(){},persist(){}});
  entry.target={floating:true};
  const floating=new Box(page.bounds);
  service.setShortcutSlot(entry,button);
  const disconnect=service.connect(entry,floating);
  service.minimize(entry);tick();floating.animations.at(-1).onfinish();tick();
  service.restore(entry);
  const flight=floating.animations.at(-1);
  for(const max of [false,true]){
    service.maximize(entry,max);
    service.animateFileOpen(entry);
    const effect=floating.animations.at(-1);
    assert.ok(flight.cancelled);
    assert.deepEqual(effect.frames,[{opacity:0,scale:'.92'},{opacity:1,scale:'1'}]);
    assert.equal(effect.options.duration,200);
    assert.equal(effect.options.fill,'backwards');
    service.fileOpenMounted(entry);
    assert.equal(floating.animations.at(-1),effect);
    if(!max) effect.onfinish();
    else {service.stopMotion();assert.ok(effect.cancelled);}
  }
  service.fileOpenUnmounted(entry,floating);
  disconnect();dock.clearShortcutFlights();
});

test('the float service no longer offers a sidebar reader', t => {
  const { dock } = fixture(t);
  for (const method of ['expandSidebarShortcut','dropSidebarShortcut','sidebarReaderMounted','toggleSidebarReader','retractPreviewToShortcut']) {
    assert.equal(dock[method], undefined);
  }
  dock.clearShortcutFlights();
});

test('close artwork cannot mask DockKit add, split or strip controls',()=>{
  const mask=explorerCss.match(/([^{}]+)\{[^{}]*mask: url\("data:image\/svg\+xml,[^{}]*\}/);
  assert.ok(mask);
  assert.doesNotMatch(mask[1],/data-dockkit-(add-tab|split-button|strip-chrome)/);
  assert.match(mask[1],/data-dockkit-tab-close/);
  assert.doesNotMatch(mask[1],/data-dockkit-float-close/);
  assert.match(explorerCss,/\[data-dockkit-add-tab\][^{}]*\{\s*border-radius:/);
});

test('preview windows keep the native close glyph and its size',()=>{
  assert.doesNotMatch(explorerCss,/\[data-dockkit-float-close\] svg\s*\{/);
});
