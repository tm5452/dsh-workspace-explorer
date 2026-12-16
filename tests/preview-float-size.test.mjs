import assert from 'node:assert/strict';
import test from 'node:test';
import { previewFloatSize, previewFloatCenter, previewFloatBlurPercent, placePreviewFloat } from '../src/client/preview-float-size.js';
const viewport = { width: 1400, height: 900, top: 44 };
test('side-button baseline keeps 40% and accounts for the 44px media header', () => {
  assert.equal(previewFloatBlurPercent, 40);
  for (const aspect of [16/9, 9/16, 1/50, 50]) {
    const { width, height } = previewFloatSize(viewport, 40, aspect);
    assert.ok(width <= viewport.width && height <= viewport.height - viewport.top);
    assert.ok(Math.abs(width / (height - 44) - aspect) < 1e-8);
    assert.ok(width * height <= viewport.width * viewport.height * 0.4 + 0.001);
  }
});
test('non-media float fits viewport and centers in remaining area', () => {
  assert.deepEqual(previewFloatCenter(viewport, 400), { x: 500, y: 450 });
  const size = previewFloatSize(viewport, 40);
  assert.ok(Math.abs(size.width * size.height - 504000) < 1e-6);
  const position = placePreviewFloat(size, viewport, { x: -10, y: -20 });
  assert.equal(position.x, 0);
  assert.equal(position.y, 44);
});
