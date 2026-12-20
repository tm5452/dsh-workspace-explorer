import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPreviewRow, positionPreviewRow, watchPreviewRow } from '../src/ui/preview-row-position.js';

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
