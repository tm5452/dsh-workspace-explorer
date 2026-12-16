import assert from 'node:assert/strict';
import test from 'node:test';
import { exceedsPreviewFloatCoverage } from '../src/client/preview-float-backdrop.js';

const viewport = { width: 100, height: 100, top: 0 };
const rect = (x, y, width, height) => ({ x, y, width, height });

test('the backdrop requires more than 39 percent of the viewport', () => {
  assert.equal(exceedsPreviewFloatCoverage(viewport, []), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 39)]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 39.01)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 40)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(0, 0, 100, 41)]), true);
});

test('overlapping small windows contribute their combined area only once', () => {
  const first = rect(0, 0, 30, 80);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [first, rect(18.75, 0, 30, 80)]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [first, rect(19, 0, 30, 80)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [
    rect(0, 0, 45, 35), rect(0, 20, 45, 35), rect(0, 50, 45, 35),
  ]), false);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [
    rect(0, 0, 45, 35), rect(0, 20, 45, 35), rect(0, 50, 45, 35), rect(70, 0, 20, 50),
  ]), true);
});

test('saved bounds are fitted to the current viewport and the native top inset', () => {
  assert.equal(exceedsPreviewFloatCoverage({ ...viewport, top: 61 }, [rect(90, -40, 300, 400)]), false);
  assert.equal(exceedsPreviewFloatCoverage({ ...viewport, top: 60 }, [rect(90, -40, 300, 400)]), true);
  assert.equal(exceedsPreviewFloatCoverage(viewport, [rect(-60, 0, 21, 100), rect(19, 0, 22, 100)]), true);
});
