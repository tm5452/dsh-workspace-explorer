import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.react = {};
const { pdfPageAt, pdfZoomStep } = await import('../src/ui/preview-zoom.js');
delete globalThis.react;

test('PDF zoom follows Office steps including after continuous wheel zoom', () => {
  const stops = [.25, .33, .5, .67, .75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  for (const [index, value] of stops.entries()) {
    assert.equal(pdfZoomStep(value, -1), stops[index - 1]);
    assert.equal(pdfZoomStep(value, 1), stops[index + 1]);
  }
  assert.equal(pdfZoomStep(.916, -1), .9);
  assert.equal(pdfZoomStep(.916, 1), 1);
  assert.equal(pdfZoomStep(4.5, -1), 3);
  assert.equal(pdfZoomStep(.18, 1), .25);
});

test('PDF anchor follows mixed page heights and skips the lazy-load sentinel', () => {
  const children = [];
  const viewport = { children, get lastElementChild() { return children.at(-1); } };
  assert.equal(pdfPageAt(viewport, 0), undefined);
  for (const offsetTop of [44, 632, 1190, 1915]) {
    children.push({ offsetTop, dataset: { pdfPage: String(children.length + 1) } });
  }
  assert.equal(pdfPageAt(viewport, 0), children[0]);
  assert.equal(pdfPageAt(viewport, 1189), children[1]);
  assert.equal(pdfPageAt(viewport, 1190), children[2]);
  assert.equal(pdfPageAt(viewport, 2000), children[3]);
  children.push({ offsetTop: 2520, dataset: {} });
  assert.equal(pdfPageAt(viewport, 2530), children[3]);
});
