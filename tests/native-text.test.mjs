import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supportsTextEditing, editorSelection, loadNativeText, saveNativeText } from '../src/client/native-text.js';

const path = 'C:/项目/脚本.ps1';
function source(content, meta = {}) {
  const data = new Blob([content]);
  return { async readBytes(id, location, options) {
    assert.equal(id, 'session');
    assert.deepEqual(location, { path });
    assert.deepEqual(options, {});
    return { ok: true, value: { data, version: 'base', bytes: data.size, offset: 0, eof: true, ...meta } };
  } };
}
const load = files => loadNativeText(files, 'session', path, new AbortController().signal);

test('native text preserves UTF-8 BOM, Unicode and line endings through versioned saves', async () => {
  for (const sample of ['\uFEFF中文\r\n😃\r\n', 'a\nb\n', 'a\r\nb\n', '']) {
    const files = source(sample);
    const document = await load(files);
    let version = 'base';
    files.writeBytes = async (id, location, data, options) => {
      assert.equal(id, 'session');
      assert.deepEqual(location, { path });
      assert.deepEqual(options, { kind: 'replace', baseVersion: version });
      assert.equal(Buffer.from(data, 'base64').toString(), sample + '新');
      version += '+';
      return { ok: true, value: { version } };
    };
    const text = document.text + '新';
    for (let i = 0; i < 2; i++) {
      assert.equal(await saveNativeText(files, 'session', path, document, text), undefined);
      assert.equal(document.version, version);
      assert.equal(document.text, text);
    }
  }
});

test('incomplete, invalid, binary, unauthorized or unversioned content cannot enter edit mode', async () => {
  for (const files of [source('a', { offset: 1 }), source('a', { eof: false }), source('a', { bytes: 2 }),
    source('a', { version: undefined }), source('a\0b'), { readBytes: async () => ({ ok: false }) }]) {
    assert.equal(await load(files), undefined);
  }
  await assert.rejects(load(source(Uint8Array.of(0xff, 0xfe))), TypeError);
});

test('native save never retries a conflict as an overwrite or create', async () => {
  const document = await load(source('old'));
  let calls = 0;
  const files = { writeBytes: async () => {
    calls++;
    return { ok: false, error: { code: 'workspace-file/conflict' } };
  } };
  assert.equal(await saveNativeText(files, 'session', path, document, 'changed'), 'ui.editConflict');
  assert.equal(calls, 1);
  assert.equal(document.text, 'old');
  assert.equal(document.version, 'base');
});

test('native quotes use current document offsets across virtual lines, including backward selections', () => {
  const main = { from: 1, to: 6, head: 1 };
  const view = { state: { selection: { main }, sliceDoc: (a,b) => 'abc\ndef'.slice(a,b),
    doc: { lineAt: at => at < 4 ? { number: 1, from: 0 } : { number: 2, from: 4 } } },
    coordsAtPos: at => ({ left: at, right: at, top: 3, bottom: 21 }) };
  assert.deepEqual(editorSelection(view), { text: 'bc\nde', start: [1,2], end: [2,2],
    rect: { left: 1, width: 0, top: 3, height: 18 } });
  main.to = 1;
  assert.equal(editorSelection(view), undefined);
});

test('read-only gateways and missing or inaccessible file APIs never enable editing', () => {
  const old = { readBytes() {} };
  assert.equal(supportsTextEditing(old), false);
  assert.equal(supportsTextEditing(undefined), false);
  assert.equal(supportsTextEditing({ ...old, get writeBytes() { throw Error('not declared'); } }), false);
  assert.equal(supportsTextEditing({ ...old, writeBytes() {} }), true);
});
