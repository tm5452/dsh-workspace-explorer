import assert from 'node:assert/strict';
import test from 'node:test';
import { previewFloatSize, previewFloatCenter, previewFloatBlurPercent, visibleFloatRect, dockKitFloatRect, placePreviewFloat, resizePreviewFloat } from '../src/client/preview-float-size.js';
const viewport = { width: 1400, height: 900, top: 44 };
test('preview edges resize only their axes and the left grip anchors the top right', () => {
  const start = { x: 320, y: 160, width: 500, height: 300 };
  const resize = (edge, dx = -50, dy = 60) => resizePreviewFloat(start, viewport, edge, dx, dy);
  assert.deepEqual(resize('left'), { ...start, x: 270, width: 550 });
  assert.deepEqual(resize('right'), { ...start, width: 450 });
  assert.deepEqual(resize('bottom'), { ...start, height: 360 });
  assert.deepEqual(resize('bottom-left'), { x: 270, y: 160, width: 550, height: 360 });
  assert.deepEqual(resize('bottom-left', 999, -999), { x: 600, y: 160, width: 220, height: 140 });
  assert.deepEqual(resize('bottom-left', -999, 999), { x: 0, y: 160, width: 820, height: 696 });
  assert.equal(resize('right', 999).width, 1080);
});
test('a new audio window uses the compact visible size regardless of the area preference', () => {
  for (const percent of [20, 40, 80]) {
    const size = previewFloatSize(viewport, percent, undefined, true);
    assert.deepEqual(size, { width: 380, height: 140 });
    assert.deepEqual(visibleFloatRect(dockKitFloatRect(size, viewport), viewport), size);
  }
  assert.deepEqual(previewFloatSize({width:320,height:192,top:32},40,undefined,true), {width:320,height:128});
});
test('side-button baseline keeps 40% and accounts for the 44px media header', () => {
  assert.equal(previewFloatBlurPercent, 40);
  for (const aspect of [16/9, 9/16, 1/50, 50]) {
    const { width, height } = previewFloatSize(viewport, 40, aspect);
    assert.ok(width <= viewport.width && height <= viewport.height - 2 * viewport.top);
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

test('both edges of a normal float reserve the host titlebar inset, including tall media', () => {
  for (const aspect of [undefined, 0.2, 0.7]) {
    const size = previewFloatSize(viewport, 100, aspect);
    assert.equal(size.height, 812);
    assert.equal(placePreviewFloat(size, viewport, { x: 500, y: 800 }).y, 44);
  }
  assert.deepEqual(placePreviewFloat({ x: 25, y: 600, width: 420, height: 350 }, viewport),
    { x: 25, y: 506, width: 420, height: 350 });
});

test('DockKit owns the spring and sees the bottom gap, while the rendered box excludes it', () => {
  const visible = { x: 12, y: 456, width: 420, height: 400 };
  const native = dockKitFloatRect(visible, viewport);
  assert.equal(native.y + native.height, viewport.height);
  assert.deepEqual(visibleFloatRect(native, viewport), visible);
  // Live coordinates may overshoot either edge. Keep them intact.
  for (const y of [-15, 520]) {
    const live = visibleFloatRect({ ...native, y }, viewport);
    assert.deepEqual(live, { ...visible, y });
  }
  assert.deepEqual(dockKitFloatRect(visible, { ...viewport, top: 0 }), visible);
});
