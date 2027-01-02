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

test('the live portal, title and document move together, with no separate icon or page animation', t => {
  const {dock, button, entry, panel, page, frames} = fixture(t);
  let opened=0, parked=0;
  assert.ok(dock.expandSidebarShortcut(entry, button, panel, () => opened++));
  const host=entry.host;
  assert.equal(document.body.children[0],host);
  assert.equal(host.children[0],page);
  assert.equal(host.children.length,1);
  assert.equal(page.animations.length,0);
  const launch=host.animations[0];
  assert.equal(opened,1);
  assert.equal(host.style.left,'960px');
  assert.equal(host.style.top,'72px');
  assert.equal(host.style.width,'320px');
  assert.equal(host.style.height,'768px');
  assert.deepEqual(launch.frames,[
    {transformOrigin:'0px 0px',transform:'translate3d(-404px, 44px, 0) scale(0.0875, '+28/768+')'},
    {transformOrigin:'0px 0px',transform:'translate3d(0px, 0px, 0) scale(1, 1)'},
  ]);
  assert.equal(page.reads,1);
  assert.equal(dock.getWindowSnapshot(),0);
  assert.equal(frames.size,0);
  assert.equal(dock.shortcutFlightState(entry),'opening');
  launch.onfinish();
  assert.ok(launch.cancelled);
  assert.equal(host.parentNode,entry.previewSlot);
  assert.equal(document.body.children.length,0);
  assert.equal(page.flags.size,0);
  dock.retractPreviewToShortcut(entry,()=>parked++);
  assert.equal(parked,0);
  assert.ok(page.hasAttribute('data-dwe-retracting'));
  assert.equal(document.body.children[0],host);
  assert.deepEqual(host.animations[1].frames,[{...launch.frames[1],opacity:1},{...launch.frames[0],opacity:0}]);
  assert.equal(page.reads,2);
  host.animations[1].onfinish();
  assert.equal(parked,1);
  assert.equal(page.flags.size,0);
  assert.equal(document.body.children.length,0);
  assert.equal(dock.shortcutFlightState(entry),undefined);
});

test('lower split retracts from its own bounds without measuring the other pane', t => {
  const {dock, entry, page} = fixture(t);
  page.bounds = rect(600,462,680,378);
  dock.retractPreviewToShortcut(entry, () => {});
  const keys=entry.host.animations[0].frames;
  assert.equal(keys[0].transform,'translate3d(0px, 0px, 0) scale(1, 1)');
  assert.equal(entry.host.style.height,'378px');
  assert.equal(entry.host.style.top,'462px');
  assert.equal(keys[1].transform,'translate3d(-44px, -346px, 0) scale('+28/680+', '+28/378+')');
  dock.clearShortcutFlights();
});

test('click reveals the reader while only a pointer release uses the spring', t => {
  const { dock, entry, button, panel, page } = fixture(t);
  dock.expandSidebarShortcut(entry, button, panel, () => {});
  const target = page.bounds;
  dock.dropSidebarShortcut(entry, button, target, {x:(940-570)/480, y:(456-130)/480}, () => true);
  const click=entry.host.animations[0],drag=page.animations[0];
  assert.ok(click.frames[0].transform);
  assert.equal(drag.frames.at(-1).transform,'translate3d(0px, 0px, 0) scale(1, 1)');
  assert.ok(drag.options.duration > click.options.duration);
  assert.ok(click.frames.length < drag.frames.length);
  assert.ok(click.cancelled);
  assert.equal(document.body.children.length, 0);
  dock.stopMotion();
  assert.ok(!drag.cancelled);
  dock.clearShortcutFlights();
  assert.ok(drag.cancelled);
});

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

test('deferred attachment starts once before paint, cancellation blocks stale mount and uses the final layout', t => {
  const {dock,button,entry,page,strip,panel} = fixture(t);
  let opened = 0;
  const start = () => dock.expandSidebarShortcut(entry,button,panel,() => opened++);
  page.isConnected = false;
  start();
  dock.cancelShortcutFlight(entry);
  page.isConnected = true;
  dock.sidebarReaderMounted(entry);
  assert.equal(entry.host.animations.length, 0);
  page.isConnected = false;
  strip.bounds = rect(600,30,680,54);
  page.bounds = rect(960,84,320,756);
  start();
  page.isConnected = true;
  dock.sidebarReaderMounted(entry);
  dock.sidebarReaderMounted(entry);
  assert.equal(entry.host.animations.length, 1);
  const target=document.body.children[0].animations[0].frames[1];
  assert.equal(strip.reads,0);
  assert.equal(document.body.children[0].style.height,'756px');
  assert.equal(target.transform,'translate3d(0px, 0px, 0) scale(1, 1)');
  dock.clearShortcutFlights();
  assert.ok(entry.host.animations[0].cancelled);
  assert.equal(opened, 2);
});

test('click motion opt-out lets the caller open directly and never creates a stage', t => {
  const {dock,button,entry,panel} = fixture(t, false);
  assert.equal(dock.expandSidebarShortcut(entry,button,panel,() => assert.fail()), false);
  let parked = false;
  dock.retractPreviewToShortcut(entry, () => { parked = true; });
  assert.ok(parked);
  assert.equal(document.body.children.length, 0);
});

test('teardown cancels pending handoffs, disabling motion commits the current request once', t => {
  const {dock,entry,button,panel,tick,page}=fixture(t);
  let opens=0, parks=0;
  dock.expandSidebarShortcut(entry,button,panel,()=>opens++);
  const stale=entry.host.animations[0];
  dock.clearShortcutFlights();
  stale.onfinish();
  assert.equal(opens,1);
  dock.expandSidebarShortcut(entry,button,panel,()=>opens++);
  dock.stopMotion();
  assert.equal(opens,2);
  dock.setShortcutSlot(entry,null);
  dock.retractPreviewToShortcut(entry,()=>parks++);
  dock.clearShortcutFlights();
  tick();
  assert.equal(parks,0);
  dock.retractPreviewToShortcut(entry,()=>parks++);
  tick();
  assert.equal(parks,0);
  dock.stopMotion();
  assert.equal(parks,1);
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
  assert.match(explorerCss,/\.dwe-inline-file > \.dwe-preview-float-controls\s*\{\s*transition: width 150ms ease-out, opacity 150ms ease-out/);
});

test('a connected page in the parking area waits until its actual sidebar mount', t => {
  const {dock, button, entry, panel, page} = fixture(t);
  entry.host.closest = () => ({});
  dock.dropSidebarShortcut(entry, button, panel.bounds, {x:0,y:1}, () => true);
  assert.equal(page.animations.length, 0);
  entry.host.closest = () => null;
  dock.sidebarReaderMounted(entry);
  assert.equal(page.animations.length, 1);
  dock.clearShortcutFlights();
});

test('the header paints its own solid theme background before any child layers, and closing suppresses loading', () => {
  const bar = explorerCss.match(/:is\(\.dwe-head, \.dwe-preview-bar\) \{([^}]+)\}/)[1];
  assert.match(bar, /background-color: var\(--dwe-tool-background, #fff\)/);
  assert.doesNotMatch(bar, /background-image|opacity:|backdrop-filter/);
  assert.match(explorerCss, /body\[data-ds-dark-theme\] :is\(\.dwe-head, \.dwe-preview-bar\) \{[^}]*background-color: var\(--dwe-tool-background, #151517\)/);
  assert.doesNotMatch(explorerCss, /\.dwe-header-blur|--dwe-header-rgb/);
  assert.ok(!explorerCss.includes('[data-dwe-retracting] .dwe-preview-loading-cover { display: none'));
  assert.ok(explorerCss.includes('.dwe-preview-loading-cover.dwe-sidebar-loading-cover'));
  assert.match(explorerCss, /\.dwe-preview-loading-cover\[data-ready\] \{ transition: opacity 180ms/);
});

test('only search keeps two-button gutters and the footer leaves spare space after pagination', () => {
  assert.doesNotMatch(explorerCss, /\.dwe-search[^{}]*:focus[^{}]*\{[^}]*--dwe-blue/);
  assert.match(explorerCss, /\.dwe-search \{[^}]*background: var\(--dwe-tint\)/);
  assert.match(explorerCss, /\.dwe-search-pages \{[^}]*margin-inline-end: auto/);
  assert.match(explorerCss, /:has\(\.dwe-search-pages\) \.dwe-status \{ flex: 0 1 auto; margin-inline-end: 0/);
  assert.match(explorerCss, /\.dwe-list \{[^}]*--dwe-file-gutter: 24px/);
  assert.match(explorerCss, /\.dwe-list > \.dwe-entries\[data-dwe-search-results\] \{ padding-inline: min\(calc\(2 \* var\(--dwe-tool-size\)\), 20%\)/);
  const uses = explorerCss.split('}').filter(rule => rule.includes('var(--dwe-file-gutter)'));
  assert.equal(uses.length, 1);
  assert.match(uses[0], /\.dwe-list > :is\(\.dwe-head, \.dwe-entries, \.dwe-new-folder\)/);
});


test('warm and cold readers share a fast start in both directions and keep the same host on arrival',t=>{
  const {dock,button,entry,panel,page}=fixture(t);
  const samples=[];
  for (const ready of [false,true]){
    entry.stack={active:1,tabs:[{id:1,surface:{ready}}]};
    let opens=0,parks=0;
    dock.expandSidebarShortcut(entry,button,panel,()=>{opens++;entry.previewSlot=panel;});
    assert.equal(opens,1);
    const launch=entry.host.animations.at(-1);
    launch.onfinish(); launch.onfinish();
    assert.equal(opens,1);
    assert.equal(entry.host.parentNode,panel);
    dock.retractPreviewToShortcut(entry,()=>parks++);
    const exit=entry.host.animations.at(-1);
    assert.equal(parks,0);
    for(const track of [launch,exit]){
      assert.equal(track.options.duration,200);
      assert.equal(track.options.easing,'cubic-bezier(.18, .75, .28, 1)');
      assert.equal(track.frames.length,2);
      assert.equal(document.body.children.length,1);
    }
    samples.push([launch.frames,exit.frames]);
    exit.onfinish();
    assert.equal(parks,1);
    assert.equal(entry.host.parentNode,panel);
  }
  assert.deepEqual(...samples);
});

test('repeated reversals preserve the same timeline and never insert a second screen',t=>{
  const {dock,entry,button,page,panel}=fixture(t);
  let opens=0,parks=0;
  function open(){opens++;entry.previewSlot=panel;dock.sidebarReaderMounted(entry);}
  function park(){parks++;}
  dock.expandSidebarShortcut(entry,button,panel,open);
  const animation=entry.host.animations[0];
  for(let i=0;i<3;i++){
    assert.ok(dock.toggleSidebarReader(entry,park));
    assert.equal(page.flags.has('data-dwe-retracting'),i%2===0);
    assert.equal(entry.host.animations.length,1);
    assert.equal(document.body.children.length,1);
  }
  assert.equal(animation.turns,3);
  animation.onfinish();
  assert.equal(entry.host.parentNode,panel);
  assert.deepEqual([opens,parks,entry.shown,entry.hidden],[1,1,1,1]);
});

test('first-frame reversal cannot jump to full screen',t=>{
  const {dock,entry,button,panel,page}=fixture(t);
  let parks=0;
  dock.expandSidebarShortcut(entry,button,panel,()=>true);
  const anim=entry.host.animations[0];
  anim.currentTime=0;
  let played=0;
  anim.effect.getComputedTiming=()=>({progress:0});
  anim.effect.updateTiming=()=>{};
  anim.play=()=>played++;
  const start=anim.frames[0].transform;
  dock.toggleSidebarReader(entry,()=>parks++);
  assert.equal(anim.turns,0);
  assert.equal(played,1);
  assert.equal(anim.frames[0].transform,start);
  assert.equal(anim.frames[1].transform,start);
  assert.equal(parks,0);
  dock.toggleSidebarReader(entry,()=>parks++);
  assert.equal(played,2);
  assert.equal(anim.frames[0].transform,start);
  assert.notEqual(anim.frames[1].transform,start);
  anim.onfinish();
  assert.equal(parks,0);
});

test('reopening a closing reader returns the same host to its original slot without switching tabs',t=>{
  const {dock,entry,page,panel}=fixture(t);
  let parks=0;
  entry.previewSlot=panel;
  dock.retractPreviewToShortcut(entry,()=>parks++);
  assert.ok(dock.toggleSidebarReader(entry,()=>parks++));
  const anim=entry.host.animations[0];
  assert.equal(anim.turns,1);
  anim.onfinish();anim.onfinish();
  assert.deepEqual([parks,entry.shown,entry.hidden],[0,1,1]);
  assert.equal(entry.host.parentNode,panel);
});

test('a pending shortcut slot suppresses loading on the first closing frame',t=>{
  const {dock,entry,page,button,tick}=fixture(t);
  dock.setShortcutSlot(entry,null);
  dock.retractPreviewToShortcut(entry,()=>{});
  assert.equal(dock.sidebarReaderState(entry),'retracting');
  assert.ok(page.flags.has('data-dwe-retracting'));
  dock.setShortcutSlot(entry,{querySelector:()=>button});
  tick();
  assert.ok(page.flags.has('data-dwe-retracting'));
  entry.host.animations[0].onfinish();
  assert.equal(dock.sidebarReaderState(entry),undefined);
});

test('closing at any point keeps the same timeline until the final park',t=>{
  const {dock,entry,button,panel,page}=fixture(t);
  for(const ms of [1,8,16,32,60,75,92,111,119,130,180,195,199]){
    let parks=0;
    dock.expandSidebarShortcut(entry,button,panel,()=>true);
    const anim=entry.host.animations.at(-1);
    anim.currentTime=ms;
    dock.retractPreviewToShortcut(entry,()=>parks++);
    assert.equal(entry.host.animations.at(-1),anim);
    assert.equal(anim.currentTime,ms);
    assert.equal(parks,0);
    assert.equal(dock.sidebarReaderState(entry),'retracting');
    anim.onfinish();
    assert.equal(parks,1);
    assert.equal(0,document.body.children.length);
  }
});

test('late content cannot replace the first cover with a white frame during a reversal',t=>{
  const {dock,entry,page,panel,button}=fixture(t);
  const open=()=>{entry.previewSlot=panel;dock.sidebarReaderMounted(entry);};
  dock.expandSidebarShortcut(entry,button,panel,open);
  dock.toggleSidebarReader(entry,()=>{});
  assert.ok(page.flags.has('data-dwe-exit-empty'));
  page.toggleAttribute('data-dwe-reader-ready',true);
  assert.ok(page.flags.has('data-dwe-exit-empty'));
  dock.toggleSidebarReader(entry,()=>{});
  assert.ok(!page.flags.has('data-dwe-exit-empty'));
  dock.toggleSidebarReader(entry,()=>{});
  assert.ok(!page.flags.has('data-dwe-exit-empty'));
  entry.host.animations[0].onfinish();
  assert.deepEqual([...page.flags],['data-dwe-reader-ready']);
});

test('sidebar and float use identical bounds transforms and easing at their respective durations', t => {
  const { dock, button, entry, panel, page, tick } = fixture(t);
  page.bounds = rect(600, 72, 680, 768);
  dock.expandSidebarShortcut(entry, button, panel, () => true);
  entry.host.animations[0].onfinish();
  dock.retractPreviewToShortcut(entry, () => {});
  entry.host.animations[1].onfinish();

  const saved = globalThis.window;
  globalThis.window = new Box();
  t.after(() => { if (saved) globalThis.window = saved; else delete globalThis.window; });
  const floating = new Box(page.bounds);
  floating.querySelector = () => null;
  const item = { window: {} };
  const windows = createPreviewFloatDock({ motionEnabled: () => true, focus() {}, persist() {} });
  windows.setShortcutSlot(item, button);
  const disconnect = windows.connect(item, floating);
  windows.minimize(item);
  tick();
  floating.animations[0].onfinish();
  tick();
  windows.restore(item);
  for (const [sidebar, small] of [[entry.host.animations[0], floating.animations[1]], [entry.host.animations[1], floating.animations[0]]]) {
    assert.deepEqual(sidebar.frames.map(f=>f.transform),small.frames.map(f=>f.transform));
    assert.ok(sidebar.frames.every(frame=>!frame.clipPath));
    assert.ok(small.frames.every(frame => frame.transform && !frame.clipPath));
    assert.equal(small.options.duration, 260);
    assert.deepEqual(sidebar.options, { ...small.options, duration: 200 });
  }
  disconnect();
});

test('an interruption starts at the eased visual position even after multiple reversals', t => {
  const {dock, entry, button, page, panel} = fixture(t);
  const open = () => { entry.previewSlot = panel; dock.sidebarReaderMounted(entry); };
  dock.expandSidebarShortcut(entry, button, 'left', open);
  const anim = entry.host.animations[0];
  let progress = .75;
  anim.effect.getComputedTiming = () => ({progress});
  anim.effect.updateTiming = options => Object.assign(anim.options, options);
  anim.play = () => { anim.playState = 'running'; };
  dock.toggleSidebarReader(entry, () => {});
  const windowTrack=document.body.children[0].animations[0];
  assert.equal(windowTrack,anim);
  assert.equal(anim.frames[0].transform,'translate3d(-101px, 11px, 0) scale('+247/320+', '+583/768+')');
  assert.ok(anim.options.duration < 200);
  const halfway = anim.frames[0].transform;
  progress = 0;
  dock.toggleSidebarReader(entry, () => {});
  assert.equal(anim.frames[0].transform, halfway);
  assert.equal(anim.options.duration, 100);
  anim.onfinish(); // queued from a previous direction
  assert.equal(dock.sidebarReaderState(entry), 'opening');
  progress = .5;
  dock.toggleSidebarReader(entry, () => {});
  assert.equal(anim.frames[0].transform,'translate3d(-50.5px, 5.5px, 0) scale('+283.5/320+', '+675.5/768+')');
  assert.equal(windowTrack.options.duration,anim.options.duration);
  assert.equal(page.reads, 1);
  assert.equal(entry.host.animations.length, 1);
  anim.playState = 'finished';
  anim.onfinish();
  assert.equal(page.flags.size, 0);
});

test('split panes run independently and a replacement cancels only its own pane', t => {
  const {dock, entry, page, button} = fixture(t);
  const make = id => {
    const reader = new Box(rect(600,72,320,768));
    const host=new Box(reader.bounds);host.querySelector=()=>reader;host.append(reader);
    return {host, target:{paneId:id}, reader};
  };
  const left = make('left');
  const next = make('left');
  entry.target = {paneId:'right'};
  dock.expandSidebarShortcut(left, button, 'left', ()=>true);
  dock.expandSidebarShortcut(entry, button, 'right', ()=>true);
  const a = left.host.animations[0], b = entry.host.animations[0];
  assert.ok(!a.cancelled && !b.cancelled);
  dock.toggleSidebarReader(entry, ()=>{});
  dock.expandSidebarShortcut(next, button, 'left', ()=>true);
  assert.ok(a.cancelled && !b.cancelled);
  a.onfinish();
  assert.equal(dock.sidebarReaderState(next), 'opening');
  assert.equal(dock.sidebarReaderState(entry), 'retracting');
  dock.clearShortcutFlights();
  assert.ok(b.cancelled && next.host.animations[0].cancelled);
  assert.equal(page.flags.size + left.reader.flags.size + next.reader.flags.size, 0);
});

test('reader updates do not rescan the dock or fade the parent tab, ordinary tabs still fade', t => {
  fixture(t);
  let observe, scans = 0;
  const saved = { CSS: globalThis.CSS, MutationObserver: globalThis.MutationObserver };
  globalThis.CSS = {escape: id => id};
  globalThis.MutationObserver = class {
    constructor(callback) { observe ??= callback; }
    observe() {}
    disconnect() {}
  };
  t.after(() => { for (const [key,value] of Object.entries(saved)) {
    if (value === undefined) delete globalThis[key]; else globalThis[key]=value;
  } });
  const panel = new Box();
  panel.dataset = { sidebarRightSession: 'session' };
  panel.querySelector = () => panel;
  panel.contains = () => true;
  panel.closest = () => null;
  document.querySelector = selector => {
    if (selector !== '[data-rightbar-col]') scans++;
    return panel;
  };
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
  assert.equal(scans, 1, 'reuse the connected panel throughout the same session');
  assert.equal(panel.animations.length,1);
  stop();
  assert.ok(panel.animations[0].cancelled);
});

test('detached reader without finish or cancel events is released by its own deadline', t => {
  const { dock, page, entry, button } = fixture(t);
  const saved = { setTimeout, clearTimeout };
  const pending = new Map();
  let next = 0;
  globalThis.setTimeout = fn => { pending.set(++next, fn); return next; };
  globalThis.clearTimeout = id => pending.delete(id);
  try {
    dock.expandSidebarShortcut(entry, button, 'left', ()=>true);
    const old = pending.get(next);
    dock.toggleSidebarReader(entry, ()=>{});
    assert.equal(pending.size,1);
    assert.notEqual(pending.get(next), old);
    old();
    assert.equal(dock.sidebarReaderState(entry), 'retracting');
    pending.get(next)();
    assert.equal(dock.sidebarReaderState(entry),undefined);
    assert.equal(page.flags.size,0);
    assert.equal(pending.size,0);
  } finally { Object.assign(globalThis,saved); }
});

test('split layout can become measurable several frames after activation, including rapid input', t => {
  const {dock,entry,button,page,tick,frames}=fixture(t);
  const bounds=page.bounds;
  page.bounds=rect(0,0,0,0);
  let opens=0,parks=0;
  dock.expandSidebarShortcut(entry,button,'left',()=>opens++);
  const click=()=>assert.ok(dock.toggleSidebarReader(entry,()=>parks++));
  for(let i=0;i<12;i++){ click(); tick(); }
  assert.equal(frames.size,1);
  assert.equal(entry.host.animations.length,0);
  page.bounds=bounds;
  tick();
  assert.equal(frames.size,0);
  assert.equal(entry.host.animations.length,1);
  const reads=page.reads;
  for(let i=0;i<31;i++) click();
  assert.equal(page.reads,reads);
  assert.deepEqual([opens,parks,entry.shown,entry.hidden],[1,0,1,undefined]);
  const anim=entry.host.animations[0];
  assert.equal(anim.turns,31);
  anim.onfinish();
  anim.oncancel();
  assert.deepEqual([opens,parks,entry.shown,entry.hidden],[1,1,1,1]);
  tick();tick(); // Let the final strip state paint before restoring CSS transitions.
  assert.equal(frames.size,0);
  assert.equal(page.flags.size,0);
});

test('pending close before mount never flashes a full reader or loses the last click', t => {
  const {dock,entry,button,page,tick,frames}=fixture(t);
  page.isConnected=false;
  let parks=0;
  dock.expandSidebarShortcut(entry,button,'right',()=>true);
  dock.toggleSidebarReader(entry,()=>parks++);
  tick();
  page.isConnected=true;
  tick();
  assert.equal(entry.host.animations.length,0);
  assert.equal(parks,1);
  assert.equal(frames.size,0);
  assert.equal(dock.shortcutFlightState(entry),undefined);
});

test('reopening before shortcut mount cancels the wait without parking',t=>{
  const {dock,entry,page,tick,frames}=fixture(t);
  dock.setShortcutSlot(entry,null);
  dock.retractPreviewToShortcut(entry,()=>assert.fail());
  tick();
  assert.ok(dock.toggleSidebarReader(entry,()=>assert.fail()));
  tick();
  assert.equal(frames.size,0);
  assert.equal(page.flags.size,0);
  assert.equal(entry.host.animations.length,0);
});

test('inline controls float over the full scroll surface and only media skips its top inset',()=>{
  assert.match(explorerCss,/\.dwe-preview-pane-host > \.dwe-preview > header\.dwe-preview-bar \{[^}]*background: transparent; pointer-events: none/);
  assert.match(explorerCss,/\.dwe-preview-pane-host > \.dwe-preview > \.dwe-preview-body \{[^}]*margin-block-start: calc\(-1 \* var\(--dwe-preview-bar-height\)\)/);
  assert.match(explorerCss,/\.dwe-preview-body:has\(\.dwe-image-scroll, \.dwe-video-viewport\) \{\s*--dwe-preview-top-inset: 0px/);
  assert.match(explorerCss,/\.dwe-preview-body:has\(\.dwe-preview-media-action\) \{ --dwe-extra-slot:/);
  assert.ok(!explorerCss.includes('[data-dwe-outline]'));
});

test('the window survives missing title and shortcut artwork, and cleans up on cancellation',t=>{
  const {dock,entry,page,button}=fixture(t);
  page.querySelector=button.querySelector=()=>null;
  dock.expandSidebarShortcut(entry,button,'left',()=>true);
  const overlay=document.body.children[0];
  assert.equal(overlay.style.width,'320px');
  assert.ok(!page.hasAttribute('data-dwe-flying-title'));
  dock.toggleSidebarReader(entry,()=>assert.fail());
  dock.toggleSidebarReader(entry,()=>assert.fail());
  assert.equal(document.body.children[0],overlay);
  dock.clearShortcutFlights();
  assert.equal(overlay.parentNode,entry.previewSlot);
  assert.ok(overlay.animations[0].cancelled);
  assert.equal(page.flags.size,0);
});

test('window starts before activation, a late page joins without restarting and the strip follows elapsed time', async t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  let opens=0, prepared=0, released=0;
  entry.stack={active:1,tabs:[{id:1,file:{name:'Report.docx'}}]};
  page.isConnected=false;
  dock.expandSidebarShortcut(entry,button,'left',()=>{opens++;},()=>({bounds:page.bounds,strip}),
    ()=>{prepared++;return {finish(){released++;}};});
  const overlay=document.body.children[0], master=overlay.animations[0], tint=strip.animations[0];
  assert.deepEqual([opens,prepared,released],[0,0,0]);
  assert.equal(tint.options.pseudoElement,'::after');
  assert.equal(tint.options.easing,'linear');
  assert.deepEqual(tint.frames,[{opacity:0},{opacity:1}]);
  assert.equal(master.options.duration,200);
  assert.equal(master.frames.at(-1).transform,'translate3d(0px, 0px, 0) scale(1, 1)');
  tick();
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.deepEqual([opens,prepared,released],[1,1,0]);
  master.currentTime=83;
  page.isConnected=true;
  tick();
  assert.equal(entry.host.animations[0].currentTime,83);
  assert.equal(overlay.animations.length,1);
  master.effect.getComputedTiming=()=>({progress:.85});
  assert.equal(page.animations.length,0);
  tint.effect.getComputedTiming=()=>({progress:.415});
  dock.toggleSidebarReader(entry,()=>assert.fail());
  assert.deepEqual(tint.frames,[{opacity:.415},{opacity:0}]);
  assert.equal(overlay.animations[0].frames.at(-1).opacity,0);
  assert.equal(master.frames[0].opacity,1);
  assert.equal(master.frames[1].opacity,0);
  master.effect.getComputedTiming=()=>({progress:.25});
  tint.effect.getComputedTiming=()=>({progress:.2});
  dock.toggleSidebarReader(entry,()=>assert.fail());
  assert.ok(Math.abs(tint.frames[0].opacity-.332)<.0001);
  assert.equal(tint.frames[1].opacity,1);
  master.playState='finished';
  master.onfinish();master.onfinish();
  assert.deepEqual([opens,prepared,released],[1,1,1]);
  assert.ok(tint.cancelled&&master.cancelled);
  assert.equal(document.body.children.length,0);
});

test('a second click before the first native commit still animates out without opening the file',t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  dock.expandSidebarShortcut(entry,button,'left',()=>assert.fail(),()=>({bounds:page.bounds,strip}),()=>assert.fail());
  const master=document.body.children[0].animations[0];
  master.effect.getComputedTiming=()=>({progress:.18});
  dock.toggleSidebarReader(entry,()=>assert.fail());
  assert.equal(master.frames.at(-1).opacity,0);
  master.playState='finished';master.onfinish();tick();
  assert.equal(page.animations.length,0);
  assert.equal(document.body.children.length,0);
  assert.ok(strip.animations[0].cancelled);
});

test('an unmounted reader does not pause the opening at an intermediate size',async t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  let released=0;
  page.isConnected=false;
  dock.expandSidebarShortcut(entry,button,'left',()=>true,()=>({bounds:page.bounds,strip}),
    ()=>({finish(){released++;}}));
  const overlay=document.body.children[0];
  tick();await new Promise(resolve=>setTimeout(resolve,10));
  overlay.animations[0].onfinish();
  assert.ok(overlay.isConnected);
  assert.equal(released,1);
  page.isConnected=true;tick();
  assert.equal(page.animations.length,0);
  assert.equal(overlay.parentNode,entry.previewSlot);
  assert.equal(released,1);
});

test('first click, cached shortcut and expired shortcut all animate the real window, even before tab activation',t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  for(const surface of [{ready:true},{ready:false},{ready:true,expired:true}]){
    entry.stack={active:1,tabs:[{id:1,file:{name:'Report.docx'},surface}]};
    dock.expandSidebarShortcut(entry,button,'left',()=>true,()=>({bounds:page.bounds,strip}));
    assert.equal(document.body.children[0],entry.host);
    assert.equal(entry.host.children[0],page);
    assert.equal(entry.host.children.length,1);
    assert.equal(page.animations.length,0);
    assert.equal(entry.host.animations.at(-1).frames[1].transform,'translate3d(0px, 0px, 0) scale(1, 1)');
    tick();
    assert.ok(strip.hasAttribute('data-dwe-tint-motion'));
    dock.clearShortcutFlights();
  }
  tick();tick();
  assert.ok(!strip.hasAttribute('data-dwe-tint-motion'));
});

test('hover scale does not change the origin and a settled split never replays a finished opening',async t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  const slot=new Box(button.bounds);
  button.closest=()=>slot;
  button.bounds=rect(554.6,114.6,30.8,30.8);
  dock.expandSidebarShortcut(entry,button,'left',()=>true,()=>({bounds:page.bounds,strip}));
  const a=entry.host.animations[0];
  assert.equal(a.frames[0].transform,'translate3d(-404px, 44px, 0) scale(0.0875, '+28/768+')');
  tick();await new Promise(resolve=>setTimeout(resolve,10));
  entry.previewSlot.bounds=rect(940,72,340,768);
  a.effect.getComputedTiming=()=>({progress:1});
  a.playState='finished';a.onfinish();
  assert.equal(entry.host.animations.length,1);
  assert.equal(a.playState,'finished');
  assert.equal(a.options.duration,200);
  assert.equal(a.currentTime,100);
  assert.equal(entry.host.parentNode,entry.previewSlot);
  assert.equal(entry.host.style.width,undefined);
  assert.equal(entry.host.style.left,undefined);
  assert.equal(entry.host.hasAttribute('data-dwe-window-flight'),false);
});

test('an expired shortcut mounted after arrival docks once even with different native bounds',async t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  let opens=0, releases=0;
  entry.stack={active:1,tabs:[{id:1,surface:{expired:true,ready:false}}]};
  page.isConnected=false;
  dock.expandSidebarShortcut(entry,button,'left',()=>{opens++;},()=>({bounds:page.bounds,strip}),
    ()=>({finish(){releases++;}}));
  const master=entry.host.animations[0];
  tick();await new Promise(resolve=>setTimeout(resolve,10));
  master.effect.getComputedTiming=()=>({progress:1});
  master.currentTime=200;
  master.play=()=>assert.fail('late mount replayed a completed window');
  master.playState='finished';master.onfinish();
  entry.previewSlot.bounds=rect(870,70,410,770);
  page.isConnected=true;tick();
  dock.sidebarReaderMounted(entry);
  assert.equal(master.currentTime,200);
  assert.equal(entry.host.parentNode,entry.previewSlot);
  assert.equal(dock.sidebarReaderState(entry),undefined);
  assert.deepEqual([opens,releases,entry.host.animations.length],[1,1,1]);
});

test('a mid-flight resize keeps elapsed time and the next reversal starts at the displayed rect',async t=>{
  const {dock,entry,button,strip,page,tick}=fixture(t);
  page.isConnected=false;
  dock.expandSidebarShortcut(entry,button,'left',()=>true,()=>({bounds:page.bounds,strip}));
  const master=entry.host.animations[0];
  tick();await new Promise(resolve=>setTimeout(resolve,10));
  master.effect.getComputedTiming=()=>({progress:.75});
  master.currentTime=95;
  entry.previewSlot.bounds=rect(940,72,340,768);
  page.isConnected=true;tick();
  assert.equal(master.currentTime,95);
  assert.equal(master.options.duration,200);
  assert.equal(master.frames[1].offset,.75);
  const displayed=master.frames[1].transform;
  assert.ok(dock.toggleSidebarReader(entry,()=>{}));
  assert.equal(master.frames[0].transform,displayed);
  dock.clearShortcutFlights();
});

test('a late sidebar mount receives a single opacity-only double-click animation, canceled by retract',t=>{
  const {dock,entry}=fixture(t);
  dock.animateFileOpen(entry,false);
  assert.equal(entry.host.animations.length,0);
  entry.target={floating:false};
  dock.fileOpenMounted(entry);dock.fileOpenMounted(entry);
  assert.equal(entry.host.animations.length,1);
  const fade=entry.host.animations[0];
  assert.deepEqual(fade.frames,[{opacity:0},{opacity:1}]);
  assert.equal(fade.options.duration,160);
  dock.retractPreviewToShortcut(entry,()=>{});
  assert.ok(fade.cancelled);
  dock.clearShortcutFlights();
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
    service.animateFileOpen(entry,true);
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
test('a disabled motion preference skips file-open animations',t=>{
  const {dock,entry}=fixture(t,false);
  entry.target={floating:false};
  dock.animateFileOpen(entry,false);
  assert.equal(entry.host.animations.length,0);
});

test('first shortcut click waits for the native float, then reverses immediately without extra writes', t => {
  const {dock,entry,button,page,tick}=fixture(t);
  const saved=globalThis.window;
  globalThis.window=new Box();
  t.after(()=>{if(saved)globalThis.window=saved;else delete globalThis.window;});
  let writes=0;
  const service=createPreviewFloatDock({motionEnabled:()=>true,focus(){},persist(){writes++;}});
  service.setShortcutSlot(entry,button);
  const origin=service.shortcutOrigin(entry,button);
  service.animateFileOpen(entry,true,origin);
  const floating=new Box(page.bounds);
  entry.target={floating:true};
  const disconnect=service.connect(entry,floating);
  service.fileOpenMounted(entry);
  service.fileOpenMounted(entry);
  assert.equal(floating.animations.length,1);
  const first=floating.animations[0];
  assert.ok(first.frames[0].transform.includes('scale'));
  assert.notEqual(first.frames[0].transform,first.frames[1].transform);
  const initial=writes;
  service.minimize(entry);
  assert.ok(first.cancelled);
  assert.equal(floating.animations.length,2);
  service.restore(entry);
  assert.ok(floating.animations[1].cancelled);
  assert.equal(floating.animations.length,3);
  assert.equal(writes,initial);
  floating.animations[2].onfinish();tick();
  assert.ok(!floating.hasAttribute('data-dwe-float-motion'));
  disconnect();dock.clearShortcutFlights();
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

function snapDock(t, motion = false) {
  const stops = [];
  t.after(() => stops.forEach(stop => stop()));
  fixture(t, false);
  const saved = globalThis.window;
  globalThis.window = new Box();
  t.after(() => saved ? globalThis.window = saved : delete globalThis.window);
  const closed = [], minimized = [];
  const dock = createPreviewFloatDock({
    motionEnabled: () => motion, focus() {}, persist() {}, pin(entry) { entry.unpinned = false; },
    close: entry => closed.push(entry), onMinimize: entry => minimized.push(entry),
  });
  function mount(side, sessionId = 'one', extras = {}) {
    const entry = { sessionId, window: { snapSide: side, ...extras } };
    const element = new Box(rect(600, 20, 400, 640));
    const stop = dock.connect(entry, element);
    stops.push(stop);
    return { entry, element };
  }
  dock.syncSidebar('one', true, false, true);
  return { dock, mount, closed, minimized };
}

test('a new snap retracts only the previous visible snap, even before a shortcut mounts', t => {
  const { mount, dock, minimized } = snapDock(t);
  const first = mount('left');
  const independent = mount();
  const otherSession = mount('all', 'two');
  const maximized = mount('all', 'one', { maximized: true });
  const right = mount('right');
  assert.deepEqual(minimized, []);
  const next = mount('left');
  assert.deepEqual(minimized, [first.entry]);
  assert.ok(first.element.inert);
  dock.restore(first.entry);
  assert.deepEqual(minimized, [first.entry, next.entry]);
  assert.equal(first.element.inert, false);
  for (const item of [independent, maximized, otherSession, right]) assert.equal(item.element.inert, false);
});

test('closing the drawer minimizes both attached readers exactly once without closing a tab', t => {
  const { dock, mount, closed, minimized } = snapDock(t);
  const left = mount('left');
  const right = mount('right');
  mount();
  mount('right', 'other');
  mount('all', 'one', { maximized: true });
  dock.syncSidebar('one', false, false);
  dock.syncSidebar('one', false, false);
  dock.syncSidebar('other', false, false);
  assert.deepEqual(closed, []);
  assert.deepEqual(minimized, [left.entry, right.entry]);
  dock.syncSidebar('one', true, false, true);
  for (const { element, entry } of [left, right]) {
    assert.equal(element.inert, false);
    assert.equal(entry.window.dockOrder, undefined);
    assert.equal(element.hasAttribute('data-dwe-float-with-drawer'), false);
  }
});

test('a drawer reversal never flies to the rail and only restores untouched readers', t => {
  const { dock, mount } = snapDock(t, true);
  const left = mount('left'), right = mount('right');
  for (const { entry } of [left, right]) dock.setShortcutSlot(entry, new Box(rect(950, 20, 30, 30)));
  dock.syncSidebar('one', false, false, true);
  for (const { entry, element } of [left, right]) {
    assert.ok(element.inert && entry.window.dockOrder);
    assert.ok(element.hasAttribute('data-dwe-float-with-drawer'));
    assert.equal(element.animations.length, 0);
    assert.equal(element.hasAttribute('data-dwe-float-motion'), false);
  }
  dock.restore(left.entry, {}, { animate: false });
  dock.minimize(left.entry);
  assert.equal(left.element.hasAttribute('data-dwe-float-with-drawer'), false);
  dock.syncSidebar('one', true, false, true);
  assert.ok(left.element.inert);
  assert.equal(right.element.inert, false);
  assert.equal(right.element.animations.length, 0);
});

test('a different file, closed entry or changed window does not return with the drawer', t => {
  const { dock, mount } = snapDock(t);
  for (const change of [e => e.stack.active++, e => e.explicitClose = true, e => dock.maximize(e, true)]) {
    const { entry, element } = mount('all');
    entry.stack = { active: 1 };
    dock.syncSidebar('one', false, false);
    change(entry);
    dock.syncSidebar('one', true, false);
    assert.ok(element.inert);
    assert.equal(element.hasAttribute('data-dwe-float-with-drawer'), false);
  }
});

test('reopening into one column resumes only the most recent snap and ignores manual minimization', t => {
  const { dock, mount } = snapDock(t);
  const old = mount('all');
  const left = mount('left'), right = mount('right');
  dock.syncSidebar('one', false, false);
  dock.syncSidebar('one', true, false);
  assert.ok(old.element.inert && left.element.inert);
  assert.equal(right.element.inert, false);
  dock.syncSidebar('one', false, false);
  dock.syncSidebar('one', true, true);
  assert.ok(right.element.inert);
});

test('a spanning snap occupies both columns and a single side can replace it', t => {
  const { mount, minimized } = snapDock(t);
  const left = mount('left');
  const right = mount('right');
  const both = mount('all');
  assert.deepEqual(minimized, [left.entry, right.entry]);
  mount('right');
  assert.deepEqual(minimized, [left.entry, right.entry, both.entry]);
});

test('merging the columns keeps only the most recently attached reader', t => {
  const { mount, dock, minimized } = snapDock(t);
  const right = mount('right');
  const left = mount('left');
  dock.syncSidebar('one', true, false, false);
  assert.deepEqual(minimized, [right.entry]);
  assert.equal(left.element.inert, false);
});

test('placement after mount claims the sidebar, explicit placement releases it', t => {
  const { dock, mount, closed, minimized } = snapDock(t);
  const first = mount('all');
  const next = mount();
  dock.placeInitial(next.entry, { x: 600, y: 20, width: 400, height: 640 });
  assert.deepEqual(minimized, [first.entry]);
  dock.placeInitial(next.entry, undefined);
  dock.syncSidebar('one', false, false);
  assert.deepEqual(closed, []);
});
