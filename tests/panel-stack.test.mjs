import test from 'node:test';
import assert from 'node:assert/strict';
import { shortcutBackdropEdge, sidebarTrackWidth, installSidebarWidth, trackForPair, trackForSurvivor } from '../src/client/sidebar-width.js';
import { panelStyles } from '../src/ui/panel-styles.js';
import { boundedShare, panelHeights, resizePanels, unit } from '../src/client/panel-stack.js';

test('the stack always fills the available height, even with legacy upper preferences', () => {
  const available = 850;
  const closed = panelHeights(available, { upper: 360 });
  assert.equal(closed.upper, available);
  assert.equal(closed.lower, 0);
  const open = panelHeights(available, { upper: 360, lower: 220 }, true);
  assert.equal(open.lower, 220);
  assert.equal(open.upper + open.lower + 22 * unit, available);
  assert.deepEqual(resizePanels(available, open, 'lower', -80), {upper: open.upper, lower: open.lower});
  assert.deepEqual(resizePanels(available, closed, 'upper', 90), {upper: available, lower: 0});
});

test('each vertical gap moves independently while the two bottoms stay fixed', () => {
  const first = panelHeights(840, { lower: 220 }, true);
  const second = panelHeights(840, { lower: 370 }, true);
  for (const dy of [-999, -40, 0, 50, 999]) {
    const next = resizePanels(840, first, 'upper', dy);
    assert.ok(Math.abs(next.upper + next.lower + 22 * unit - 840) < .001);
    assert.equal(next.upper, Math.max(210, Math.min(first.upper + 102, first.upper + dy)));
    assert.ok(next.lower >= 118);
    assert.equal(second.lower, 370);
  }
});

test('the column gap can resize a pair even on a small display', () => {
  for (const width of [250, 400, 800, 1440]) {
    assert.equal(boundedShare(.5, width), .5);
    assert.ok(boundedShare(.1, width) < .5);
    assert.ok(boundedShare(.9, width) > .5);
  }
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
  assert.equal(panelHeights(840, pref, true).upper, 840 - 22 * unit - 270);
  assert.equal(panelHeights(840, pref, true).lower, 270);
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
  const saved = new Map([['dsh-workspace-explorer.width:demo', '0.4']]);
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
  const doc = { defaultView: new EventTarget(), addEventListener:()=>{}, dispatchEvent:()=>{}, querySelector:()=>col };
  const updates = [];
  const width = installSidebarWidth({panels:{setRightbar:w=>updates.push(w)}}, doc,
    {get:()=>({initialSidebarPixels:50})}, ()=>'demo');
  width.initialize();
  assert.deepEqual(updates,[]);
  width.remember('demo');
  frames.shift()();
  assert.equal(saved.get('dsh-workspace-explorer.width:demo'),'0.4');
  width.commit('demo', 1360);
  assert.equal(width.requested(), 1360);
  assert.equal(Number(saved.get('dsh-workspace-explorer.drawer-px:demo')), 1360);
  width.setPair('demo', true, 1160);
  assert.equal(width.requested(), 1160);
  assert.equal(Number(saved.get('dsh-workspace-explorer.split-drawer-px:demo')), 1160);
  assert.equal(Number(saved.get('dsh-workspace-explorer.drawer-px:demo')), 1360);
  width.setPair('demo', false, 460);
  assert.equal(width.requested(), 460);
  col.parentElement.clientWidth = 1800;
  width.setPair('demo', true);
  assert.equal(width.requested(), 1160);
  width.setPair('demo', false);
  assert.equal(width.requested(), 460);
  width.setPair('demo', true);
  assert.equal(width.applyCurrent(), true);
  assert.equal(width.requested(), trackForPair(81));
  width.setPair('demo', false);
  assert.equal(width.requested(), 460);
  width.setPair('demo', true);
  assert.equal(width.requested(), trackForPair(81));
  width.setPair('demo', false);
  assert.equal(width.applyCurrent(), true);
  assert.equal(width.requested(), 81);
  assert.equal(saved.get('dsh-workspace-explorer.drawer-px:demo'), 'default');
  width.dispose();
});

test('adding a sibling preserves both visible widths and merging keeps either actual width', () => {
  for (const width of [231, 300, 450, 790, 1055]) {
    const pair = trackForPair(width);
    const visible = (pair - 73 * unit) / 2;
    assert.ok(Math.abs(visible - (width - 51 * unit)) < .5);
    assert.equal(trackForSurvivor(pair, .5), width);
    for (const share of [.2, .35, .65, .8]) {
      const kept = trackForSurvivor(pair, share) - 51 * unit;
      assert.ok(Math.abs(kept - visible * 2 * share) <= .5);
    }
  }
});

test('shortcut blur is clipped before an overlay even while its drawer is moving', () => {
  const bounds = { left: 100, right: 840 };
  assert.equal(shortcutBackdropEdge(bounds, undefined, 500, 350), 350);
  assert.equal(shortcutBackdropEdge(bounds, undefined, 335, 350), 335);
  assert.equal(shortcutBackdropEdge(bounds, undefined, 320), 320);
  assert.equal(shortcutBackdropEdge(bounds, 390), 390);
  assert.equal(shortcutBackdropEdge(bounds), 840);
});
