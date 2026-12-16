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

test('a fresh installation uses native double-click with the browse preset', t => {
  const preferences = openPreferences(t);
  assert.equal(preferences.get().fileDoubleClick, 'native');
  assert.equal(preferences.get().bottomPreviewMode, 'click');
  assert.equal(matchingFileOpenPreset(preferences.get())?.label, '浏览后细看');
  assert.deepEqual(fileOpenPresets.map(preset => preset.settings.fileDoubleClick),
    ['native', 'sidebar', 'preview', 'fullscreen']);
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
