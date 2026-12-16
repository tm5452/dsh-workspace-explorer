import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { resolveObjectURL } from 'node:buffer';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { registerDesktopFiles } from '../src/host/files.js';
import { prepareOfficeFrame } from '../src/ui/office-frame.js';

async function setup(t) {
  const base = resolve(tmpdir());
  const root = await mkdtemp(join(base, 'dwe-page-test-'));
  const routes = new Map(), cleanup = [];
  registerDesktopFiles({
    connection:{ fetch:{ register: route => routes.set(route.path, route) } },
    effect: setup => cleanup.push(setup()),
  });
  t.after(async () => {
    for (const release of cleanup) await release?.();
    if (dirname(resolve(root)) === base && root.startsWith(join(base,'dwe-page-test-')))
      await rm(root,{recursive:true,force:true,maxRetries:3});
  });
  function send(url, opts) {
    const request = new Request(new URL(url, 'http://localhost'), opts);
    return routes.get(new URL(request.url).pathname).fetch(request);
  }
  const post = (operation, path, args = {}) => send('/api/dsh.workspaceExplorer', {
    method:'POST',headers:{'content-type':'application/json','x-dsh-workspace-explorer':'1'},
    body:JSON.stringify({operation, path, workspace:root, ...args}),
  });
  return { root, post, send };
}

test('recursive pages include folders and deep files past 300, resume, resize and stay in scope', async t => {
  const { root, post } = await setup(t);
  const dir = join(root, 'start'), sub = join(dir,'hit-folder'), deep = join(sub,'inner');
  await mkdir(deep, {recursive:true});
  await writeFile(join(root,'hit-outside.txt'),'outside');
  for (let i=0; i<305; i+=20)
    await Promise.all(Array.from({length:Math.min(305-i,20)}, (_,j) => writeFile(join(deep,'hit-'+(i+j)+'.md'),'abc')));
  async function page(offset, limit, cursor) {
    const res = await post('search', dir, { query:'HIT', offset, limit, cursor });
    assert.equal(res.status, 200);
    return res.json();
  }
  const first = await page(0, 7);
  assert.equal(first.matches[0].type, 'directory');
  assert.equal(first.matches[0].path, sub);
  assert.equal(first.total, undefined);
  assert.equal(first.hasMore, true);
  assert.equal(first.matches.length, 7);
  const { cursor } = first;
  assert.equal((await post('search',root,{query:'hit',cursor})).status,400);
  assert.equal((await post('search',dirname(root),{query:'hit'})).status,403);
  assert.equal((await post('search',dir,{query:'hit',limit:0})).status,400);
  const results = [...first.matches];
  while (results.length<306) {
    const next = await page(results.length, 23, cursor);
    assert.equal(next.cursor, cursor);
    assert.ok(next.matches.length > 0 && next.matches.length <= 23);
    results.push(...next.matches);
    if (!next.hasMore) { assert.equal(next.total,306); break; }
  }
  assert.equal(new Set(results.map(r=>r.path)).size,306);
  assert.ok(results.slice(1).every(r=>dirname(r.path)===deep && r.type==='file' && r.size===3));
  assert.deepEqual((await page(5, 9, cursor)).matches,results.slice(5,14));
  const last = await page(320, 16, cursor);
  assert.equal(last.offset,304);
  assert.equal(last.matches.length,2);
  await post('release-search', null, {cursor});
  const restarted = await page(0, 7, cursor);
  assert.notEqual(restarted.cursor, cursor);
});

test('the desktop parent prepares an Office frame without paths or tickets, and releases object URLs', async t => {
  const {root, post, send} = await setup(t);
  t.mock.method(globalThis,'fetch',send);
  for (const extension of ['docx','xlsx','xlsm','XLSM','pptx','doc','xls','ppt']) {
    const file = join(root, '私有文档 & test.' + extension);
    await writeFile(file, 'file-content');
    const source = await (await post('office-preview',file)).json();
    const frame = await prepareOfficeFrame(source,new AbortController().signal);
    assert.equal(await frame.file.text(),'file-content');
    assert.ok(!frame.document.includes(source.ticket));
    assert.doesNotMatch(frame.document,/私有文档|file-content|src="\?file=/);
    assert.match(frame.document,/Content-Security-Policy/);
    const urls = [...frame.document.matchAll(/src="(blob:[^"]+)"/g)].map(m=>m[1]);
    assert.equal(urls.length,2);
    assert.ok(urls.every(url => resolveObjectURL(url)?.size));
    frame.dispose();
    assert.ok(urls.every(url => !resolveObjectURL(url)));
    await post('release-preview',source.ticket);
    assert.equal((await send(source.url)).status,403);
  }
});

test('Office document change and cancellation are reported before rendering stale content', async t => {
  const {root,post,send} = await setup(t);
  t.mock.method(globalThis,'fetch',send);
  const path = join(root,'draft.docx');
  await writeFile(path,'sample');
  const ticket = await (await post('office-preview',path)).json();
  await writeFile(path,'updated sample');
  await assert.rejects(prepareOfficeFrame(ticket,new AbortController().signal),{status:409});
  const latest = await (await post('office-preview',path)).json();
  await assert.rejects(prepareOfficeFrame(latest,AbortSignal.abort()),{name:'AbortError'});
});
