import { t as trExplorer } from '../locales/index.js';
import { ReviewButton, hasUnifiedDiff, diffKind } from './review-button.js';
import { disks } from './workspace.js';
import { PreviewUnavailable } from './preview-unavailable.js';
import { previewTopInset } from './preview-zoom.js';
import { selectionElement, selectionOffset, usePreviewQuote } from './preview-quote.js';

const { createElement: h, useEffect, useLayoutEffect, useMemo, useRef, useState } = react;
const chunkSize = 2048;
const maxLines = 32;
const lineHeight = 18.6;
const padding = 12;

function textChunks(text) {
  const chunks = [];
  let start = 0;
  let firstLine = 1;
  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    let lastBreak = -1;
    let breaks = 0;
    for (let i = start; i < end; i++) {
      if (text[i] !== '\n') continue;
      lastBreak = i;
      if (++breaks === maxLines) break;
    }
    const atBreak = lastBreak >= start && (end < text.length || breaks === maxLines);
    if (atBreak) end = lastBreak;
    else if (end < text.length && /[\uDC00-\uDFFF]/u.test(text[end])) end--;
    const value = text.slice(start, end).replace(/\r$/u, '');
    const lengths = value.split('\n').map(line => line.length);
    chunks.push({ value, lengths, firstLine, start });
    firstLine += lengths.length - Number(!atBreak);
    start = end + Number(atBreak);
  }
  return chunks;
}

function chunkAt(offsets, position) {
  let from = 0;
  let to = offsets.length - 1;
  while (from < to) {
    const middle = Math.floor((from + to + 1) / 2);
    if (offsets[middle] <= position) from = middle;
    else to = middle - 1;
  }
  return from;
}

function sourcePosition(text, offset, firstLine, firstColumn) {
  const lines = text.slice(0, offset).split('\n');
  const line = firstLine + lines.length - 1;
  const column = (lines.length === 1 ? firstColumn : 1) + lines.at(-1).length;
  return trExplorer('ui.lineColumn', { p0: line, p1: column });
}

function renderChunk(text, colored) {
  const value = !text || text.endsWith('\n') ? text + '\u200b' : text;
  if (!colored) return value;
  const lines = value.split('\n');
  return lines.map((line, i) => h('span', { key: i, 'data-dwe-diff': diffKind(line) },
    line + (i < lines.length - 1 ? '\n' : '')));
}

function TextPreview({ text, colored, eof, file, onReachEnd, surface, onQuote, firstLine, firstColumn }) {
  const viewport = useRef(null);
  const heightCache = useRef(new Map());
  const pendingLine = useRef(null);
  const [size, setSize] = useState({ columns: 50, height: 300 });
  const [top, setTop] = useState(0);
  const [revision, setRevision] = useState(0);
  const chunks = useMemo(() => textChunks(text || trExplorer('ui.emptyFile')), [text]);
  const quoteButton = usePreviewQuote(surface, onQuote, selection => {
    if (!text || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    function offset(node, position) {
      const row = selectionElement(node)?.closest('[data-text-chunk]');
      if (!row || !viewport.current?.contains(row)) return;
      const chunk = chunks[Number(row.dataset.textChunk)];
      return chunk.start + Math.min(chunk.value.length, selectionOffset(row, node, position));
    }
    const start = offset(range.startContainer, range.startOffset);
    const end = offset(range.endContainer, range.endOffset);
    if (start === undefined || end === undefined || end <= start) return;
    const from = sourcePosition(text, start, firstLine, firstColumn);
    const to = sourcePosition(text, end - 1, firstLine, firstColumn);
    return { text: text.slice(start, end), location: from === to ? from : from + trExplorer('ui.to2') + to,
      rect: range.getClientRects()[0] };
  });
  const offsets = useMemo(() => {
    const result = [0];
    for (const chunk of chunks) {
      const estimate = chunk.lengths.reduce((count, length) => count + Math.max(1, Math.ceil(length / size.columns)), 0) * lineHeight;
      result.push(result.at(-1) + (heightCache.current.get(chunk) ?? estimate));
    }
    return result;
  }, [chunks, size.columns, revision]);

  useLayoutEffect(() => {
    const node = viewport.current;
    let width = -1;
    let settle;
    function resize() {
      if (!node.clientWidth || !node.clientHeight) return;
      if (width !== node.clientWidth) {
        width = node.clientWidth;
        heightCache.current.clear();
        setRevision(value => value + 1);
      }
      const columns = Math.max(1, Math.floor((width - 2 * padding) / 7.25));
      const height = node.clientHeight;
      setSize(previous => previous.columns === columns && previous.height === height ? previous : { columns, height });
    }
    resize();
    // CSS already wraps the visible text. Recompute virtual chunk heights
    // once per settled width instead of scanning the whole file per frame.
    const observer = new ResizeObserver(() => {
      clearTimeout(settle);
      if (width < 0) resize();
      else settle = setTimeout(resize, 85);
    });
    observer.observe(node);
    return () => { observer.disconnect(); clearTimeout(settle); };
  }, []);

  useLayoutEffect(() => {
    if (!file.line) return;
    const index = chunks.findIndex(chunk => file.line >= chunk.firstLine && file.line < chunk.firstLine + chunk.lengths.length);
    if (index < 0) return;
    pendingLine.current = { index, line: file.line };
    viewport.current.scrollTop = offsets[index];
    setTop(viewport.current.scrollTop);
  }, [chunks, file.line]);

  const first = Math.min(chunks.length - 1, chunkAt(offsets, Math.max(0, top - size.height)));
  const last = Math.min(chunks.length, chunkAt(offsets, top + 2 * size.height) + 1);

  useLayoutEffect(() => {
    const node = viewport.current;
    const anchor = chunkAt(offsets, node.scrollTop);
    let correction = 0;
    let changed = false;
    for (const row of node.querySelectorAll('[data-text-chunk]')) {
      const index = Number(row.dataset.textChunk);
      const measured = row.getBoundingClientRect().height;
      const estimate = offsets[index + 1] - offsets[index];
      if (!measured || Math.abs(measured - estimate) < 0.02) continue;
      heightCache.current.set(chunks[index], measured);
      if (index < anchor) correction += measured - estimate;
      changed = true;
    }
    if (changed) {
      setRevision(value => value + 1);
      if (correction) {
        node.scrollTop += correction;
        setTop(node.scrollTop);
      }
      return;
    }
    const target = pendingLine.current;
    const row = target && node.querySelector('[data-text-chunk="' + target.index + '"]');
    if (row) {
      pendingLine.current = null;
      const chunk = chunks[target.index];
      const offset = chunk.lengths.slice(0, target.line - chunk.firstLine).reduce((sum, length) => sum + length + 1, 0);
      const range = document.createRange();
      if (colored) range.setStart(row.children[target.line - chunk.firstLine] ?? row, 0);
      else range.setStart(row.firstChild, Math.min(offset, chunk.value.length));
      range.collapse(true);
      const lineTop = range.getClientRects().length ? range.getBoundingClientRect().top : row.getBoundingClientRect().top;
      node.scrollTop += lineTop - node.getBoundingClientRect().top - padding - previewTopInset(node);
      setTop(node.scrollTop);
    }
  }, [chunks, first, last, offsets, file.line]);

  return h(react.Fragment, null, h('div', { ref: viewport, className: 'dwe-text', tabIndex: 0, 'aria-label': trExplorer('ui.textPreview'),
    onScroll: event => {
      const node = event.currentTarget;
      const y = node.scrollTop;
      // Both sides of the viewport already have one screen of overscan.
      // Only reconcile chunks when the remaining buffer gets small.
      if (Math.abs(y - top) >= Math.max(1, size.height / 2)) setTop(y);
      if (y > top && y + node.clientHeight >= node.scrollHeight - 4) onReachEnd?.();
    },
  }, h('div', { style: { height: offsets[first] }, 'aria-hidden': true }),
  ...chunks.slice(first, last).map((chunk, index) => h('div', { key: first + index, 'data-text-chunk': first + index },
    renderChunk(chunk.value, colored))),
  h('div', { style: { height: offsets.at(-1) - offsets[last] }, 'aria-hidden': true }),
  !eof && h('p', { className: 'dwe-text-limit' }, trExplorer('ui.truncatedOpenTheNativePreviewTo'))), quoteButton);
}

export function TextFilePreview({ file, root, standalone, onQuote, beforePresent, onReady }) {
  const surface = useRef(null);
  const [colored, setColored] = useState(false);
  const [cursors, setCursors] = useState([null]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState(null);
  const cursor = cursors[index];
  const page = result?.cursor === cursor ? result.page : undefined;
  const failed = result?.cursor === cursor && !page;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void disks.readTextWindow(file.absolute, signal, root, cursor, cursor ? undefined : file.line)
      .then(page => ({ page }), error => ({ error })).then(async data => {
        await beforePresent?.();
        if (!signal.aborted) setResult({ cursor, ...data });
      });
    return () => controller.abort();
  }, [file.absolute, file.line, root, cursor, beforePresent]);

  useEffect(() => {
    if (page || failed) onReady?.();
  }, [page, failed, onReady]);

  function next() {
    if (!page?.next) return;
    setCursors(previous => {
      const known = previous[index + 1];
      return known?.version === page.next.version && known.offset === page.next.offset
        ? previous : [...previous.slice(0, index + 1), page.next];
    });
    setIndex(index + 1);
  }

  return h('div', { className: 'dwe-text-file', ref: surface },
    (colored || hasUnifiedDiff(page?.text)) && h(ReviewButton, {
      label: colored ? trExplorer('ui.backToOriginalText') : trExplorer('ui.viewPatchDiff'), active: colored, onClick: () => setColored(!colored),
    }),
    page ? h(TextPreview, { colored,
      key: index, text: page.text, eof: page.eof ?? true, file: page.legacy ? file : {},
      firstLine: page.firstLine ?? 1, firstColumn: page.firstColumn ?? 1, onReachEnd: next, surface, onQuote,
    }) : failed ? h(PreviewUnavailable, { standalone, error: result.error })
      : h('p', { className: 'dwe-preview-hint', role: 'status' }, trExplorer('ui.readingText')),
    (index > 0 || page?.next) && h('div', { className: 'dwe-text-pages', 'aria-label': trExplorer('ui.textSection') },
      h('button', { type: 'button', disabled: !index, onClick: () => setIndex(index - 1) }, trExplorer('ui.previousSection')),
      h('button', { type: 'button', disabled: !page?.next, onClick: next }, trExplorer('ui.nextSection'))));
}
