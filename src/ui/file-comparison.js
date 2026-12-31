import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { ReviewButton } from './review-button.js';

export function diffRows(hunks, split, limit = 4000) {
  const result = [];
  for (const hunk of hunks) {
    if (!Array.isArray(hunk.lines) || !Number.isSafeInteger(hunk.oldStart) || !Number.isSafeInteger(hunk.newStart)) throw new Error();
    let left = hunk.oldStart, right = hunk.newStart;
    result.push({ header: '@@ −' + left + ' +' + right + ' @@' });
    const removed = [], added = [];
    function flush() {
      for (let i = 0; i < Math.max(removed.length, added.length); i++) result.push({ left: removed[i], right: added[i] });
      removed.length = added.length = 0;
    }
    for (const line of hunk.lines) {
      if (result.length + removed.length + added.length >= limit) {
        flush();
        result.push({ header: trExplorer('ui.contentTruncated') });
        return result;
      }
      if (typeof line !== 'string' || !/^[+ -]/.test(line)) throw new Error();
      const kind = line[0];
      const row = { kind, text: line.slice(1), old: kind === '+' ? '' : left++, next: kind === '-' ? '' : right++ };
      if (!split) result.push({ line: row });
      else if (kind === '-') removed.push(row);
      else if (kind === '+') added.push(row);
      else {
        flush();
        result.push({ left: row, right: row });
      }
    }
    flush();
  }
  return result;
}

export function FileComparison({ source, resolve }) {
  useExplorerLocale();
  const h = react.createElement;
  const [target, setTarget] = react.useState(null);
  const [data, setData] = react.useState(null);
  const [split, setSplit] = react.useState(false);
  const [wrap, setWrap] = react.useState(true);
  const active = target !== null && target.source === source;
  react.useEffect(() => {
    if (!active || !target.url) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch(target.url, { signal, cache: 'no-store', mode: 'same-origin' });
        if (response.status === 404) {
          if (!signal.aborted) setData({ error: trExplorer('ui.changesNoLongerAvailable') });
          return;
        }
        if (!response.ok) throw new Error();
        const diff = await response.json();
        const status = { binary: trExplorer('ui.cannotCompareBinaryFilesLineBy'), oversized: trExplorer('ui.fileTooLargeToCompare') };
        if (diff.kind === 'binary' || diff.kind === 'oversized') {
          if (!signal.aborted) setData({ error: status[diff.kind] });
          return;
        }
        if (diff.kind !== 'text' || !Array.isArray(diff.hunks)) throw new Error();
        const unified = diffRows(diff.hunks, false);
        const paired = diffRows(diff.hunks, true);
        if (!signal.aborted) setData({ unified, paired, coarse: diff.coarse });
      } catch {
        if (!signal.aborted) setData({ error: trExplorer('ui.cannotLoadChangesTryAgain') });
      }
    }
    load();
    return () => controller.abort();
  }, [active, target]);
  function show() {
    setData(null);
    setTarget({ source, ...resolve() });
  }
  function cell(row, side) {
    if (!row) return h('div', { className: 'dwe-diff-empty' });
    return h('div', { className: 'dwe-diff-line', 'data-sign': row.kind },
      side !== 'right' && h('i', null, row.old), side !== 'left' && h('i', null, row.next),
      h('b', null, row.kind), h('span', null, row.text || ' '));
  }
  const rows = split ? data?.paired : data?.unified;
  return h(react.Fragment, null,
    h(ReviewButton, { label: active ? trExplorer('ui.backToFile') : trExplorer('ui.viewDiff'), active,
      onClick: active ? () => { setTarget(null); setData(null); } : show }),
    active && h('section', { className: 'dwe-file-comparison', 'aria-label': trExplorer('ui.fileChanges') },
      h('div', { className: 'dwe-diff-tools' },
        h('strong', null, target.turn ? trExplorer('ui.changesTurn', { n: target.turn }) : trExplorer('ui.fileChanges')),
        h('button', { type: 'button', onClick: () => setSplit(!split) }, split ? trExplorer('ui.unified') : trExplorer('ui.sideBySide')),
        h('button', { type: 'button', 'aria-pressed': wrap, onClick: () => setWrap(!wrap) }, wrap ? trExplorer('ui.noWrap') : trExplorer('ui.wrapLines'))),
      !target.url || data?.error ? h('p', { role: 'status' }, data?.error || trExplorer('ui.changeNotFoundExpandTheFile'),
        h('button', { type: 'button', onClick: show }, trExplorer('ui.retry'))) :
      !data || !rows.length ? h('p', { role: 'status' }, data ? trExplorer('ui.noDifferences') : trExplorer('ui.loadingChanges')) :
      h('div', { className: 'dwe-diff-scroll', tabIndex: 0, 'data-wrap': wrap || undefined },
        data.coarse && h('div', null, trExplorer('ui.comparisonTimedOutShowingFullReplacement')),
        rows.map((row, key) => row.header ? h('div', { key, className: 'dwe-diff-hunk' }, row.header) :
          split ? h('div', { key, className: 'dwe-diff-pair' }, cell(row.left, 'left'), cell(row.right, 'right')) :
            h('div', { key }, cell(row.line))))));
}
