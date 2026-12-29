import { test } from 'node:test';
import { explorerCss } from '../src/ui/styles.js';
import assert from 'node:assert/strict';
import { readPreviewRow, positionPreviewRow, watchPreviewRow, delayPreviewRow } from '../src/ui/preview-row-position.js';

function example(header=26, height=28) {
  const list = {
    scrollTop: 1000, clientTop: 1, clientHeight: 600 + header,
    getBoundingClientRect: () => ({ top: 99 }),
    querySelector: () => header ? { getBoundingClientRect: () => ({ bottom: 100 + header }) } : null,
  };
  const row = { getBoundingClientRect: () => ({ top: 100 + header + 1450 - list.scrollTop - height/2, height }) };
  return {list,row};
}

test('opening at 75% keeps the center ratio in lists and grids', () => {
  for (const {list,row} of [example(),example(0,100)]) {
    const before=readPreviewRow(list,row);
    list.clientHeight-=360;
    positionPreviewRow(list,row,before);
    assert.equal(list.scrollTop,1270);
    const after=readPreviewRow(list,row);
    assert.equal(after.center/after.height,0.75);
  }
});

test('switching files preserves scroll except for clipped edges and sticky headings', () => {
  const {list,row}=example();
  positionPreviewRow(list,row);
  assert.equal(list.scrollTop,1000);
  list.clientHeight=226;
  positionPreviewRow(list,row);
  assert.equal(list.scrollTop,1264);
  list.scrollTop=1448;
  positionPreviewRow(list,row);
  assert.equal(list.scrollTop,1436);
  list.clientHeight=0;
  assert.equal(readPreviewRow(list,row),undefined);
});

test('shrinking a split follows visible files but leaves manually scrolled-away files alone', t => {
  const {list,row}=example();
  let measure, disposed=false;
  globalThis.ResizeObserver=class {
    constructor(fn){measure=fn;}
    observe(node){assert.equal(node,list);}
    disconnect(){disposed=true;}
  };
  t.after(()=>{delete globalThis.ResizeObserver;});
  const stop=watchPreviewRow(list,row);
  list.clientHeight-=300;measure();
  assert.equal(list.scrollTop,1225);
  list.scrollTop=300;
  list.clientHeight-=80;measure();
  assert.equal(list.scrollTop,300);
  stop();
  assert.ok(disposed);
});

test('expansion returns to the original fraction after interruptions and rounding', t => {
  const {list,row}=example();
  let measure;
  globalThis.ResizeObserver=class { constructor(fn){measure=fn;} observe(){} disconnect(){} };
  t.after(()=>{delete globalThis.ResizeObserver;});
  const stop=watchPreviewRow(list,row);
  for (const height of [541,427,230,250,240,390,551,600]) {
    list.clientHeight=height+26;
    measure();
    list.scrollTop=Math.round(list.scrollTop);
    assert.ok(Math.abs(readPreviewRow(list,row).center-height*.75)<=.5);
  }
  assert.equal(list.scrollTop,1000);
  list.clientHeight=326;measure();
  list.scrollTop=1300;
  list.clientHeight=626;measure();
  assert.equal(list.scrollTop,1150);
  stop();
});

test('delaying the list height replays the original row observer at each size', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const callbacks=new Map();
  globalThis.ResizeObserver=class {
    constructor(fn){this.fn=fn;}
    observe(list){this.list=list; callbacks.set(list,this.fn);}
    disconnect(){callbacks.delete(this.list);}
  };
  t.after(()=>{delete globalThis.ResizeObserver;});
  for (const mode of ['list','grid','wheel','dispose','reduced','off']) {
    const create=()=>mode==='grid'?example(0,100):example();
    const {list,row}=create(), reference=create();
    const events=new EventTarget();
    list.addEventListener=events.addEventListener.bind(events);
    list.style={minHeight:''};
    const initial={...readPreviewRow(list,row),listHeight:list.clientHeight};
    const start=list.clientHeight;
    let height=start, running=false;
    Object.defineProperty(list,'clientHeight',{get:()=>Math.max(height,parseFloat(list.style.minHeight)||0)});
    list.ownerDocument={documentElement:{hasAttribute:()=>mode==='off'}, defaultView:{
      matchMedia:()=>({matches:mode==='reduced'}),
      getComputedStyle:()=>({getPropertyValue:()=> 'ease-out'}),
    }};
    list.animate=(frames,options)=>{
      assert.deepEqual(frames,[{minHeight:start+'px'},{minHeight:(start-300)+'px'}]);
      assert.equal(options.duration,150);
      running=true;
      height=start;
      return {cancel(){running=false;}};
    };
    const stop=delayPreviewRow(list,row,initial,200,150);
    const stopReference=watchPreviewRow(reference.list,reference.row);
    height=start-300;
    t.mock.timers.tick(199);
    assert.equal(list.clientHeight,start);
    assert.equal(list.scrollTop,1000);
    if (mode==='dispose') stop();
    if (mode==='wheel') {
      events.dispatchEvent(new Event('wheel'));
      list.scrollTop=900;
    }
    t.mock.timers.tick(1);
    assert.equal(list.style.minHeight,'');
    if (mode==='wheel'||mode==='dispose') {
      assert.equal(list.scrollTop,mode==='wheel'?900:1000);
      assert.ok(!running);
    } else {
      const reduced=mode==='off'||mode==='reduced';
      assert.equal(running,!reduced);
      for (const drop of reduced?[300]:[0,12,86,149,225,279,300]) {
        reference.list.clientHeight=height=start-drop;
        callbacks.get(reference.list)();
        callbacks.get(list)();
        assert.equal(list.scrollTop,reference.list.scrollTop);
      }
      assert.equal(list.scrollTop,1225);
    }
    stop();
    stopReference();
    assert.equal(callbacks.size,0);
  }
});

test('delayed preview counts dock bottom padding only once at maximum scroll', () => {
  const rule = explorerCss.match(/^\.dwe-list\s*\{([^}]+)\}/m)[1];
  assert.match(rule, /box-sizing:\s*border-box/);
  assert.match(explorerCss, /\[data-dockkit-host="dock"\] \.dwe-list\s*\{[^}]*padding-bottom:/);
});
