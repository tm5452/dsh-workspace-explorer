import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreferences, fileOpenPresets, matchingFileOpenPreset } from '../src/client/preferences.js';

function openPreferences(t, saved) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => saved ? JSON.stringify(saved) : null, setItem() {} },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  return createPreferences();
}

test('file gutter defaults, bounds and saved values are independent of opening presets', t => {
  const prefs = openPreferences(t, { fileGutter: 13 });
  assert.equal(prefs.get().fileGutter, 13);
  for (const fileGutter of [0, 1, 48]) {
    prefs.update({ fileGutter });
    prefs.update(fileOpenPresets[1].settings);
    assert.equal(prefs.get().fileGutter, fileGutter);
  }
  for (const fileGutter of [undefined, null, -1, 49, 2.5, 'bad']) {
    prefs.update({ fileGutter });
    assert.equal(prefs.get().fileGutter, 24);
  }
});

test('fresh settings match the first window preset while browse still opens files externally', t => {
  const preferences = openPreferences(t);
  const [first, browse] = fileOpenPresets;
  assert.equal(matchingFileOpenPreset(preferences.get()), first);
  assert.equal(first.label, '默认');
  assert.equal(first.description, '适合大多数工作和文件内容都在dsh中完成的用户。');
  assert.deepEqual(first.settings, { conversationFileView: 'window', fileDoubleClick: 'preview', bottomPreviewMode: 'click' });
  assert.equal(browse.label, '浏览后细看');
  assert.equal(browse.description, '适合大多数文件内容不需要在dsh里查看的用户。');
  assert.deepEqual(fileOpenPresets.map(preset => preset.settings.fileDoubleClick),
    ['preview', 'native', 'fullscreen']);
});

test('saved file behavior stays unchanged until the user selects the updated preset', t => {
  const preferences = openPreferences(t, { fileDoubleClick: 'preview', bottomPreviewMode: 'closed', inlinePreviewAction: 'maximized' });
  assert.equal(preferences.get().fileDoubleClick, 'preview');
  assert.equal(preferences.get().bottomPreviewMode, 'closed');
  assert.equal(Object.hasOwn(preferences.get(), 'inlinePreviewAction'), false);
  const browse = fileOpenPresets.find(preset => preset.label === '浏览后细看');
  preferences.update(browse.settings);
  assert.equal(preferences.get().fileDoubleClick, 'native');
  assert.equal(preferences.get().bottomPreviewMode, 'click');
});

test('legacy sidebar ratios coexist with bounded fixed width settings', t => {
  const prefs = openPreferences(t, { initialSidebarPercent: 43 });
  assert.equal(prefs.get().sidebarWidthMode, 'ratio');
  assert.equal(prefs.get().initialSidebarPixels, 500);
  for (const px of [50, 100, 300, 350, 950, 1500, 0, 299, 349, 1550]) {
    prefs.update({ sidebarWidthMode: 'fixed', initialSidebarPixels: px });
    assert.equal(prefs.get().sidebarWidthMode, 'fixed');
    assert.equal(prefs.get().initialSidebarPixels, [50, 100, 300, 350, 950, 1500].includes(px) ? px : 500);
    assert.equal(prefs.get().initialSidebarPercent, 43);
  }
  prefs.update({ sidebarWidthMode: 'unknown' });
  assert.equal(prefs.get().sidebarWidthMode, 'ratio');
});

test('old sidebar choices migrate to floats without changing the bottom pane', t => {
  const prefs = openPreferences(t, {conversationFileView:'full', fileDoubleClick:'sidebar', bottomPreviewMode:'closed'}).get();
  assert.equal(prefs.conversationFileView, 'window');
  assert.equal(prefs.fileDoubleClick, 'preview');
  assert.equal(prefs.bottomPreviewMode, 'closed');
});
