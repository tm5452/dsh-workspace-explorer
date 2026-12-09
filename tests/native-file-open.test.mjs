import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNativeFileOpener } from '../src/client/native-file-open.js';

function fixture() {
  const subscriptions = new Map();
  const ctx = {
    inject(dependencies, mount) {
      assert.equal(dependencies[0], 'remote');
      assert.equal(dependencies.length, 2);
      subscriptions.set(dependencies[1], mount);
    },
  };
  const open = createNativeFileOpener(ctx);
  function connect(namespace, service) {
    let cleanup;
    subscriptions.get('remote.' + namespace)({
      remote: {
        get [namespace]() { return service; },
      },
      effect(setup) { cleanup = setup(); },
    });
    return () => cleanup?.();
  }
  return { open, connect };
}

const file = 'C:\\学习资料\\文件 名.md';

test('old DSH opens and reveals files via the session service', async () => {
  const { open, connect } = fixture();
  const requests = [];
  const session = {
    openWorkspacePath(request) {
      assert.equal(this, session);
      requests.push(request);
      return { ok: true };
    },
  };
  connect('session', session);
  await open(file);
  await open(file, 'reveal');
  assert.deepEqual(requests, [{ path: file, action: undefined }, { path: file, action: 'reveal' }]);
});

test('new DSH opens and reveals without the old method', async () => {
  const { open, connect } = fixture();
  const requests = [];
  const desktopFiles = {
    open(request) {
      assert.equal(this, desktopFiles);
      requests.push(request);
      return { ok: true };
    },
  };
  connect('session', {});
  connect('desktopFiles', desktopFiles);
  await open(file);
  await open(file, 'reveal');
  assert.deepEqual(requests, [{ path: file, action: undefined }, { path: file, action: 'reveal' }]);
});

test('the new service takes priority only while it is available', async () => {
  const { open, connect } = fixture();
  const used = [];
  connect('session', { openWorkspacePath: () => { used.push('session'); return { ok: true }; } });
  await open(file);
  const disconnect = connect('desktopFiles', { open: () => { used.push('desktopFiles'); return { ok: true }; } });
  await open(file);
  disconnect();
  await open(file);
  assert.deepEqual(used, ['session', 'desktopFiles', 'session']);
});

test('a native error is reported without invoking the other opener', async () => {
  const { open, connect } = fixture();
  const failure = new Error('File not found');
  connect('session', { openWorkspacePath: () => assert.fail('must not retry on the legacy opener') });
  connect('desktopFiles', { open: () => ({ ok: false, error: failure }) });
  await assert.rejects(open(file, 'reveal'), error => error === failure);
});

test('a missing opening service reports a helpful error', async () => {
  const { open } = fixture();
  await assert.rejects(open(file), /当前 DSH 未提供本机文件打开接口/);
});
