import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { registerDesktopFiles, scanWindowsDrives } from '../src/host/files.js';
import { emptySelection, selectEntries, selectOne, pruneSelection, pasteDestination, distinctName, distinctNames,
  executablePath, affectedSearch } from '../src/ui/file-commands.js';
import { createPreferences, matchingFileOpenPreset, fileOpenPresets } from '../src/client/preferences.js';

const entries = ['D:\\Base\\report.txt', 'D:\\Base\\draft\\report.txt', 'D:\\Base\\a.txt']
  .map(path => ({ path, type: 'file' }));
test('same names stay separate and range is ordered by display paths', () => {
  const selected = selectEntries(emptySelection, entries[1], entries, false, false);
  assert.equal(pruneSelection(selected, [entries[0]]).keys.size, 0);
  assert.equal(pruneSelection(selected, [entries[1]]).keys.size, 1);
  assert.equal(selectEntries(selected, entries[0], entries, false, true).keys.size, 2);
  assert.equal(selectEntries(selected, entries[2], entries, true, false).keys.size, 2);
  assert.notDeepEqual(selectOne('/dir/A'), selectOne('/dir/a'));
});
test('paste targets are explicit and search cannot accept paste', () => {
  const folder = { path: '/dir/draft', type: 'directory' };
  assert.equal(pasteDestination('/dir', folder, true), null);
  assert.equal(pasteDestination('/dir', entries[1], true), null);
  assert.equal(pasteDestination('/dir', folder, false), folder.path);
  assert.equal(pasteDestination('/dir', entries[1], false), '/dir');
  assert.equal(affectedSearch('/dir', ['/dir/draft'], []), true);
  assert.equal(affectedSearch('/dir', ['/directory'], []), false);
});
test('short labels expand only when needed', () => {
  const paths = ['/a/work/docs','/b/work/docs','/a/work/docs','/x/test'];
  assert.equal(distinctName(paths[3], paths, 3), 'test');
  const labels = paths.map((p,i) => distinctName(p, paths, i));
  assert.equal(new Set(labels).size, paths.length);
  assert.deepEqual(distinctNames(paths), labels);
  assert.equal(executablePath('hello.cmd'), true);
  assert.equal(executablePath('hello.cmd.txt'), false);
});
test('settings keep legacy actions and correctly map each preset', () => {
  const prefs = createPreferences();
  assert.equal(prefs.get().previewFloatPercent, 40);
  assert.equal(prefs.get().quickFloatMinimize, 'blank');
  prefs.update({ quickFloatMinimize: 'composer', previewFloatPercent: 55 });
  for (const preset of fileOpenPresets) {
    prefs.update(preset.settings);
    assert.equal(matchingFileOpenPreset(prefs.get()), preset);
    assert.equal(prefs.get().quickFloatMinimize, 'composer');
    assert.equal(prefs.get().previewFloatPercent, 55);
  }
});
test('a slow Windows PowerShell start still returns only valid drive roots', async () => {
  const roots = await scanWindowsDrives(async (exe, args, options) => {
    assert.ok(exe.endsWith('\\WindowsPowerShell\\v1.0\\powershell.exe'));
    assert.ok(options.windowsHide);
    assert.ok(args.includes('-NonInteractive'));
    assert.match(args.at(-1), /'Fixed','Removable','CDRom','Ram'/);
    if (options.timeout < 5300) throw Object.assign(new Error(), { killed: true, signal: 'SIGTERM' });
    return { stdout: 'D:\\\r\nC:\\\r\nC:\\folder\r\n\\\\host\\share\r\n' };
  });
  assert.deepEqual(roots, ['C:\\', 'D:\\']);
});

test('Windows scan failures distinguish timeouts from launch errors without granting drive access', async () => {
  for (const [info, message] of [
    [{ killed: true, signal: 'SIGTERM' }, /超时/],
    [{ code: 'ENOENT' }, /无法启动/],
    [{ code: 'EACCES' }, /无法启动/],
    [{ code: 1 }, /无法获取本机盘符/],
  ]) {
    await assert.rejects(scanWindowsDrives(async () => { throw Object.assign(new Error(), info); }),
      { status: 503, message });
  }
});

test('desktop route creates only requested folders and checks boundaries, collisions and search metadata', async t => {
  const base = resolve(tmpdir());
  const root = await mkdtemp(join(base,'dwe-beta-check-'));
  assert.equal(dirname(resolve(root)), base);
  t.after(async () => {
    if (dirname(resolve(root)) === base && root.startsWith(join(base, 'dwe-beta-check-'))) await rm(root, {recursive:true,force:true});
  });
  const routes = new Map();
  const attachments = { fileHostPath: ref => ref.attachmentId === 'known' ? join(root,'demo.md') : undefined };
  registerDesktopFiles({ get: name => name === 'attachments' ? attachments : undefined,
    connection:{fetch:{register: route => routes.set(route.path,route)}} });
  const endpoint='/api/dsh.workspaceExplorer';
  async function request(operation, path, extra={}) {
    const response = await routes.get(endpoint).fetch(new Request('http://localhost'+endpoint,{
      method:'POST',headers:{'content-type':'application/json','x-dsh-workspace-explorer':'1'},
      body:JSON.stringify({operation,path,workspace:root,...extra})
    }));
    return {code:response.status, data:await response.json()};
  }
  const first = await request('create-folder',root,{name:'草稿 01'});
  assert.equal(first.code,201,JSON.stringify(first));
  assert.equal(first.data.path,join(root,'草稿 01'));
  assert.equal((await request('create-folder',root,{name:'草稿 01'})).code,409);
  for (const name of ['..','.','../X','a/b','a\\b','','   ']) {
    assert.ok((await request('create-folder',root,{name})).code >= 400);
  }
  assert.equal((await request('locate',base)).code,403);
  assert.deepEqual(await readdir(root), ['草稿 01']);
  await writeFile(join(root,'demo.md'),'123');
  await writeFile(join(first.data.path,'demo.md'),'12345');
  const ref = { attachmentId: 'known', name: 'demo.md', bytes: 3 };
  const locate = (changes, options) => request('locate-attachment', { ...ref, ...changes }, options);
  assert.deepEqual((await locate()).data, { path: join(root,'demo.md') });
  assert.equal((await locate({ bytes: 7 })).code, 409);
  assert.equal((await locate({ name: 'other.md' })).code, 409);
  assert.equal((await locate({ attachmentId: 'absent' })).code, 404);
  assert.equal((await locate({ name: '../demo.md' })).code, 400);
  assert.equal((await locate({}, { workspace: first.data.path })).code, 403);
  const search = await request('search',root,{query:'demo'});
  assert.deepEqual(search.data.matches.map(m=>m.size).sort(), [3,5]);
  assert.equal((await request('list',root,{limit:4000})).data.entries.length,2);
});
