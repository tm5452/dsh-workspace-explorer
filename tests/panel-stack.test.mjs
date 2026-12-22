import test from 'node:test';
import assert from 'node:assert/strict';
import { sidebarTrackWidth, installSidebarWidth } from '../src/client/sidebar-width.js';
import { panelStyles } from '../src/ui/panel-styles.js';
import { nativeResizeClass, panelHeights, resizePanels, unit } from '../src/client/panel-stack.js';

test('opening a document preserves the design height and gap', () => {
  const available = (1548 - 113 - 48) * unit;
  const normal = panelHeights(available);
  const open = panelHeights(available, {}, true);
  assert.equal(open.upper, 747 * unit);
  assert.equal(open.upper, normal.upper);
  assert.equal(open.lower, 469 * unit);
  assert.equal(normal.lower, 0);
  assert.equal(Math.round(open.upper / unit + 113 + 22), 882);
});

test('the shared gap holds the lower edge fixed, including both limits', () => {
  const original = panelHeights(840, { upper: 360, lower: 220 }, true);
  for (const dy of [-999, -40, 0, 50, 999]) {
    const next = resizePanels(840, original, 'upper', dy);
    assert.equal(next.upper + next.lower, 580);
    assert.equal(next.upper, Math.max(210, Math.min(462, 360 + dy)));
    assert.ok(next.lower >= 118);
  }
  const moved = resizePanels(840, original, 'lower', -80);
  assert.deepEqual(moved, { upper: 360, lower: 140 });
  const closed = panelHeights(840, moved, false);
  const resized = { ...moved, ...resizePanels(840, closed, 'upper', 90) };
  const restored = panelHeights(840, resized, true);
  assert.equal(restored.upper, 450);
  assert.equal(restored.lower, 140);
});

test('DockKit NEXT handles may only have a module prefix or live in a layer', () => {
  const doc = {querySelector: () => null, styleSheets: [], adoptedStyleSheets: [
    {cssRules:[{cssRules:[{selectorText:'.mlNM7W_floatResize::after'}]}]},
  ]};
  assert.equal(nativeResizeClass(doc),'mlNM7W_floatResize');
});

test('extreme sizes and viewport shrink stay inside the available space without losing preferences', () => {
  const pref = Object.freeze({ upper: 500, lower: 270 });
  for (const available of [145, 290, 350, 480, 730, 850, 1024]) {
    for (const preferred of [pref, {}, { upper: 5000, lower: 5000 }, { upper: 1, lower: 1 }]) {
      const { upper, lower } = panelHeights(available, preferred, true);
      assert.ok(upper > 0 && lower > 0);
      assert.ok(upper + lower + 22 * unit <= available + .001);
    }
  }
  assert.equal(panelHeights(840, pref, true).upper, 500);
  assert.equal(panelHeights(840, pref, true).lower, 270);
});

test('corner grips use the DockKit class even before the first float opens', () => {
  const doc = { querySelector: () => null, styleSheets: [
    { get cssRules() { throw new Error('cross-origin'); } },
    { cssRules: [{selectorText:'._floatResize_ab_1::after'}, {selectorText:'._floatResize_ab_1'}] }
  ] };
  assert.equal(nativeResizeClass(doc), '_floatResize_ab_1');
  doc.querySelector = () => ({classList:['other', '_floatResize_new_7']});
  assert.equal(nativeResizeClass(doc), '_floatResize_new_7');
});

test('the open drawer uses the persistent host width with a legacy fallback', () => {
  const props = new Map([['--dsh-sidebar-right-panel-width','608px'], ['--dsh-sidebar-width','380px']]);
  const panel = { style: {getPropertyValue: key => props.get(key) ?? ''} };
  assert.equal(sidebarTrackWidth(panel),608);
  props.delete('--dsh-sidebar-width');
  assert.equal(sidebarTrackWidth(panel),608);
  props.clear();
  props.set('--dsh-sidebar-width','432px');
  assert.equal(sidebarTrackWidth(panel),432);
  assert.equal(sidebarTrackWidth(null),0);
  assert.match(panelStyles,/--dwe-drawer-width:\s*var\(--dsh-sidebar-right-panel-width,\s*var\(--dsh-sidebar-width,\s*100%\)\)/);
  assert.match(panelStyles,/width:\s*max\(0px, var\(--dwe-drawer-width\) - 51 \* var\(--dwe-u\)\)/);
});

test('a short tab or a moving grid track cannot override the stored panel width', t => {
  const saved = new Map();
  const frames = [];
  for (const [name, value] of Object.entries({
    localStorage: { getItem: key => saved.get(key), setItem: (key,v) => saved.set(key,v) },
    requestAnimationFrame: cb => frames.push(cb), cancelAnimationFrame: () => {},
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(() => original ? Object.defineProperty(globalThis,name,original) : delete globalThis[name]);
  }
  const panel = { style: { getPropertyValue: key => key === '--dsh-sidebar-right-panel-width' ? '600px' : '' } };
  const col = {getBoundingClientRect: () => ({width:117})};
  col.parentElement = {clientWidth:1500, hasAttribute:()=>false,
    querySelector: selector => selector === '[data-rightbar-col]' ? col : panel};
  const doc = { defaultView: new EventTarget(), addEventListener:()=>{}, querySelector:()=>col };
  const updates = [];
  const width = installSidebarWidth({panels:{setRightbar:w=>updates.push(w)}}, doc,
    {get:()=>({initialSidebarPercent:40})}, ()=>'demo');
  width.initialize();
  assert.deepEqual(updates,[]);
  width.remember('demo');
  frames.shift()();
  assert.equal(saved.get('dsh-workspace-explorer.width:demo'),'0.4');
  width.commit('demo', 1360);
  assert.equal(width.requested(), 1360);
  assert.equal(Number(saved.get('dsh-workspace-explorer.width:demo')), 1360 / 1500);
  width.dispose();
});
