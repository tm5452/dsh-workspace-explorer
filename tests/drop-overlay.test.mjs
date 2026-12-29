import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDropFrame, createSidebarDropOverlay } from '../src/ui/drop-overlay.js';
import { createPreviewPageOverlay, installDesktopPreviewDrop } from '../src/client/preview-drop.js';

class Node extends EventTarget {
  children = [];
  attrs = new Map();
  style = { setProperty(name, value) { this[name] = value; } };
  dataset = {};
  get isConnected() { return this === document.body || Boolean(this.parentNode?.isConnected); }
  setAttribute(name, val) { this.attrs.set(name, String(val)); }
  removeAttribute(name) { this.attrs.delete(name); }
  toggleAttribute(name, on) { if (on) this.setAttribute(name, ''); else this.removeAttribute(name); }
  append(...children) {
    for (const child of children) { child.remove(); this.children.push(child); child.parentNode = this; }
  }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
    this.parentNode = null;
  }
  getBoundingClientRect() {
    return this.bounds ?? { left: parseFloat(this.style.left), top: parseFloat(this.style.top),
      right: innerWidth - (parseFloat(this.style.right) || 0), bottom: innerHeight - (parseFloat(this.style.bottom) || 0) };
  }
}
function setup() {
  globalThis.innerWidth = 1280;
  globalThis.innerHeight = 800;
  globalThis.document = Object.assign(new EventTarget(), {
    body: new Node(), documentElement: new Node(), createElement: () => new Node(),
    createElementNS: (namespaceURI) => Object.assign(new Node(), { namespaceURI }),
    querySelector: () => null, querySelectorAll: () => [],
  });
  globalThis.window = Object.assign(new EventTarget(), { __DSH_HOST_PATHS__: { pathFor: () => '' } });
  return document.body;
}
const active = frame => frame.children[0].attrs.has('data-dwe-drop-active');
const caption = frame => frame.children[0].children[0].children[1].textContent;

test('conversation, tab and shortcut hints keep the given edges and reuse the card across hover changes', () => {
  const body = setup();
  for (const kind of ['conversation', 'tabs', 'shortcut']) {
    const overlay = createDropFrame(kind);
    const rect = { left: 10, right: 1135, top: 32, bottom: 76, chatGutter: 312 };
    overlay.show(rect, false);
    const [frame] = body.children;
    const card = frame.children[0].children[0];
    assert.equal(frame.style.inset, '32px 145px 724px 10px');
    assert.equal(frame.style['--dwe-chat-gutter'], kind === 'conversation' ? '312px' : undefined);
    assert.equal(active(frame), false);
    for (const value of [true, true, false, true]) {
      overlay.show(rect, value);
      assert.equal(active(frame), value);
      assert.equal(body.children.length, 1);
      assert.equal(body.children[0].children[0].children[0], card);
    }
    overlay.hide();
    assert.equal(body.children.length, 0);
    overlay.show(rect, true);
    overlay.dispose();
    assert.equal(body.children.length, 0);
  }
});

test('sidebar keeps its edge-inclusive left/top, exclusive right/bottom and yields to a covering preview', () => {
  const body = setup();
  const sidebar = createSidebarDropOverlay();
  const center = { getBoundingClientRect: () => ({ left: 200, top: 24 }) };
  sidebar.layout(center);
  assert.equal(sidebar.show(739, 24), false);
  assert.equal(sidebar.show(740, 24), true);
  assert.equal(sidebar.contains(1280, 30), false);
  assert.equal(sidebar.contains(900, 800), false);
  assert.equal(sidebar.show(800, 400, { covered: true }), false);
  assert.equal(body.children[0].children[0].hidden, true);
  assert.equal(sidebar.show(800, 400, { label: '审阅' }), true);
  assert.equal(caption(body.children[0]), '审阅');
  sidebar.hide();
  assert.equal(sidebar.contains(800, 400), false);
  document.querySelector = () => ({ previousElementSibling: center, getBoundingClientRect: () => ({ left: 900, width: 380 }) });
  sidebar.layout(center);
  assert.equal(sidebar.show(899, 24), false);
  assert.equal(sidebar.show(900, 24), true);
  const lower = { getBoundingClientRect: () => ({ left: 900, right: 1250, top: 430, bottom: 700, width: 350, height: 270 }) };
  sidebar.layout(center, lower);
  assert.equal(sidebar.show(930, 200), false);
  assert.equal(sidebar.show(930, 500), true);
  assert.equal(sidebar.contains(1260, 500), false);
  sidebar.dispose();
});

test('preview follows page and float bounds, updates its label and clears on cancellation', () => {
  const body = setup();
  const overlay = createPreviewPageOverlay();
  const page = new Node();
  page.bounds = { left: 600, right: 920, top: 150, bottom: 480 };
  page.closest = () => null;
  overlay.show(page, false);
  const [frame] = body.children;
  assert.equal(frame.style.inset, '150px 360px 320px 600px');
  const float = new Node();
  float.bounds = { left: 588, right: 933, top: 110, bottom: 496 };
  float.matches = () => true;
  page.closest = () => float;
  overlay.show(page, true, '拖到此处预览文件');
  assert.equal(body.children.length, 0);
  assert.equal(float.children[0], frame);
  assert.equal(frame.style.inset, '40px 13px 16px 12px');
  assert.equal(active(frame), true);
  assert.match(caption(frame), /替换/);
  overlay.show(null, false);
  assert.equal(float.children.length, 0);
});

test('desktop feedback clears even if the conversation consumes the drop at document capture', () => {
  const body = setup();
  const page = new Node();
  page.bounds = { left: 600, right: 920, top: 150, bottom: 480 };
  page.dataset.dwePreviewSession = 'one';
  page.getClientRects = () => [page.bounds];
  page.closest = selector => selector === '[data-dwe-preview-page]' ? page : null;
  document.querySelectorAll = () => [page];
  const stop = installDesktopPreviewDrop({ getSnapshot: () => 'one', subscribe: () => () => {} }, assert.fail);
  const hover = target => {
    const e = new Event('dragover');
    Object.defineProperties(e, { isTrusted: { value: true }, target: { value: target },
      dataTransfer: { value: { types: ['Files'] } } });
    window.dispatchEvent(e);
  };
  hover(page);
  assert.equal(active(body.children[0]), true);
  hover({ closest: () => null });
  assert.equal(active(body.children[0]), false);
  window.dispatchEvent(new Event('drop'));
  assert.equal(body.children.length, 0);
  assert.equal(document.documentElement.attrs.size, 0);
  hover(page);
  window.dispatchEvent(new Event('blur'));
  assert.equal(body.children.length, 0);
  stop();
  hover(page);
  assert.equal(body.children.length, 0);
});

test('the detached rail accepts tab and desktop references only inside the conversation frame', async t => {
  const body = setup();
  globalThis.react = {};
  globalThis.CSS = { escape: text => text };
  t.after(() => { delete globalThis.react; delete globalThis.CSS; });
  const { beginPreviewTabDrag, installConversationPathDrop } = await import('../src/ui/composer-drop.js');
  const area = new Node();
  area.bounds = { left: 100, top: 12, right: 800, bottom: 600 };
  area.contains = target => target === content;
  const content = new Node();
  content.parentElement = area;
  content.closest = () => null;
  content.querySelector = () => ({});
  content.getClientRects = () => [area.bounds];
  document.querySelectorAll = selector => selector.startsWith('[data-conversation-content]') ? [content] : [];
  const rail = new Node();
  rail.hasAttribute = key => rail.attrs.has(key);
  const button = { closest: selector => selector === '.dwe-sidebar-header-controls' ? rail : null };
  const otherWindow = { closest: () => null };
  let target = button;
  document.elementFromPoint = () => target;
  let count = 0;
  const drag = beginPreviewTabDrag('one', () => count++);
  for (const [x, y, accept] of [[780, 185, true], [799, 599, true], [800, 185, false], [780, 15, false]]) {
    drag.move(x, y);
    assert.equal(active(body.children[0]), accept);
    const before = count;
    drag.finish(x, y);
    assert.equal(count, before + Number(accept));
  }
  target = content;
  drag.move(820, 185);
  assert.equal(active(body.children[0]), false);
  drag.finish(820, 185);
  target = otherWindow;
  drag.move(780, 185);
  assert.equal(active(body.children[0]), false);
  drag.finish(780, 185);
  target = button;
  rail.setAttribute('data-dwe-shortcuts-fullscreen', '');
  drag.move(780, 185);
  assert.equal(active(body.children[0]), false);
  drag.finish(780, 185);
  assert.equal(count, 2);
  rail.removeAttribute('data-dwe-shortcuts-fullscreen');

  window.__DSH_HOST_PATHS__.pathFor = f => '/demo/' + f.name;
  const paths = [];
  const dispose = installConversationPathDrop({ getSnapshot: () => 'one', subscribe: () => () => {} },
    () => ({ focus() {}, addFiles: files => paths.push(files[0].ref) }));
  const dispatch = (type, handled = true) => {
    const e = new Event(type, { cancelable: true });
    Object.defineProperties(e, { isTrusted: { value: true }, target: { value: button },
      clientX: { value: 780 }, clientY: { value: 185 },
      dataTransfer: { value: { types: ['Files'], files: [{ name: 'a.xlsx' }], items: [] } } });
    document.dispatchEvent(e);
    assert.equal(e.defaultPrevented, handled);
  };
  // DSH arms on dragover and clears on either a native drop or window dragend.
  let attached = 0, ended = 0, visible = false;
  document.addEventListener('dragover', () => { visible = true; });
  document.addEventListener('drop', () => { attached++; visible = false; });
  window.addEventListener('dragend', () => { ended++; visible = false; });
  dispatch('dragover');
  assert.equal(visible, true);
  assert.equal(ended, 0);
  assert.equal(active(body.children[0]), true);
  dispatch('drop');
  assert.deepEqual(paths, ['@/demo/a.xlsx']);
  assert.deepEqual({ visible, attached, ended }, { visible: false, attached: 0, ended: 1 });
  const pathFor = window.__DSH_HOST_PATHS__.pathFor;
  window.__DSH_HOST_PATHS__.pathFor = () => '';
  let native = 0;
  document.addEventListener('drop', () => native++, { once: true });
  dispatch('dragover');
  dispatch('drop', false);
  assert.deepEqual({ visible, attached, ended }, { visible: false, attached: 1, ended: 1 });
  assert.equal(native, 1);
  assert.equal(paths.length, 1);
  window.__DSH_HOST_PATHS__.pathFor = pathFor;
  const host = new Node();
  body.append(host);
  host.hasAttribute = name => name === 'data-dwe-overlay-frame';
  const panel = new Node();
  panel.bounds = { left: 550, top: 45, right: 780, bottom: 300 };
  const lower = new Node();
  lower.bounds = { left: 550, top: 315, right: 780, bottom: 400 };
  panel.querySelector = () => lower;
  host.querySelector = () => panel;
  rail.bounds = { left: 510, top: 45, right: 540, bottom: 200 };
  const col = { previousElementSibling: area, parentElement: host };
  document.querySelector = selector => selector === '[data-rightbar-col]' ? col : rail;
  document.documentElement.clientWidth = 800;
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0px' });
  t.after(() => { delete globalThis.getComputedStyle; });
  for (const [element, x, y, accept] of [[button,520,110,false], [content,520,110,false],
      [content,700,100,false], [content,700,350,false], [content,700,410,true], [content,200,100,true]]) {
    target = element;
    drag.move(x,y);
    assert.equal(active(host.children[0]), accept);
    const before = count;
    drag.finish(x,y);
    assert.equal(count, before + Number(accept));
  }
  host.remove();
  assert.equal(body.children.length, 0);
  dispose();
});

test('More cancels pending and open file labels without needing to leave the rail', async t => {
  setup();
  const { createShortcutRailMotion } = await import('../src/ui/preview-shortcut-rail-motion.js');
  const host = new Node();
  host.querySelector = () => null;
  host.hasAttribute = key => host.attrs.has(key);
  const slot = { parentElement: host };
  const file = { closest: selector => selector === '[data-dwe-float-dock-slot]' ? slot : null };
  const more = { closest: selector => selector === '.dwe-float-dock-more' ? {} : null };
  const hover = target => {
    const e = new Event('pointerover');
    Object.defineProperty(e, 'target', { value: target });
    host.dispatchEvent(e);
  };
  const opened = () => host.hasAttribute('data-dwe-shortcut-labels-open');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const enabled of [true, false]) {
    const motion = createShortcutRailMotion(host, enabled);
    hover(more);
    t.mock.timers.tick(100);
    assert.equal(opened(), false);
    hover(file);
    hover(more);
    t.mock.timers.tick(100);
    assert.equal(opened(), false);
    hover(file);
    t.mock.timers.tick(60);
    assert.equal(opened(), true);
    hover(more);
    assert.equal(opened(), false);
    motion.dispose();
  }
});

test('shortcut thumbnails fit opposite the file label and never wrap around a screen edge', async () => {
  const { thumbnailPlacement } = await import('../src/ui/preview-shortcut-rail-motion.js');
  const row = { left: 720, right: 748, top: 80, bottom: 108 };
  const fit = (rect, fullscreen = false) => thumbnailPlacement({ ...row, ...rect }, fullscreen, 1000, 800, 36);
  assert.deepEqual(fit({}), { width: 160, height: 108, y: -36 });
  assert.equal(fit({ right: 990 }), undefined);
  assert.equal(fit({ left: 14 }, true), undefined);
  assert.equal(fit({ left: 117 }, true).width, 100);
  assert.equal(fit({ top: 762, bottom: 790 }).y + 762 + 108, 792);
  assert.equal(fit({ top: 206, bottom: 234 }).y + 206 + 54, 220);
});

test('inset panel and fullscreen rail exclude gutters from file drops', t => {
  setup();
  const overlay = createSidebarDropOverlay();
  const center = { getBoundingClientRect: () => ({ left: 200, top: 36 }) };
  let fullscreen = false;
  const panel = { closest: () => null, getBoundingClientRect: () => fullscreen
    ? { left: 200, top: 36, right: 1280, bottom: 800, width: 1080, height: 764 }
    : { left: 900, top: 52, right: 1264, bottom: 784, width: 364, height: 732 } };
  const original = globalThis.getComputedStyle;
  t.after(() => { globalThis.getComputedStyle = original; });
  globalThis.getComputedStyle = () => ({ paddingLeft: fullscreen ? '56px' : '0px' });
  document.querySelector = () => ({ previousElementSibling: center, getBoundingClientRect: panel.getBoundingClientRect,
    querySelectorAll: () => [{ closest: () => true }, panel] });
  overlay.layout(center);
  assert.equal(overlay.show(901, 51), false);
  assert.equal(overlay.show(901, 52), true);
  assert.equal(overlay.contains(1264, 550), false);
  assert.equal(overlay.contains(950, 784), false);
  fullscreen = true;
  overlay.layout(center);
  assert.equal(overlay.show(255, 50), false);
  assert.equal(overlay.contains(256, 50), true);
  assert.equal(overlay.contains(1279, 799), true);
  overlay.dispose();
});

test('public reference insertion accepts folders and spaces without bypassing draft restrictions', async t => {
  globalThis.react = {};
  t.after(() => { delete globalThis.react; });
  const { insertPaths } = await import('../src/ui/composer-drop.js');
  const files = [{ path: '/demo/dir name', folder: true }, { path: '/demo/a.txt' }];
  const captured = [];
  const input = { addReferences(refs) { captured.push(...refs); }, addFiles() { assert.fail('double insertion'); } };
  assert.equal(insertPaths(input, files), true);
  assert.deepEqual(captured.map(item => item.ref), ['@"/demo/dir name/"', '@/demo/a.txt']);
  assert.equal(insertPaths({ ...input, canInsertReferences: () => false }, files), false);
  assert.equal(insertPaths({ ...input, addReferences: () => false }, files), false);
  assert.equal(captured.length, 2);
});

test('folder drag resolves visible strips by session and pane, including detached titles', async t => {
  setup();
  globalThis.react = {};
  globalThis.CSS = { escape: value => value };
  t.after(() => { delete globalThis.react; delete globalThis.CSS; });
  const { sourceStrip } = await import('../src/ui/composer-drop.js');
  const owner = { dataset: { sidebarRightSession: 'one' }, contains: () => true };
  const other = { dataset: { sidebarRightSession: 'two' } };
  const strip = (id, session, visible = true) => ({
    dataset: { dockkitStrip: 'different-id' },
    closest: selector => selector === '[data-sidebar-right-session]' ? session :
      selector === '[data-dockkit-pane]' ? { dataset: { dockkitPane: id } } : null,
    getClientRects: () => visible ? [{}] : [],
  });
  const visible = strip('left', owner), right = strip('right', owner);
  document.querySelectorAll = () => [strip('right', other), strip('right', owner, false), visible, right];
  const source = (session, pane) => ({ closest: selector => selector === '[data-sidebar-right-session]' ?
    session : selector === '[data-dwe-origin-pane]' ? { dataset: { dweOriginPane: pane } } : null });
  assert.equal(sourceStrip(source(owner, 'right'), 'one'), right);
  assert.equal(sourceStrip(source(null, 'old'), 'one'), visible);
  assert.equal(sourceStrip(source(other, 'right'), 'one'), undefined);
});

test('desktop preview resets the native overlay before lookup without attaching the file', async t => {
  setup();
  const { disks } = await import('../src/ui/workspace.js');
  let resolve;
  t.mock.method(disks, 'locate', () => new Promise(done => { resolve = done; }));
  const page = new Node();
  page.dataset = { dwePreviewSession: 'one', dwePreviewPage: 'preview' };
  page.getClientRects = () => [{}];
  page.closest = sel => sel === '[data-dwe-preview-page]' ? page : null;
  const opened = [];
  t.after(installDesktopPreviewDrop({ getSnapshot: () => 'one', subscribe: () => () => {} },
    files => opened.push(files)));
  let ended = 0, attached = 0;
  window.addEventListener('dragend', () => ended++);
  document.addEventListener('drop', () => attached++);
  window.__DSH_HOST_PATHS__.pathFor = () => '/demo/a.txt';
  const drop = (trusted, types) => {
    const event = new Event('drop', { cancelable: true });
    Object.defineProperties(event, { isTrusted: { value: trusted }, target: { value: page },
      dataTransfer: { value: { types, files: [{}] } } });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(drop(false, ['Files']), false);
  assert.equal(drop(true, ['Files', 'application/x-dsh-file']), false);
  assert.equal(ended, 0);
  assert.equal(drop(true, ['Files']), true);
  assert.deepEqual([ended, attached, opened.length], [1, 2, 0]);
  resolve({ type: 'file', name: 'a.txt', path: '/demo/a.txt' });
  await new Promise(done => setImmediate(done));
  assert.equal(opened[0][0].absolute, '/demo/a.txt');
  assert.equal(ended, 1);
});
