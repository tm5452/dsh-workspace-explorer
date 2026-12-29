import { t as trExplorer } from '../locales/index.js';
import { officeAssetsPath } from '../document-types.js';
import { previewMovedEvent } from './preview-surface.js';
import { installOutlineDismissal, prepareOfficeFrame } from './office-frame.js';
import { installScrollThumbs } from './scroll-thumbs.js';
import { PreviewUnavailable } from './preview-unavailable.js';
import { disks } from './workspace.js';
import { selectionElement, selectionOffset, usePreviewQuote } from './preview-quote.js';

const { createElement: h, useEffect, useLayoutEffect, useRef, useState } = react;
const darkTheme = () => document.body.hasAttribute('data-ds-dark-theme');

function wordTablePoint(element) {
  const cell = element.closest('td, th');
  const table = cell?.closest('table.de-tbl');
  if (!table) return;
  const numbered = table.closest('[data-dwe-word-table]');
  const outer = numbered?.querySelector('table.de-tbl');
  const number = numbered?.dataset.dweWordTable;
  const parts = [number ? trExplorer('ui.table', { p0: number }) : trExplorer('ui.table2')];
  const nested = [];
  for (let current = cell; current;) {
    const grid = current.closest('table.de-tbl');
    const parentCell = grid.parentElement.closest('td, th');
    nested.unshift(trExplorer('ui.rowCell', { p0: current.parentElement.rowIndex + 1, p1: current.cellIndex + 1 }));
    if (grid === outer || !parentCell) break;
    const children = [...parentCell.querySelectorAll('table.de-tbl')]
      .filter(item => item.parentElement.closest('td, th') === parentCell);
    nested.unshift(trExplorer('ui.nestedTable', { p0: children.indexOf(grid) + 1 }));
    current = parentCell;
  }
  const paragraph = element.closest('.de-p');
  const paragraphs = [...cell.querySelectorAll('.de-p')].filter(item => item.closest('td, th') === cell);
  const index = paragraphs.indexOf(paragraph);
  parts.push(...nested);
  if (index >= 0) parts.push(trExplorer('ui.cellParagraph', { p0: index + 1 }));
  return { position: parts.join(' · '), container: index >= 0 ? paragraph : cell };
}

function officePoint(node, offset, end = false) {
  const element = selectionElement(node);
  const page = element?.closest('[data-page], [data-slide]');
  if (!page) return;
  const section = element.closest('[data-pa], [data-sid], [data-top]');
  const { page: pageNumber, slide } = page.dataset;
  const position = pageNumber ? trExplorer('ui.previewPage', { p0: pageNumber }) : trExplorer('ui.slide', { p0: slide });
  const table = pageNumber && wordTablePoint(element);
  if (table) {
    const character = Math.max(1, selectionOffset(table.container, node, offset) + Number(!end));
    return trExplorer('ui.character', { p0: position, p1: table.position, p2: character });
  }
  if (!section || !page.contains(section)) return position;
  const { pa, sid, top } = section.dataset;
  const id = pageNumber ? pa : sid ?? top;
  if (id === undefined) return position;
  const character = Math.max(1, selectionOffset(section, node, offset) + Number(!end));
  return trExplorer('ui.character2', { p0: position, p1: pageNumber ? trExplorer('ui.paragraph') : trExplorer('ui.object'), p2: id, p3: character });
}

function columnName(index) {
  let name = '';
  for (let column = index + 1; column > 0; column = Math.floor((column - 1) / 26)) {
    name = String.fromCharCode(65 + (column - 1) % 26) + name;
  }
  return name;
}

function cellAddress(row, col) {
  return columnName(col) + (row + 1);
}

function sheetName(workbook) {
  return workbook?.querySelector('.de-tab[aria-selected="true"]')?.textContent;
}

function sheetTextSelection(selection, event, range) {
  const field = selectionElement(range.startContainer)?.closest('.de-fx-val, [data-dwe-sheet-text]');
  if (!field?.contains(range.endContainer) || !field.contains(event.target)) return;
  const workbook = field.closest('.de-xlsx');
  const name = sheetName(workbook);
  const address = field.dataset.dweCell ?? workbook?.querySelector('.de-grid')?.dataset.dweActiveCell;
  if (!name || !address) return;
  const [row, col] = address.split(',').map(Number);
  return { text: selection.toString(), location: trExplorer('ui.cellText', { p0: name, p1: cellAddress(row, col) }),
    rect: range.getClientRects()[0] };
}

function sheetSelection(event) {
  const sheet = event.target.closest?.('.de-grid');
  if (!sheet || event.target.closest('[data-row], [data-col], [data-grip-row], [data-grip-col]')) return;
  // The pinned Office embed exposes its exact grid range on the grid node.
  const range = sheet.dataset.dweSheetRange?.split(',').map(Number);
  if (!range) return;
  const [r0, c0, r1, c1] = range;
  if ((r1 - r0 + 1) * (c1 - c0 + 1) > 1000) return;
  const workbook = sheet.closest('.de-xlsx');
  const name = sheetName(workbook);
  const rect = sheet.querySelector('.de-range, .de-sel')?.getBoundingClientRect();
  if (!name || !rect) return;
  const start = cellAddress(r0, c0);
  const end = cellAddress(r1, c1);
  const view = sheet.ownerDocument.defaultView;
  const clipboardData = new view.DataTransfer();
  sheet.dispatchEvent(new view.ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
  return { text: clipboardData.getData('text/plain'), location: `${name}!${start === end ? start : start + ':' + end}`, rect };
}

function officeAppearance(surface) {
  const body = surface?.closest('.dwe-preview-body');
  const style = body && getComputedStyle(body);
  const start = parseFloat(style?.getPropertyValue('--dwe-preview-action-inset')) || 10;
  // Read the layout overlap, independent of any in-progress window scale.
  const inset = Math.max(0, -parseFloat(style?.marginBlockStart) || 0);
  return { dark: darkTheme(), inset, outlineTop: start, motionOff: document.documentElement.hasAttribute('data-dwe-motion-off'),
    fullPanel: Boolean(surface?.closest('[data-sidebar-right-panel="fullscreen"]:not([data-dwe-overlay]) [data-dockkit-host="dock"]')) };
}

export function OfficePreview({ file, root, standalone, onQuote, beforePresent, onReady }) {
  const surface = useRef(null);
  const frame = useRef(null);
  const [src, setSrc] = useState(null);
  const [status, setStatus] = useState('loading');
  const [failure, setFailure] = useState(null);
  const { absolute, name } = file;
  const quoteButton = usePreviewQuote(surface, status === 'loaded' && onQuote, (selection, event) => {
    const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    if (event.target.closest?.('.de-xlsx')) {
      if (event.target.closest('.de-fx-val, [data-dwe-sheet-text]')) {
        return range && sheetTextSelection(selection, event, range);
      }
      return sheetSelection(event);
    }
    if (!range) return;
    const from = officePoint(range.startContainer, range.startOffset);
    const to = officePoint(range.endContainer, range.endOffset, true);
    if (!from || !to) return;
    return { text: selection.toString(), location: from === to ? from : from + trExplorer('ui.to') + to,
      rect: range.getClientRects()[0] };
  }, frame, src);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let ticket, prepared;
    setSrc(null);
    setStatus('loading');
    setFailure(null);
    void disks.officePreview(absolute, signal, root).then(async source => {
      if (signal.aborted) {
        void disks.releasePreview(source.ticket);
        return;
      }
      ticket = source.ticket;
      if (location.protocol === 'dsh-app:') {
        // Fetch through the desktop document. Neither a subframe navigation nor a
        // worker request needs access to the native document route.
        prepared = await prepareOfficeFrame(source, signal);
        if (signal.aborted) { prepared.dispose(); return; }
        void disks.releasePreview(ticket);
        ticket = undefined;
        await beforePresent?.();
        if (!signal.aborted) setSrc(prepared);
        return;
      }
      await beforePresent?.();
      if (signal.aborted) return;
      const url = new URL(officeAssetsPath, location.href);
      const { dark, inset, outlineTop, fullPanel } = officeAppearance(surface.current);
      url.search = new URLSearchParams({ file: 'viewer', ticket, name, theme: dark ? 'dark' : 'light', inset, outlineTop, fullPanel }).toString();
      setSrc({ url: url.href });
    }).catch(async error => {
      if (signal.aborted) return;
      await beforePresent?.();
      if (!signal.aborted) setFailure(error);
      if (!signal.aborted) setStatus('failed');
    });
    return () => {
      controller.abort();
      prepared?.dispose();
      if (ticket) void disks.releasePreview(ticket);
    };
  }, [absolute, name, root, beforePresent]);

  useEffect(() => {
    if (status !== 'loading') onReady?.();
  }, [status, onReady]);

  useLayoutEffect(() => {
    if (!src) return;
    let ready = false;
    let lastAppearance;
    let disposeFrame;
    const controller = new AbortController();
    const update = () => {
      if (!ready || !surface.current?.isConnected) return;
      const appearance = officeAppearance(surface.current);
      if (lastAppearance?.dark === appearance.dark && lastAppearance.motionOff === appearance.motionOff &&
          lastAppearance.inset === appearance.inset &&
          lastAppearance.outlineTop === appearance.outlineTop && lastAppearance.fullPanel === appearance.fullPanel) return;
      lastAppearance = appearance;
      frame.current?.contentWindow?.postMessage({ type: 'dwe-office-appearance', ...appearance }, location.origin);
    };
    function fail(message) {
      setFailure(new Error(message));
      setStatus('failed');
    }
    let bootTimer = setTimeout(() => fail(trExplorer('ui.officeReaderStartupTimedOutTry')), 15_000);
    window.addEventListener('message', event => {
      if (!frame.current || event.source !== frame.current.contentWindow
        || event.origin !== location.origin || event.data?.type !== 'dwe-office-state') return;
      clearTimeout(bootTimer);
      if (event.data.state === 'waiting' && src.document) {
        // A detached preview can acquire a new frame document when it is restored.
        ready = false;
        lastAppearance = undefined;
        frame.current.contentWindow.postMessage({
          type: 'dwe-office-open', file: src.file, name, ...officeAppearance(surface.current),
        }, location.origin);
        bootTimer = setTimeout(() => fail(trExplorer('ui.officeReaderStartupTimedOutTry')), 15_000);
      } else if (event.data.state === 'ready') {
        disposeFrame?.();
        const doc = frame.current.contentDocument;
        if (doc?.body) {
          const disposeThumbs = installScrollThumbs(doc, true);
          const disposeOutline = installOutlineDismissal(doc, document);
          disposeFrame = () => {
            disposeThumbs?.();
            disposeOutline();
          };
        }
        ready = true;
        update();
        bootTimer = setTimeout(() => fail(trExplorer('ui.documentParsingTimedOutTryAgain')), 90_000);
      } else if (event.data.state === 'loaded') setStatus('loaded');
      else if (event.data.state === 'failed') fail(event.data.message || trExplorer('ui.cannotParseDocumentCheckFileFormat'));
    }, { signal: controller.signal });
    // A cached iframe can move between the inline and standalone hosts
    // without resizing. Update the document inset only when its owner moves.
    document.addEventListener(previewMovedEvent, event => {
      const reader = surface.current;
      if (reader && event.target.contains?.(reader) && reader.closest('.dwe-preview-body')) update();
    }, { signal: controller.signal });
    const theme = new MutationObserver(update);
    theme.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-dwe-motion-off'] });
    return () => {
      clearTimeout(bootTimer);
      controller.abort();
      disposeFrame?.();
      theme.disconnect();
    };
  }, [src, name]);

  if (status === 'failed') return h(PreviewUnavailable, { standalone, error: failure });
  return h('div', { ref: surface, className: 'dwe-office-preview' },
    src && h('iframe', {
      ref: frame, src: src.url, srcDoc: src.document, title: name, className: 'dwe-office-frame',
      sandbox: 'allow-scripts allow-same-origin', referrerPolicy: 'no-referrer',
      'data-loading': status === 'loading' || undefined,
    }),
    status === 'loading' && h('p', { className: 'dwe-preview-hint', role: 'status' }, trExplorer('ui.openingOfficeDocument')),
    quoteButton);
}
