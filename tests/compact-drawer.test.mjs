import test from 'node:test';
import assert from 'node:assert/strict';
import { drawerGeometry, installCompactDrawer } from '../src/client/compact-drawer.js';

test('compact layout counts usable space after the left sidebar, before the right sidebar opens', () => {
  assert.equal(drawerGeometry(1120, 280, 440), null);
  assert.deepEqual(drawerGeometry(1120, 280, 470), { width: 470, left: 280 });
  assert.equal(drawerGeometry(1150, 280, 470), null);
  assert.deepEqual(drawerGeometry(1119, 280, 470), { width: 470, left: 280 });
  assert.equal(drawerGeometry(1119, 0, 470), null);
});

test('narrow drawers keep symmetric window insets and respect explicit fullscreen', () => {
  assert.equal(drawerGeometry(670, 0, 0).width, 436);
  assert.equal(drawerGeometry(670, 0, 0, true), null);
  assert.equal(drawerGeometry(560, 0, 172).width, 300);
  assert.equal(drawerGeometry(560, 0, 850).width, 529);
  assert.equal(drawerGeometry(300, 0, 470).width, 269);
});

test('temporary native mode preserves the left sidebar, preferred width and original input', async t => {
  const events = [], frames = new Map();
  let mode = 'push', uid = 0;
  const surface = () => {
    const flags = new Set(), values = new Map();
    return {
      flags, dataset: {}, isConnected: true,
      setAttribute: name => flags.add(name), removeAttribute: name => flags.delete(name),
      toggleAttribute: (name, on) => on ? flags.add(name) : flags.delete(name),
      hasAttribute: name => flags.has(name),
      style: { setProperty: (key, val) => values.set(key, val),
        removeProperty: key => values.delete(key), getPropertyValue: key => values.get(key) },
    };
  };
  const frame = surface(), panel = surface(), chat = surface();
  const doc = Object.assign(new EventTarget(), { documentElement: surface() });
  const win = Object.assign(new EventTarget(), { innerWidth: 1200 });
  for (const [key, value] of Object.entries({
    document: doc, window: win, MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: callback => { frames.set(++uid, callback); return uid; },
    cancelAnimationFrame: id => frames.delete(id),
  })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => { if (saved) Object.defineProperty(globalThis, key, saved); else delete globalThis[key]; });
  }
  panel.closest = () => ({ parentElement: frame, previousElementSibling: chat });
  chat.contains = target => target === doc;
  panel.dataset.sidebarRightSession = 'a';
  panel.setAttribute('data-sidebar-right-open');
  frame.style.gridTemplateColumns = '280px 1fr 470px';
  panel.style.setProperty('--dsh-sidebar-right-panel-width', '470px');
  const drawer = installCompactDrawer({
    mounted: { getSnapshot: () => 'a' }, mountedSurface: () => ({ layout: { mode } }),
    isExpanded: () => true, actionsFor: () => ({
      setMode: (id, value) => { mode = value; },
      setExpanded: (id, value) => { assert.equal(value, false); events.push('close'); },
    }),
  }, () => ({ restoreLeft() {
    frame.removeAttribute('data-sidebar-collapsed');
    frame.style.gridTemplateColumns = '280px 1fr 0px';
    events.push('restore');
  } }));
  drawer.sync(panel);
  panel.dataset.dweCompactWidth = '889';
  doc.dispatchEvent(new Event('dwe-stack-settled'));
  assert.equal(frame.hasAttribute('data-dwe-overlay-frame'), true);
  assert.equal(panel.style.getPropertyValue('--dwe-overlay-width'), '889px');
  panel.dataset.dweCompactWidth = '470';
  doc.dispatchEvent(new Event('dwe-stack-settled'));
  assert.equal(frame.hasAttribute('data-dwe-overlay-frame'), false);
  win.innerWidth = 930;
  win.dispatchEvent(new Event('resize'));
  frame.setAttribute('data-sidebar-collapsed');
  frame.style.gridTemplateColumns = '0px 1fr 470px';
  drawer.sync(panel);
  assert.equal(mode, 'fullscreen');
  assert.equal(drawer.temporaryMode('a'), true);
  assert.equal(frame.style.getPropertyValue('--dwe-left-track'), '280px');
  panel.style.setProperty('--dsh-sidebar-right-panel-width', '300px');
  drawer.toggleMode();
  drawer.toggleMode();
  assert.equal(panel.style.getPropertyValue('--dwe-overlay-width'), '470px');
  doc.addEventListener('click', () => events.push('input'));
  doc.dispatchEvent(new Event('pointerdown'));
  doc.dispatchEvent(new Event('click'));
  assert.deepEqual(events, ['restore', 'input']);
  assert.equal(frames.size, 1);
  for (const run of frames.values()) run();
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(events, ['restore', 'input', 'close']);
  panel.removeAttribute('data-sidebar-right-open');
  frame.setAttribute('data-sidebar-collapsed');
  frame.setAttribute('data-rightbar-collapsed');
  frame.style.gridTemplateColumns = '0px 1fr 0px';
  chat.setAttribute('data-dwe-scroll-extension');
  chat.style.setProperty('--dwe-scroll-extension', '470px');
  drawer.sync(panel);
  assert.ok(frame.hasAttribute('data-dwe-center-only'));
  assert.equal(frame.hasAttribute('data-dwe-overlay-frame'), false);
  assert.equal(chat.hasAttribute('data-dwe-reflow-hold'), false);
  assert.equal(chat.hasAttribute('data-dwe-scroll-extension'), false);
  assert.equal(chat.style.getPropertyValue('--dwe-scroll-extension'), undefined);
  panel.setAttribute('data-sidebar-right-open');
  drawer.sync(panel);
  assert.equal(frame.hasAttribute('data-dwe-center-only'), false);
  drawer.dispose();
  assert.equal(mode, 'push');
  assert.equal(frame.hasAttribute('data-dwe-overlay-frame'), false);
});

test('a left column survives first mount and only auto-collapses on a narrow window resize', t => {
  const flags = new Set(['data-rightbar-collapsed']);
  const frame = {
    style: { gridTemplateColumns: '280px 1fr 0px', setProperty() {}, removeProperty() {} },
    hasAttribute: name => flags.has(name), removeAttribute: name => flags.delete(name),
    toggleAttribute: (name, on) => on ? flags.add(name) : flags.delete(name),
  };
  const col = { parentElement: frame };
  const win = Object.assign(new EventTarget(), { innerWidth: 960 });
  const doc = Object.assign(new EventTarget(), { documentElement: { hasAttribute: () => false }, querySelector: () => col });
  for (const [key, value] of Object.entries({ document: doc, window: win, cancelAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} } })) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => saved ? Object.defineProperty(globalThis, key, saved) : delete globalThis[key]);
  }
  const events = [];
  const drawer = installCompactDrawer({}, () => ({
    restoreLeft() { events.push('restore'); flags.delete('data-sidebar-collapsed'); frame.style.gridTemplateColumns = '280px 1fr 0px'; },
    collapseLeft() { events.push('collapse'); flags.add('data-sidebar-collapsed'); frame.style.gridTemplateColumns = '0px 1fr 0px'; },
  }));
  drawer.sync(undefined);
  flags.add('data-sidebar-collapsed');
  flags.delete('data-rightbar-collapsed');
  frame.style.gridTemplateColumns = '0px 1fr 420px';
  const panel = { ...frame, closest: () => col, dataset: {}, hasAttribute: name => name === 'data-sidebar-right-open',
    style: { ...frame.style, getPropertyValue: () => '420px' } };
  drawer.sync(panel);
  assert.deepEqual(events, ['restore']);
  assert.ok(flags.has('data-dwe-overlay-frame'));
  for (const width of [820, 760, 680, 679]) {
    win.innerWidth = width;
    win.dispatchEvent(new Event('resize'));
    assert.equal(events.length, width >= 680 ? 1 : 2);
  }
  assert.deepEqual(events, ['restore', 'collapse']);
  drawer.dispose();
});

test('native minima, interrupted toggles and post-split reflow respect the visible track', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const element = () => {
    const flags = new Set(), values = new Map();
    return {
      dataset: {}, hasAttribute: k => flags.has(k), setAttribute: k => flags.add(k),
      removeAttribute: k => flags.delete(k), toggleAttribute: (k,v) => v ? flags.add(k) : flags.delete(k),
      style: { setProperty: (k,v) => values.set(k,v), getPropertyValue: k => values.get(k), removeProperty: k => values.delete(k) },
    };
  };
  const frame = element(), panel = element(), chat = element();
  const win = Object.assign(new EventTarget(), { innerWidth: 1200 });
  const doc = Object.assign(new EventTarget(), { documentElement: element() });
  for (const [key, value] of Object.entries({ document: doc, window: win, cancelAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  panel.closest = () => ({ parentElement: frame, previousElementSibling: chat });
  panel.setAttribute('data-sidebar-right-open');
  frame.style.gridTemplateColumns = '280px 1fr 300px';
  const sizes = [], fades = [];
  let preference = 81;
  const drawer = installCompactDrawer({}, () => ({ requested: () => preference, resize: w => sizes.push(w) }));
  for (const floor of [300, 210]) {
    panel.style.setProperty('--dsh-sidebar-right-panel-width', String(floor));
    drawer.sync(panel);
    assert.equal(frame.hasAttribute('data-dwe-wide-frame'), false);
    win.innerWidth = 1020;
    drawer.sync(panel);
    assert.equal(panel.style.getPropertyValue('--dwe-overlay-width'), floor+'px');
    win.innerWidth = 1200;
  }
  panel.style.setProperty('--dsh-sidebar-right-panel-width', '470px');
  panel.dataset.dweCompactWidth = '195';
  drawer.sync(panel);
  assert.equal(sizes.at(-1),195);
  preference = 470;
  drawer.sync(panel);
  t.mock.timers.tick(400);
  chat.startViewTransition = commit => {
    const animation = { commit, ready: Promise.resolve(), finished: new Promise(()=>{}), skipTransition() {} };
    fades.push(animation);
    return animation;
  };
  const held = () => chat.style.getPropertyValue('--dwe-held-width');
  panel.removeAttribute('data-sidebar-right-open');
  drawer.sync(panel);
  assert.equal(held(),'450px');
  assert.equal(frame.style.getPropertyValue('--dwe-pending-width'),'0px');
  assert.equal(fades.length,1);
  fades.shift().commit();
  assert.equal(held(),undefined);
  t.mock.timers.tick(160);
  panel.setAttribute('data-sidebar-right-open');
  drawer.sync(panel);
  assert.equal(held(),'920px');
  assert.equal(frame.style.getPropertyValue('--dwe-pending-width'),'470px');
  assert.equal(fades.length,1);
  fades.shift().commit();
  assert.equal(held(),undefined);
  panel.setAttribute('data-dwe-changing-pair');
  panel.dataset.dweCompactWidth = '900';
  preference = 900;
  drawer.sync(panel);
  t.mock.timers.tick(200);
  assert.equal(held(),'450px');
  assert.equal(fades.length,0);
  t.mock.timers.tick(40);
  assert.equal(chat.dataset.dweSidebarConversationFade,'');
  assert.equal(held(),'450px');
  fades[0].commit();
  assert.equal(held(),undefined);
  assert.equal(fades.length,1);
  panel.removeAttribute('data-dwe-changing-pair');
  panel.dataset.dweCompactWidth = '470';
  preference = 470;
  drawer.sync(panel);
  t.mock.timers.tick(300);
  assert.equal(fades.length,2);
  panel.dataset.dweCompactWidth = '410';
  preference = 410;
  drawer.sync(panel);
  fades[1].commit();
  assert.equal(held(),'920px');
  t.mock.timers.tick(300);
  fades[2].commit();
  assert.equal(held(),undefined);
  assert.equal(frame.style.getPropertyValue('--dwe-pending-width'),'410px');
  panel.style.setProperty('--dsh-sidebar-right-panel-width','410px');
  drawer.sync(panel);
  assert.ok(frame.hasAttribute('data-dwe-pending-frame'));
  frame.style.gridTemplateColumns = '280px 1fr 410px';
  drawer.sync(panel);
  assert.equal(frame.hasAttribute('data-dwe-pending-frame'),false);
  assert.equal(fades.length,3);
  // A narrower chat must retain the full scrollport through both snapshots.
  const scroll = element();
  chat.querySelector = selector => selector.includes('data-conversation-scroll') ? scroll : null;
  scroll.startViewTransition = chat.startViewTransition;
  const gutter = () => parseFloat(chat.style.getPropertyValue('--dwe-scroll-extension'));
  for (const [next, split] of [[480,false],[515,true]]) {
    const old = preference;
    panel.toggleAttribute('data-dwe-changing-pair', split);
    panel.dataset.dweCompactWidth = String(next);
    preference = next;
    drawer.sync(panel);
    t.mock.timers.tick(250);
    assert.equal(scroll.dataset.dweSidebarConversationFade,'');
    assert.equal(chat.dataset.dweSidebarConversationFade,undefined);
    assert.equal(gutter(),old);
    assert.equal(parseFloat(held()) + gutter(),920);
    fades.at(-1).commit();
    assert.equal(held(),undefined);
    assert.equal(gutter(),next);
  }
  drawer.dispose();
  assert.equal(scroll.dataset.dweSidebarConversationFade,undefined);
  assert.equal(chat.dataset.dweSidebarConversationFade,undefined);
});
