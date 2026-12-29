import test from 'node:test';
import assert from 'node:assert/strict';
import { installOutlineDismissal } from '../src/ui/office-frame.js';

test('Office outline preserves navigation and dismisses on document and host presses', () => {
  const host = new EventTarget();
  const doc = new EventTarget();
  doc.defaultView = new EventTarget();
  let clicks = 0;
  doc.querySelector = selector => {
    assert.equal(selector, '.de-outline .de-outline-head button');
    return { click: () => clicks++ };
  };
  const dispose = installOutlineDismissal(doc, host);
  const press = target => assert.ok(target.dispatchEvent(new Event('pointerdown', { cancelable: true })));
  for (const name of ['.de-outline', '.de-outline-toggle']) {
    doc.closest = selector => selector.split(', ').includes(name);
    press(doc);
  }
  assert.equal(clicks, 0);
  doc.closest = () => null;
  press(doc);
  assert.equal(clicks, 1);
  press(host);
  assert.equal(clicks, 2);
  doc.defaultView.dispatchEvent(new Event('blur'));
  assert.equal(clicks, 3);
  dispose();
  press(doc);
  press(host);
  doc.defaultView.dispatchEvent(new Event('blur'));
  assert.equal(clicks, 3);
});
