import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreferences, fileOpenActions } from '../src/client/preferences.js';

const preferenceKey = 'dsh-workspace-explorer.preferences';

function mockStorage(t, seed) {
  const map = new Map(seed === undefined ? [] : [[preferenceKey, JSON.stringify(seed)]]);
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  return map;
}

test('opening a file previews it until the user chooses the system application', t => {
  mockStorage(t);
  const preferences = createPreferences();
  assert.equal(preferences.get().fileOpen, 'preview');
  assert.equal(preferences.get().fileDoubleClick, 'preview');
  preferences.update({ fileOpen: 'native' });
  assert.equal(preferences.get().fileOpen, 'native');
  assert.equal(createPreferences().get().fileOpen, 'native');
});

test('an unknown opening mode falls back to the built-in preview', t => {
  mockStorage(t, { fileOpen: 'browser', fileDoubleClick: 'native' });
  const preferences = createPreferences();
  assert.equal(preferences.get().fileOpen, 'preview');
  // A later save keeps the previously configured double-click action intact.
  assert.equal(preferences.get().fileDoubleClick, 'native');
});

test('both opening modes are offered in settings', () => {
  assert.deepEqual(Object.keys(fileOpenActions), ['preview', 'native']);
});
