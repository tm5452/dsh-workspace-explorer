import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRemoteAccess, fileRequestKind } from '../src/host/remote-access.js';
import { registerDesktopFiles } from '../src/host/files.js';
import { apply } from '../lib/index.js';
import { webFilesCapability, desktopFilesCapability, remoteFilesCapability, isDesktopFilesPage, isRemoteWebUI, isRemoteFilesPage } from '../src/desktop-capability.js';
import { pdfAssetsPath, officeAssetsPath } from '../src/document-types.js';

test('remote UI requires both host capabilities and a web page', t => {
  t.after(() => { delete globalThis[desktopFilesCapability]; delete globalThis[remoteFilesCapability]; });
  assert.ok(isDesktopFilesPage(new URL('dsh-app://app/')));
  const remote = new URL('https://desktop.example:5443/');
  globalThis[desktopFilesCapability] = true;
  assert.ok(isDesktopFilesPage(new URL('http://localhost:8000/')));
  assert.ok(isRemoteWebUI(remote), 'settings notice remains available without remote file access');
  assert.ok(!isRemoteWebUI(new URL('http://localhost:8000/')));
  assert.ok(!isDesktopFilesPage(remote) && !isRemoteFilesPage(remote));
  globalThis[remoteFilesCapability] = true;
  assert.ok(isRemoteFilesPage(remote) && !isDesktopFilesPage(remote));
  assert.ok(!isRemoteFilesPage(new URL('file:///tmp/a')));
  globalThis[desktopFilesCapability] = false;
  assert.ok(!isRemoteWebUI(remote) && !isRemoteFilesPage(remote));
});

test('preserves desktop forwarders and checks the original Host on bridged requests', () => {
  const kind = headers => fileRequestKind(new Request('http://dsh.internal/api/test', { method: 'POST', headers }));
  assert.equal(kind({ host: '127.0.0.1:3000' }), 'local');
  assert.equal(kind({ host: '[::1]:555', origin: 'http://[::1]:555' }), 'local');
  assert.equal(kind({ host: 'localhost', origin: 'dsh-app://app' }), 'local');
  assert.equal(kind({ host: 'localhost', origin: 'https://desktop.example' }), undefined);
  assert.equal(kind({ host: 'desktop.example', origin: 'https://desktop.example', 'sec-fetch-site': 'same-origin' }), 'remote');
  assert.equal(kind({ host: 'desktop.example' }), undefined);
  assert.notEqual(kind({ host: 'localhost', origin: 'http://localhost', 'x-forwarded-for': '192.0.2.8' }), 'local');
});

test('only local settings enable remote files, persistence and revocation include preview tickets', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dwe-remote-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const access = createRemoteAccess(root);
  const routes = new Map();
  registerDesktopFiles({ connection: { fetch: { register: r => routes.set(r.path, r) } } }, access);
  const api = '/api/dsh.workspaceExplorer';
  const local = 'http://127.0.0.1:3000', remote = 'https://desktop.example';
  const send = (url, host, opts = {}) => routes.get(new URL(url, host).pathname).fetch(new Request(new URL(url, host), opts));
  const post = (host, operation, path, extra = {}) => send(api, host, {
    method: 'POST', headers: { origin: host, 'content-type': 'application/json', 'x-dsh-workspace-explorer': '1', ...extra },
    body: JSON.stringify(operation === 'remote-access' ? { operation, enabled: path } : { operation, path }),
  });
  const change = enabled => post(local, 'remote-access', enabled);
  const file = join(root, 'test.pdf');
  await writeFile(file, '%PDF-1.4');
  assert.deepEqual(await (await change()).json(), { enabled: false });
  assert.equal((await post(remote, 'list', root)).status, 403);
  assert.equal((await post(remote, 'remote-access', true)).status, 403);
  assert.equal((await change('true')).status, 400);
  assert.equal((await change(true)).status, 200);
  assert.equal(createRemoteAccess(root).enabled, true);
  assert.equal((await post(remote, 'remote-access', false)).status, 403);
  for (const headers of [{origin:'null'}, {origin:local}, {'sec-fetch-site':'cross-site'}, {'x-dsh-workspace-explorer':'0'}]) {
    assert.equal((await post(remote, 'list', root, headers)).status, 403);
  }
  assert.equal((await post(remote, 'list', root)).status, 200);
  const preview = await post(remote, 'document-preview', file);
  assert.equal(preview.status, 200);
  const ticket = await preview.json();
  const url = api + '/thumbnail?ticket=' + ticket.ticket;
  assert.equal((await send(url, remote)).status, 200);
  assert.equal((await change(false)).status, 200);
  assert.equal(createRemoteAccess(root).enabled, false);
  assert.equal((await post(remote, 'list', root)).status, 403);
  for (const path of [url, pdfAssetsPath + '?file=build/pdf.min.mjs', officeAssetsPath + '?file=viewer']) {
    assert.equal((await send(path, remote)).status, 403);
  }
  assert.equal((await post(local, 'list', root)).status, 200);
  await writeFile(join(root, '.dsh-workspace-explorer', 'remote-access.json'), 'invalid');
  assert.equal(createRemoteAccess(root).enabled, false);
});

test('all settings pages include both switches and only authorized clients register the sidebar', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  for (const [url, desktop, remote, web, expected] of [
    ['dsh-app://app/', false, false, false, true],
    ['https://remote.example/', true, false, false, false],
    ['https://remote.example/', true, true, false, true],
    ['http://localhost:3080/', false, false, false, false],
    ['http://[::1]:3080/', false, false, true, true],
    ['https://web.example/', false, false, true, true],
    ['https://unknown.example/', false, false, false, false],
  ]) {
    let plugin, settings, sidebar = false;
    const react = {
      Component: class {}, createContext: () => ({}), memo: fn => fn,
      createElement: (type, props, ...children) => ({ type, props, children }),
      useSyncExternalStore: (_, read) => read(), useId: () => 'test',
      useState: value => [value, () => {}], useEffect() {},
    };
    const window = { __ModuleLoader__: { load(value) {
      plugin = value.factory(name => name === 'react' ? react : {});
    } } };
    runInNewContext(code, {
      window, location: new URL(url),
      [desktopFilesCapability]: desktop, [remoteFilesCapability]: remote, [webFilesCapability]: web,
      navigator: { platform: 'iPhone', language: 'en' }, localStorage: { getItem: () => null },
      URL, URLSearchParams, TextDecoder, TextEncoder, console,
    });
    plugin.apply({
      effect: fn => fn(), inject(names) { if (names.includes('sidebarRightTabs')) sidebar = true; },
      slots: { inject: (_, fn) => fn(), register(entry, view) {
        if (entry.name === 'settings.section') settings = view;
      } },
    });
    assert.equal(sidebar, expected, url);
    const page = settings();
    const content = page.type(page.props).children;
    const css = content.find(child => child?.type === 'style').children[0];
    for (const selector of ['.dwe-preference-presets', '.dwe-preference-switch > svg', '.dwe-width-ticks', '.dwe-advanced']) {
      assert.ok(css.includes(selector), url + ' ' + selector);
    }
    assert.ok(!css.includes('[data-rightbar-col]'));
    const section = content.find(child => child?.type?.name === 'RemoteAccessSetting');
    const box = section.type().children[1];
    assert.equal(box.props.className, 'dwe-preference-rows');
    const rows = box.children.slice(0, 2);
    assert.deepEqual(Array.from(rows, row => row.props.label), ['Desktop remote control', 'Standalone WebUI']);
    for (const row of rows) assert.equal(row.type(row.props).children[1].props.disabled, true);
  }
});

test('standalone WebUI shares grants with the desktop but never inherits desktop remote access', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dwe-web-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const old = process.env.DSH_HOME;
  process.env.DSH_HOME = root;
  const routes = new Map(), desktop = new Map();
  const connection = map => ({ fetch: { register: route => map.set(route.path, route) } });
  const access = createRemoteAccess(root);
  access.set(true);
  registerDesktopFiles({ connection: connection(desktop) }, access);
  let inject;
  try {
    apply({
      get: () => ({ name: 'web' }),
      inject(names, setup) {
        assert.ok(names.includes('webApp'));
        setup({ connection: connection(routes), effect: fn => fn(), get: () => ({ host: '0.0.0.0' }),
          on(event, fn) { assert.equal(event, 'webserver/index-inject'); inject = fn; } });
      },
    });
  } finally {
    if (old === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = old;
  }
  function capabilities() {
    const table = [];
    inject(table);
    return Object.fromEntries(table.map(({ name, value }) => [name, value]));
  }
  const api = '/api/dsh.workspaceExplorer';
  const post = (map, host, body, extra) => map.get(api).fetch(new Request('http://dsh.internal' + api, {
    method: 'POST', headers: { host, origin: 'http://' + host, 'content-type': 'application/json',
      'x-dsh-workspace-explorer': '1', ...extra }, body: JSON.stringify(body),
  }));
  const lan = '192.0.2.3:3080', local = 'localhost:3080';
  const settings = { operation: 'access-settings' };
  const change = (channel, enabled) => post(desktop, local, { ...settings, channel, enabled });
  const list = { operation: 'list', path: root };
  assert.deepEqual(capabilities(), {});
  assert.deepEqual(await (await post(routes, lan, settings)).json(), { desktop: true, web: false, canEdit: false, webConfig: 'DSH_HOME/.dsh-workspace-explorer/web-access.json' });
  for (const host of [local, lan, '[::1]:3080']) {
    assert.equal((await post(routes, host, list)).status, 403);
    assert.equal((await post(routes, host, { ...settings, channel: 'web', enabled: true })).status, 403);
  }
  assert.equal((await change('unknown', true)).status, 400);
  assert.equal((await change('web', true)).status, 200);
  assert.equal((await change('desktop', false)).status, 200);
  assert.equal((await post(desktop, lan, list)).status, 403);
  assert.equal(capabilities()[webFilesCapability], true);
  assert.equal(capabilities()[desktopFilesCapability], undefined);
  assert.equal((await post(routes, lan, list)).status, 200);
  assert.equal((await post(routes, lan, list, { origin: 'https://other.example' })).status, 403);
  assert.equal((await post(routes, lan, { operation: 'open-batch' })).status, 403);
  assert.equal((await post(routes, lan, { ...settings, channel: 'desktop', enabled: true })).status, 403);
  const path = join(root, 'test.pdf');
  await writeFile(path, '%PDF-1.4');
  const { ticket } = await (await post(routes, lan, { operation: 'document-preview', path })).json();
  const preview = () => routes.get(api + '/thumbnail').fetch(new Request('http://' + lan + api + '/thumbnail?ticket=' + ticket));
  assert.equal((await preview()).status, 200);
  await change('web', false);
  assert.deepEqual(capabilities(), {});
  assert.equal((await preview()).status, 403);
  assert.equal((await post(routes, lan, list)).status, 403);
  const loopback = createRemoteAccess(root, 'web', '::1');
  assert.ok(loopback.canEdit(new Request('http://[::1]:3080/')));
  assert.ok(!loopback.canEdit(new Request('http://[::1]:3080/', { headers: { forwarded: 'for=192.0.2.4' } })));
});

test('LAN HTTP pages can create tab IDs and copy paths without secure-context APIs', async t => {
  const { browserId, copyPathText } = await import('../src/browser-tools.js');
  assert.equal(browserId({ getRandomValues: bytes => bytes.fill(255) }), 'ffffffff-ffff-4fff-bfff-ffffffffffff');
  let selected, removed, focused;
  const input = { style: {}, select() { selected = this.value; }, remove() { removed = true; } };
  t.after(() => { delete globalThis.document; });
  globalThis.document = {
    activeElement: { focus() { focused = true; } }, createElement: () => input,
    body: { append() {} }, execCommand: name => name === 'copy',
  };
  await copyPathText('/tmp/example');
  assert.equal(selected, '/tmp/example');
  assert.ok(removed && focused);
});

test('web-only setup prepares an editable opt-in without replacing user decisions', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dwe-web-only-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const target = join(root, '.dsh-workspace-explorer', 'web-access.json');
  const web = () => createRemoteAccess(root, 'web', '192.0.2.3');
  const request = new Request('http://192.0.2.3:3080/');
  const server = web();
  assert.deepEqual(JSON.parse(await readFile(target, 'utf8')), { enabled: false });
  assert.equal(server.allows(request), false);
  assert.equal(server.canEdit(request), false);
  await writeFile(target, '\uFEFF{"enabled":true}');
  assert.ok(server.allows(request));
  assert.ok(web().allows(request));
  assert.equal(createRemoteAccess(root).enabled, false);
  await writeFile(target, 'broken');
  assert.equal(web().allows(request), false);
  assert.equal(await readFile(target, 'utf8'), 'broken');
  await writeFile(target, '{"enabled":false}');
  assert.equal(server.allows(request), false);
  const blockedHome = join(root, 'readonly');
  await writeFile(blockedHome, 'file');
  assert.equal(createRemoteAccess(blockedHome, 'web').allows(request), false);
});
