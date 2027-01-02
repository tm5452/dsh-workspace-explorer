import { emptyPreviewStack, openInlinePreview, releaseClosedPreview } from '../src/ui/preview-stack.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  watchReader, setReaderReady, observeReaderReady, readerIdleMs, firstReaderPaint, retainReaderHome, attachReader, observeStandalone, rememberFolderScroll, restoreFolderScroll, pauseFolder,
} from '../src/ui/reading-state.js';
import { loadSidebarLayout, saveSidebarLayout, savedBrowserState } from '../src/client/sidebar-layout-state.js';

function fakeClock() {
  let now = 0, nextId = 0;
  const jobs = new Map();
  return {
    Date: { now: () => now },
    setTimeout(fn, ms) { jobs.set(++nextId, {fn, at:now+ms}); return nextId; },
    clearTimeout(id) { jobs.delete(id); },
    advance(ms, sleep = false) {
      now += ms;
      if (!sleep) for (const [id, job] of jobs) {
        if (job.at <= now) { jobs.delete(id); job.fn(); }
      }
    },
    jobs,
  };
}

test('reader expiry starts only when hidden and resets after each return', () => {
  const clock = fakeClock();
  const states = [];
  const surface = {readerAnchor:{},ready:true,pdfPosition:{page:6}};
  const stop = watchReader(surface, value=>states.push(value), clock);
  assert.equal(readerIdleMs, 1800000);
  clock.advance(12*readerIdleMs);
  assert.equal(clock.jobs.size,0);
  for (let i = 0; i < 3; ++i) {
    surface.readerAnchor = null;
    surface.onReaderMove();
    clock.advance(readerIdleMs-1);
    surface.readerAnchor = {};
    surface.onReaderMove();
    assert.equal(surface.ready, true);
    assert.equal(surface.pdfPosition.page, 6);
  }
  assert.deepEqual(states,[]);
  surface.readerAnchor = null;
  surface.onReaderMove();
  clock.advance(15*60000);
  surface.onReaderMove();
  clock.advance(15*60000);
  assert.equal(surface.expired,true);
  assert.equal(surface.ready,false);
  assert.deepEqual(surface.pdfPosition,{});
  surface.readerAnchor={};
  surface.onReaderMove();
  assert.deepEqual(states,[true,false]);
  assert.equal(surface.generation,1);
  stop();
});

test('a suspended timer cannot revive expired content, and close cancels outstanding work', () => {
  const clock = fakeClock();
  const surface = {};
  const stop = watchReader(surface,()=>{},clock);
  clock.advance(readerIdleMs+1,true);
  surface.readerAnchor = {};
  surface.onReaderMove();
  assert.equal(surface.generation,1);
  assert.equal(surface.expired,false);
  surface.readerAnchor=null;
  surface.onReaderMove();
  stop();
  assert.equal(clock.jobs.size,0);
  assert.equal(surface.onReaderMove,undefined);
});

test('the same connected reader goes from inline to sidebar, float and back, retaining both scroll axes', () => {
  const node = {scrollTop:600,scrollLeft:27};
  const host = {clientWidth:800,isConnected:true,querySelectorAll:()=>[node],
    contains:n=>n===node,closest:()=>null,dispatchEvent(){}};
  const slot = () => ({isConnected:true,moveBefore(child){
    child.parentNode=this;
    node.scrollLeft=node.scrollTop=0;
  }});
  const inline = slot(), sidebar=slot(), floating=slot();
  const surface = {host,ready:true};
  const park = () => {host.parentNode = null;node.scrollTop = node.scrollLeft = 0;};
  const clock=fakeClock();
  const placement=[];
  const unsubscribe=observeStandalone(surface,()=>placement.push(Boolean(surface.standaloneAnchor)));
  const release = attachReader(surface,inline,false,park);
  const stop = watchReader(surface,()=>{},clock);
  node.scrollTop=600;node.scrollLeft=27;
  const hide = attachReader(surface,sidebar,true,park);
  assert.equal(node.scrollTop,600);
  release();
  assert.equal(host.parentNode,sidebar);
  assert.equal(node.scrollLeft,27);
  node.scrollTop=854;
  hide();
  clock.advance(readerIdleMs-1);
  const minimize = attachReader(surface,floating,true,park);
  assert.equal(node.scrollTop,854);
  const releaseAgain=attachReader(surface,inline,false,park);
  assert.equal(host.parentNode,floating);
  node.scrollTop=1210;
  minimize();
  assert.equal(host.parentNode,inline);
  assert.equal(node.scrollTop,1210);
  assert.equal(surface.ready,true);
  releaseAgain();stop();unsubscribe();
  assert.deepEqual(placement,[true,false,true,false]);
  assert.equal(surface.placementListeners.size,0);
});

test('folder positions belong to the tab even with duplicate paths and no visible layout at cleanup', t => {
  const data=new Map();
  const before=globalThis.localStorage;
  globalThis.localStorage={getItem:key=>data.get(key),setItem:(key,val)=>data.set(key,val)};
  t.after(()=>{ if(before===undefined) delete globalThis.localStorage; else globalThis.localStorage=before; });
  function viewAt(address,top) {
    const list={clientHeight:300,scrollTop:top,scrollLeft:5,querySelector:s=>s==='.dwe-entries'};
    const view={path:'/books',address,host:{querySelector:()=>list},saved:{limit:4000}};
    rememberFolderScroll(view);
    list.clientHeight=0;
    list.scrollTop=0;
    pauseFolder(view);
    list.clientHeight=300;
    restoreFolderScroll(view);
    assert.equal(list.scrollTop,top);
    assert.equal(list.scrollLeft,5);
    return view;
  }
  const views=[viewAt('a',127),viewAt('b',888)];
  const persist = viewList=>saveSidebarLayout('scope',{viewList, sidebarPlacement:{panes:[],floats:[]}});
  persist(views);
  const clock=fakeClock();
  clock.advance(365*24*60*60000);
  const saved=loadSidebarLayout('scope').views.map(savedBrowserState);
  assert.deepEqual(saved.map(s=>s.scroll.top),[127,888]);
  assert.equal(saved[0].limit,4000);
  persist([views[1]]);
  assert.deepEqual(loadSidebarLayout('scope').views.map(s=>s.address),['b']);
  assert.equal(savedBrowserState({path:'/other',scroll:saved[0].scroll}).scroll,undefined);
});

test('minimized reader keeps its connected document until another reader claims it or its float unmounts', () => {
  const host = {isConnected:false};
  let moves=0,parks=0;
  const float={appendChild(child){child.parentNode=this;moves++;}};
  const surface={host,ready:true};
  const park=()=>{parks++;host.parentNode=null;};
  const dispose=retainReaderHome(surface,float,park,true);
  for(let i=0;i<3;i++){
    const hide=attachReader(surface,float,true,park);
    assert.equal(surface.readerAnchor,float);
    hide();
    assert.equal(surface.readerAnchor,undefined);
    assert.equal(host.parentNode,float);
  }
  assert.equal(moves,1);
  assert.equal(parks,0);
  dispose();
  assert.equal(parks,1);
});

test('a fast read only yields to the initial paint, and cleanup releases pending work', async t => {
  const saved = [globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame];
  let paint;
  globalThis.requestAnimationFrame = fn => {paint=fn;return 1;};
  globalThis.cancelAnimationFrame = () => {paint=null;};
  t.after(()=>{[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame]=saved;});
  let committed=false;
  const gate=firstReaderPaint();
  const ready=gate.painted.then(()=>{committed=true;});
  await Promise.resolve();
  assert.equal(committed,false);
  paint();
  await ready;
  assert.equal(committed,true);
  const interrupted=firstReaderPaint();
  interrupted.finish();
  assert.equal(paint,null);
  await interrupted.painted;
});

test('only subscribers to the loaded document receive its readiness changes', () => {
  const one={},two={},calls=[];
  const stop=observeReaderReady(one,()=>calls.push(one.ready));
  const other=observeReaderReady(two,()=>calls.push('other'));
  setReaderReady(one,true);
  setReaderReady(one,true);
  setReaderReady(one,false);
  stop();
  setReaderReady(one,true);
  other();
  assert.deepEqual(calls,[true,false]);
});

test('folder and float share one reader without any parking on ordinary tab switches', () => {
  const host={isConnected:false};
  let moves=0, parks=0;
  const slot=()=>({appendChild(node){node.parentNode=this;moves++;}});
  const folder=slot(), floating=slot(), surface={host,ready:true};
  const park=()=>{parks++;host.parentNode=null;};
  const release=retainReaderHome(surface,folder,park,false);
  const releaseFloat=retainReaderHome(surface,floating,park,true);
  for(let i=0;i<10;i++) {
    const hide=attachReader(surface,folder,false,park);
    hide();
    assert.equal(host.parentNode,folder);
    assert.equal(surface.readerAnchor,undefined);
  }
  assert.equal(moves,1);
  const hide=attachReader(surface,folder,false,park);
  const minimize=attachReader(surface,floating,true,park);
  assert.equal(host.parentNode,floating);
  minimize();
  assert.equal(host.parentNode,folder);
  hide();
  assert.equal(moves,3);
  assert.equal(parks,0);
  releaseFloat();release();
  assert.equal(parks,1);
});

test('only a closed unshared inline reader expires after five seconds', () => {
  const clock = fakeClock(), surface = {};
  const open = (name, reader) => openInlinePreview(emptyPreviewStack, { absolute: '/' + name }, null, reader);
  let shared = false, stack = open('old', surface);
  const schedule = () => releaseClosedPreview(surface, () => shared, fn => { stack = fn(stack); }, clock);
  const cancel = schedule();
  clock.advance(4999);
  assert.equal(stack.tabs[0].surface, surface);
  cancel();
  clock.advance(1);
  assert.equal(stack.tabs[0].surface, surface);
  schedule();
  shared = true;
  clock.advance(5000);
  assert.equal(stack.tabs[0].surface, surface);
  shared = false;
  schedule();
  surface.standaloneAnchor = {};
  clock.advance(5000);
  assert.equal(stack.tabs[0].surface, surface);
  delete surface.standaloneAnchor;
  schedule();
  clock.advance(5000);
  assert.equal(stack.tabs.length, 0);
  schedule();
  stack = open('new', {});
  clock.advance(5000);
  assert.equal(stack.tabs[0].file.absolute, '/new');
});
