import test from 'node:test';
import assert from 'node:assert/strict';
import { dictionaries, currentLanguage, installLocale, localText, t, previewText } from '../src/locales/index.js';
import { previewActions } from '../src/ui/preview-actions.js';
import { tabScopes } from '../src/client/preferences.js';

test('translations cover the same keys and preserve parameters', () => {
  const params = s => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [id, dict] of Object.entries(dictionaries)) {
    assert.deepEqual(Object.keys(dict), Object.keys(dictionaries.en));
    for (const [key, text] of Object.entries(dict)) {
      assert.deepEqual(params(text), params(dictionaries.en[key]), id + ' ' + key);
      assert.ok(text.trim(), id + ' ' + key);
    }
  }
});

test('host language wins, updates existing actions and releases subscriptions', () => {
  let active = 'ru', listener, registered;
  const disposers = [];
  const service = {
    register(ns, dict) { registered = dict; return () => { registered = null; }; },
    bind() { return key => (registered[active] ?? registered.en)[key] ?? key; },
    getSnapshot() { return { active }; },
    subscribe(fn) { listener = fn; return () => { listener = null; }; },
  };
  const ctx = {
    locale: service,
    effect(fn) { disposers.push(fn()); },
    inject(names, fn) { assert.deepEqual(names, ['locale']); fn(this); },
  };
  installLocale(ctx);
  try {
    assert.equal(t('ui.rename'), 'Переименовать');
    assert.equal(localText('C:/删除.txt'), 'C:/删除.txt');
    for (active of Object.keys(dictionaries)) {
      listener();
      assert.equal(currentLanguage(), active);
      assert.equal(previewActions.fullscreen[0], dictionaries[active]['ui.maximizePreview']);
      assert.equal(tabScopes.global, dictionaries[active]['ui.independent']);
      assert.equal(previewText('common.loading'), dictionaries[active]['preview.common.loading']);
    }
    active = 'it';
    listener();
    assert.equal(t('ui.rename'), 'Rename');
  } finally { disposers.reverse().forEach(dispose => dispose()); }
  assert.equal(listener, null);
  assert.equal(registered, null);
});

test('legacy clients follow the document language without writing preferences', () => {
  const previous = globalThis.document;
  globalThis.document = { documentElement: { lang: 'zh-CN' } };
  let dispose;
  try {
    installLocale({ effect(fn) { dispose = fn(); }, inject() {} });
    assert.equal(t('ui.rename'), '重命名');
    assert.equal(t('ui.lineColumn', { p0: 5, p1: 3 }), '第 5 行第 3 列');
  } finally { dispose?.(); globalThis.document = previous; }
});
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('all source message references resolve, with no translation model markers', () => {
  for (const folder of ['client', 'ui']) {
    const dir = new URL('../src/' + folder + '/', import.meta.url);
    for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
      const code = readFileSync(new URL(file, dir), 'utf8');
      for (const [, key] of code.matchAll(/trExplorer\('([^']+)'/g)) {
        assert.ok(Object.hasOwn(dictionaries.en, key), file + ' ' + key);
      }
    }
  }
  for (const dict of Object.values(dictionaries)) assert.doesNotMatch(JSON.stringify(dict), /__[a-z]{2}__|\uFFFD/);
});

test('built plugin switches settings label without reinstalling the plugin', () => {
  let plugin, active = 'zh', notify, title;
  const react = { Component: class {}, createContext: () => ({}), memo: fn => fn, createElement: () => null };
  const window = { __ModuleLoader__: { load(value) { plugin = value.factory(name => name === 'react' ? react : {}); } } };
  const location = new URL('dsh-app://app/');
  runInNewContext(readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8'),
    { window, location, localStorage: { getItem: () => null }, navigator: { platform: 'Win32' }, URL, URLSearchParams, TextDecoder, TextEncoder, console });
  const disposers = [];
  let dict;
  const ctx = {
    effect(fn) { disposers.push(fn()); },
    inject(names, fn) { if (names.includes('locale')) fn(ctx); },
    locale: {
      register(ns, value) { dict = value; return () => {}; },
      bind() { return key => dict[active][key]; },
      subscribe(fn) { notify = fn; return () => {}; },
      getSnapshot() { return { active }; },
    },
    slots: { inject(name, fn) { return fn(); }, register(entry) { if (entry.label) title = entry.label; return () => {}; } },
  };
  plugin.apply(ctx);
  assert.equal(title(), '电脑文件资源管理器');
  active = 'ru';
  notify();
  assert.equal(title(), 'Проводник');
  active = 'en';
  notify();
  assert.equal(title(), 'File Explorer');
  for (const dispose of disposers.reverse()) dispose?.();
});
