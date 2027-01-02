import test from 'node:test';
import assert from 'node:assert/strict';
import { bindWorkspaceFiles, resolveChatClick, statSessionFile } from '../src/client/session-file.js';
import { resourceAddress, sessionFilePath } from '../src/ui/navigation.js';

test('the shell stays usable without a file service and receives it only in an injected scope', () => {
  let attach, dispose, active;
  const scope = {
    get() { throw Error('cannot get property without inject'); },
    get remote() { throw Error('must use child scope'); },
    inject(keys, callback) {
      assert.deepEqual(keys, ['remote:workspaceFiles']);
      attach = callback;
    },
  };
  bindWorkspaceFiles(scope, files => { active = files; });
  assert.equal(active, undefined);
  const workspaceFiles = {};
  attach({ remote: { workspaceFiles }, effect(callback) { dispose = callback(); } });
  assert.equal(active, workspaceFiles);
  dispose();
  assert.equal(active, undefined);
});

for (const modern of [false, true]) {
  test('conversation file lookup uses ' + (modern ? 'WorkspaceLocation' : 'legacy path'), async () => {
    const calls = [];
    const workspaceFiles = { stat(...args) {
      calls.push(args);
      return { ok: true, value: { absolutePath: '/folder/a.txt', bytes: 8 } };
    } };
    const scope = { remote: { workspaceFiles }, get() { throw Error('undeclared service'); } };
    const { signal } = new AbortController();
    assert.deepEqual(await statSessionFile(scope, 's', 'a.txt', signal, modern ? workspaceFiles : undefined),
      { absolute: '/folder/a.txt', name: 'a.txt', size: 8 });
    assert.deepEqual(calls, [['s', modern ? { path: 'a.txt' } : 'a.txt', signal]]);
  });
}

test('failed or cancelled lookups never retry another route', async () => {
  const cancel = new AbortController();
  let calls = 0;
  const scope = { remote: { workspaceFiles: { stat() {
    if (++calls === 1) return { ok: false };
    cancel.abort();
    return { ok: true, value: { absolutePath: '/folder/a.txt' } };
  } } } };
  for (let i = 0; i < 3; i++) assert.equal(await statSessionFile(scope, 's', 'a.txt', cancel.signal), undefined);
  assert.equal(calls, 2);
});

test('a different execution host must not open the same local path', () => {
  const address = resourceAddress('/folder/a.txt', 's');
  assert.equal(sessionFilePath(address, 's'), '/folder/a.txt');
  assert.equal(sessionFilePath(address + '?host=other', 's'), null);
  assert.equal(sessionFilePath(address + '?line=4&host=other', 's'), null);
});

test('desktop chat opens the same local file as the context menu without depending on RPC', async () => {
  const signal = new AbortController().signal;
  const calls = [];
  const locate = async (path, s) => {
    calls.push([path, s]);
    return { type: 'file', path, name: '报告.pdf', size: 21 };
  };
  const request = { sessionId: 's', file: 'E:/资料/报告.pdf', desktopClick: true };
  const file = await resolveChatClick(request, signal, assert.fail, locate);
  assert.deepEqual(file, { absolute: 'E:\\资料\\报告.pdf', name: '报告.pdf', size: 21 });
  assert.deepEqual(calls, [[file.absolute, signal]]);
});

test('desktop file lookup cannot revive a cancelled click, directory or denied file', async () => {
  const cancel = new AbortController();
  const locate = async path => {
    if (path === '/slow') cancel.abort();
    if (path === '/denied') throw new Error('forbidden');
    return { path, type: path === '/folder' ? 'directory' : 'file' };
  };
  for (const file of ['/denied', '/folder', '/slow']) {
    const request = { sessionId: 's', file, desktopClick: true };
    assert.equal(await resolveChatClick(request, cancel.signal, assert.fail, locate), undefined);
  }
});

test('relative links and non-desktop opens still require the session service', async () => {
  const signal = new AbortController().signal;
  for (const [file, desktopClick] of [['a.txt', true], ['/a.txt', false]]) {
    const request = { sessionId: 's', file, desktopClick };
    assert.deepEqual(await resolveChatClick(request, signal, (...args) => args, assert.fail), ['s', file, signal]);
  }
});
