import test from 'node:test';
import assert from 'node:assert/strict';
import { diffRows } from '../src/ui/file-comparison.js';
import { reviewTarget, reviewTurn, changesReviewPrefix } from '../src/client/change-review.js';
import { diffKind, hasUnifiedDiff } from '../src/ui/review-button.js';
import { scrollHorizontally, scrollSidebarTabs } from '../src/ui/horizontal-wheel.js';

test('review routing accepts only the mounted session and a complete turn address', () => {
  const prefix = changesReviewPrefix + encodeURIComponent('s/中') + '/';
  assert.equal(reviewTurn(prefix + '90/3', 's/中'), '3');
  assert.equal(reviewTurn(prefix + '90/3', 's'), undefined);
  for (const suffix of ['2', '1/0', '0/1/2', 'a/2', '2/3?x']) {
    assert.equal(reviewTurn(prefix + suffix, 's/中'), undefined);
  }
});

test('unified diffs need file headers and a hunk, including Windows newlines', () => {
  assert.ok(hasUnifiedDiff('diff --git a/f b/f\r\n--- a/f\r\n+++ b/f\r\n@@ -0,0 +1 @@\r\n+ok'));
  assert.ok(!hasUnifiedDiff('--- comment\n+++ value\n+ok'));
  assert.ok(!hasUnifiedDiff('@@ -1 +2 @@'));
  assert.deepEqual(['--- a', '+++ b', '@@ -0 +1 @@', '-old', '+new', ' keep'].map(diffKind),
    ['header', 'header', 'header', 'removed', 'added', undefined]);
});

function wheel(deltaX, deltaY, extra = {}, tabs = true) {
  const result = [];
  scrollHorizontally({ deltaX, deltaY, ...extra, preventDefault: () => result.push('prevent'),
    stopPropagation: () => result.push('stop') }, { scrollWidth: 450, clientWidth: 200,
    scrollLeft: 30, scrollTo: ({ left }) => result.push(left) }, tabs);
  return result;
}
test('folder tabs consume trackpad deltas once, clamp and retain vertical wheel support', () => {
  assert.deepEqual(wheel(31, 1), ['prevent', 'stop', 61]);
  assert.deepEqual(wheel(-200, 0), ['prevent', 'stop', 0]);
  assert.deepEqual(wheel(20, 0, { deltaMode: 1 }), ['prevent', 'stop', 250]);
  assert.deepEqual(wheel(0, 100), ['prevent', 'stop', 66]);
});
test('pinch zoom and native horizontal scrolling outside folder tabs pass through', () => {
  assert.deepEqual(wheel(4, 30, { ctrlKey: true }), []);
  assert.deepEqual(wheel(-12, 0, {}, false), []);
});

test('review target preserves the event sequence and zero-based index across repeated file names', () => {
  const review = { address: changesReviewPrefix + 's%2F1/82/5', params: { index: 0 } };
  assert.deepEqual(reviewTarget(review, 's/1'), { turn: '5', url: '/api/changes.diff?sessionId=s%2F1&seq=82&index=0' });
  assert.equal(reviewTarget(review, 's'), undefined);
  for (const index of [-1, '0', 2.5, undefined]) assert.equal(reviewTarget({ ...review, params: { index } }, 's/1'), undefined);
});

test('paired and unified changes retain offsets, context, empty edits and literal markup', () => {
  const hunks = [{ oldStart: 3, newStart: 7, lines: [' same', '-x', '-y', '+<div>', ' after', '+'] }];
  const flat = diffRows(hunks, false);
  assert.deepEqual(flat.slice(1).map(r => [r.line.old, r.line.next]), [[3,7],[4,''],[5,''],['',8],[6,9],['',10]]);
  const pairs = diffRows(hunks, true);
  assert.equal(pairs[2].right.text, '<div>');
  assert.equal(pairs[3].right, undefined);
  assert.equal(pairs[4].right.next, 9);
  assert.equal(pairs[5].right.text, '');
  assert.throws(() => diffRows([{ ...hunks[0], lines: ['invalid'] }], false));
});

test('native-only right sidebar strips scroll independently without folder titles', () => {
  const strip = { scrollLeft: 0, scrollWidth: 500, clientWidth: 250,
    scrollTo({ left }) { this.scrollLeft = left; } };
  const event = { target: { closest: selector =>
    selector === '[data-sidebar-right-panel] [data-dockkit-strip-tabs]' ? strip : null },
    deltaX: 0, deltaY: 100, preventDefault() {}, stopPropagation() {} };
  scrollSidebarTabs(event);
  assert.equal(strip.scrollLeft, 36);
  scrollSidebarTabs({ ...event, deltaX: -25, deltaY: 0 });
  assert.equal(strip.scrollLeft, 11);
  scrollSidebarTabs({ ...event, target: { closest: () => null } });
  scrollSidebarTabs({ ...event, ctrlKey: true });
  assert.equal(strip.scrollLeft, 11);
  strip.scrollWidth = strip.clientWidth;
  scrollSidebarTabs({ ...event, preventDefault: () => assert.fail('no overflow') });
});
