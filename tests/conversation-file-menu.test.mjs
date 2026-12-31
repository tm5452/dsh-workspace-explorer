import test from 'node:test';
import assert from 'node:assert/strict';
import { installConversationFileMenu, runConversationAction, uploadedFile } from '../src/client/conversation-file-menu.js';
import { disks } from '../src/ui/workspace.js';

const value = { sessionId: 'one', path: 'docs/readme.md', line: 17 };
const file = { absolute: '/work/docs/readme.md', name: 'readme.md', size: 42 };
function setup() {
  const calls = [];
  const handlers = {
    current: id => id === 'one', statFile: async () => file,
    openPreviewFloat: (...args) => calls.push(['float', ...args]),
    openLocal: (...args) => calls.push(['local', ...args]),
    locate: target => calls.push(['locate', target]),
    findPreviewFile: () => undefined, pin: entry => calls.push(['pin', entry]),
  };
  return { handlers, calls, invoke: action => runConversationAction(action, value, {}, handlers) };
}

test('conversation menu selects a destination explicitly and keeps line numbers', async () => {
  const { invoke, calls } = setup();
  for (const action of ['float', 'fullscreen', 'shortcut']) await invoke(action);
  for (const [index, maximized, minimized] of [[0, false, false], [1, true, false], [2, false, true]]) {
    assert.deepEqual(calls[index], ['float', 'one', {
      file: { ...file, line: 17 }, maximized, minimized,
    }]);
  }
});

test('pinning an existing preview reuses its entry and selection cannot cross sessions', async () => {
  const { invoke, calls, handlers } = setup();
  const existing = { unpinned: true };
  handlers.findPreviewFile = () => existing;
  await invoke('shortcut');
  existing.unpinned = false;
  await invoke('shortcut');
  let session = 'one';
  handlers.current = id => id === session;
  const pending = invoke('fullscreen');
  session = 'two';
  await pending;
  assert.deepEqual(calls, [['pin', existing]]);
});

test('reveal and open use the verified paths from the same local file service', async t => {
  const { invoke, calls } = setup();
  t.mock.method(disks, 'locate', async path => ({ type: 'file', path, nativePath: '/work/original.md' }));
  await invoke('locate');
  await invoke('reveal');
  await invoke('system');
  assert.deepEqual(calls, [['locate', { ...file, line: 17 }], ['local', file.absolute, 'reveal'], ['local', '/work/original.md']]);
});

test('only chat files are redirected and native Save As survives menu dismissal', async t => {
  const { handlers } = setup();
  const owner = { dataset: { conversationSession: 'one' } };
  const doc = Object.assign(new EventTarget(), { activeElement: { closest: () => owner } });
  const previous = globalThis.document;
  globalThis.document = doc;
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  const providers = [], selected = [];
  const open = target => target;
  let disposed = false;
  const menus = {
    open,
    register(provider) { providers.push(provider); return () => providers.splice(providers.indexOf(provider), 1); },
    resolve: () => ({
      ready: Promise.resolve(), source: { getSnapshot: () => [
        { id: 'open-in-app.file/open' }, { id: 'file-actions.file/saveAs', label: '另存为…' },
      ] },
      select: id => { if (!disposed) selected.push(id); }, dispose: () => { disposed = true; },
    }),
  };
  const remove = installConversationFileMenu({ contextMenus: menus, slots: { inject() {} } }, handlers);
  const fileTarget = { kind: 'file', value };
  const mapped = menus.open(fileTarget);
  assert.equal(mapped.value, fileTarget);
  assert.equal(menus.open({ kind: 'image', value }).kind, mapped.kind);
  for (const target of [{ kind: 'url', value }, { kind: 'image', value: { url: 'blob:opaque' } },
    { kind: 'file', value: { ...value, sessionId: 'two' } }]) assert.equal(menus.open(target), target);
  doc.activeElement = null;
  assert.equal(menus.open(fileTarget), fileTarget);
  const controller = new AbortController();
  const items = providers[0].resolve(mapped.value);
  assert.deepEqual(items.map(i => i.id), ['float', 'fullscreen', 'shortcut', 'locate', 'reveal', 'system', 'path']);
  assert.deepEqual(items.slice(0, 4).map(item => item.label),
    ['小窗打开', '最大化预览', '固定到侧列', '定位文件位置']);
  assert.equal(items[3].separatorBefore, true);
  assert.equal(items[4].separatorBefore, false);
  const extra = await providers[1].resolve(mapped.value, controller.signal);
  assert.deepEqual(extra.map(i => i.label), ['另存为…']);
  controller.abort();
  extra[0].run();
  await Promise.resolve();
  assert.deepEqual(selected, ['file-actions.file/saveAs']);
  assert.equal(disposed, true);
  remove();
  assert.equal(menus.open, open);
  assert.equal(providers.length, 0);
});

test('uploaded files are scoped to the exact chat node and file position, not just a name', () => {
  const cards = ['a','b'].map(() => ({
    title: 'report.pdf', closest: () => ({ dataset: { chatNodeKey: 'turn-1' } }),
    parentElement: { querySelectorAll: () => cards },
  }));
  const file = attachmentId => ({ type: 'file', attachment: { name: 'report.pdf', attachmentId } });
  const content = [file('first'), { type: 'image', attachment: {} }, file('second')];
  const nodes = { source: key => key === 'turn-1' && { getSnapshot: () => ({ data: { content } }) } };
  const sessions = { binding: id => id === 'one' && {} };
  const uiConversation = { binding: () => ({ target: () => ({ getSnapshot: () => ({ nodes }) }) }) };
  const scope = { get: name => ({ sessions, uiConversation })[name] };
  assert.equal(uploadedFile(scope, cards[1], 'one').attachmentId, 'second');
  assert.equal(uploadedFile(scope, cards[0], 'one').attachmentId, 'first');
  assert.equal(uploadedFile(scope, cards[0], 'two'), undefined);
  cards[0].title = 'other.pdf';
  assert.equal(uploadedFile(scope, cards[0], 'one'), undefined);
  content.shift();
  assert.equal(uploadedFile(scope, cards[1], 'one'), undefined);
});

test('capture survives a browser microtask and reroutes a cached DSH opener exactly once', async t => {
  const { handlers } = setup();
  const previous = globalThis.document;
  const doc = Object.assign(new EventTarget(), { activeElement: null });
  globalThis.document = doc;
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  let session = 'one', active, listener;
  const calls = [];
  const cached = (target, point) => { calls.push([target, point]); active = target; listener?.(); };
  const menus = {
    register: () => () => {}, resolve() {}, open: cached,
    active: { getSnapshot: () => active, subscribe(fn) { listener = fn; return () => { listener = null; }; } },
  };
  const remove = installConversationFileMenu({ contextMenus: menus, slots: { inject() {} } }, handlers);
  t.after(remove);
  doc.closest = selector => selector === '[data-conversation-content]' && { dataset: { conversationSession: session } };
  const point = { x: 81, y: 92 };
  const gesture = () => doc.dispatchEvent(Object.assign(new Event('contextmenu'), { clientX: point.x, clientY: point.y }));
  const file = { kind: 'file', value };
  gesture();
  await Promise.resolve();
  menus.open(file, point);
  await Promise.resolve();
  assert.equal(calls.length, 1);
  assert.equal(active.value, file);
  gesture();
  cached(file, point);
  await Promise.resolve();
  assert.equal(calls.length, 3);
  assert.equal(active.value, file);
  assert.deepEqual(calls.at(-1)[1], point);
  gesture();
  cached(file, point);
  session = 'two';
  await Promise.resolve();
  assert.equal(active, file);
  session = 'one';
  await new Promise(resolve => setTimeout(resolve, 5));
  menus.open(file, point);
  assert.equal(active, file);
});
