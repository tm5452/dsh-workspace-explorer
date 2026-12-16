import test from 'node:test';
import assert from 'node:assert/strict';
import { beginMarquee, hitRange } from '../src/ui/marquee.js';
import { pathKey } from '../src/ui/navigation.js';

test('visible range lookup in a large list or grid takes logarithmic reads', () => {
  let reads = 0;
  const range = hitRange(10000, i => {
    reads++;
    const y = Math.floor(i / 4) * 100;
    return {top:y,bottom:y+96};
  }, 205040, 205200);
  assert.deepEqual(range, [8200,8208]);
  assert.ok(reads < 32);
});

test('file drags, controls, touch and other buttons never initiate marquee', () => {
  const target = {closest: selector => selector.includes('.dwe-row')};
  assert.equal(beginMarquee({button:0,target}),undefined);
  assert.equal(beginMarquee({button:2}),undefined);
  assert.equal(beginMarquee({button:0,pointerType:'touch'}),undefined);
  assert.equal(beginMarquee({button:0,isPrimary:false}),undefined);
});

function fixture(t, grid = false) {
  const win = globalThis.window = new EventTarget();
  const nodes = new Set();
  globalThis.document = {createElement:()=>({style:{},setAttribute(){},remove(){nodes.delete(this);}})};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = ()=>{};
  t.after(async()=>{await new Promise(resolve=>setTimeout(resolve,1));for (const k of ['window','document','requestAnimationFrame','cancelAnimationFrame']) delete globalThis[k];});
  const rows = Array.from({length:9},(_,i)=>({path:'D:\\demo\\'+i,type:i===3?'other':'file'}));
  const bounds = i => {
    const left=20+(grid ? i%3*100 : 0),top=10+(grid?Math.floor(i/3)*50:i*30);
    return {left,right:left+(grid?90:290),top,bottom:top+(grid?46:30)};
  };
  const entries = {classList:{contains:()=>grid}};
  entries.children = rows.map((row,i)=>({
    parentElement:entries, getBoundingClientRect:()=>bounds(i),
    firstElementChild:{setAttribute(){},removeAttribute(){}},
  }));
  const list=Object.assign(new EventTarget(),{
    clientWidth:330,clientHeight:310,clientLeft:0,clientTop:0,scrollTop:0,isConnected:true,
    parentElement:{append:n=>nodes.add(n),getBoundingClientRect:()=>({left:0,top:0})},
    querySelector:q=>q==='.dwe-entries'?entries:null,
    getBoundingClientRect:()=>({left:0,top:0}),setAttribute(){},removeAttribute(){},
    focus:()=>list.dispatchEvent(new Event('blur')),
  });
  let selected = {keys:new Set(),anchor:null};
  function drag(x,y,mod={},cancel=false) {
    const pointerId=1;
    const event={button:0,clientX:6,clientY:15,pointerId,currentTarget:list,target:{closest:()=>null},preventDefault(){},...mod};
    beginMarquee(event,rows,selected,value=>{selected=value;},()=>{});
    const send=type=>win.dispatchEvent(Object.assign(new Event(type),{pointerId,clientX:x,clientY:y}));
    send('pointermove');
    assert.equal(nodes.size,1);
    if(cancel)win.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
    send('pointerup');
    assert.equal(nodes.size,0);
    return rows.flatMap((row,i)=>selected.keys.has(pathKey(row.path))?[i]:[]);
  }
  return drag;
}

test('marquee skips disabled rows, supports additive/toggle and cancels with Escape',t=>{
  const drag=fixture(t);
  assert.deepEqual(drag(110,140),[0,1,2,4]);
  assert.deepEqual(drag(110,48,{ctrlKey:true,metaKey:true}),[2,4]);
  assert.deepEqual(drag(110,20,{shiftKey:true}),[0,2,4]);
  assert.deepEqual(drag(210,270,{},true),[0,2,4]);
  assert.deepEqual(drag(12,200),[]);
});

test('grid hit testing excludes the blank gap between tiles',t=>{
  const drag=fixture(t,true);
  assert.deepEqual(drag(115,135),[0,6]);
  assert.deepEqual(drag(129,120),[0,1,4,6,7]);
});
