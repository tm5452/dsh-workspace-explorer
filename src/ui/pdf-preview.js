import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { pdfAssetsPath } from '../document-types.js';
import { PreviewUnavailable } from './preview-unavailable.js';
import { pdfPageAt, pdfZoomStep, previewTopInset, usePreviewZoom } from './preview-zoom.js';
import { previewMovedEvent, previewWillMoveEvent } from './preview-surface.js';

const { createElement: h, useEffect, useLayoutEffect, useRef, useState } = react;

function asset(file) {
  return new URL(pdfAssetsPath + '?file=' + file, location.href).href;
}

let runtime;

async function scriptBlob(file) {
  const response = await fetch(asset(file));
  if (!response.ok) throw new Error('PDF runtime request failed (' + response.status + ')');
  return new Blob([await response.arrayBuffer()], { type: 'text/javascript' });
}

function loadRuntime() {
  runtime ??= (async () => {
    // Fetch through the application frame. A module worker on the desktop's
    // custom scheme can otherwise be treated as cross-origin by PDF.js.
    const [main, worker] = await Promise.all([
      scriptBlob('build/pdf.min.mjs'), scriptBlob('build/pdf.worker.min.mjs'),
    ]);
    const url = URL.createObjectURL(main);
    try {
      const { getDocument, GlobalWorkerOptions, PDFDataRangeTransport } = await import(url);
      GlobalWorkerOptions.workerSrc = URL.createObjectURL(worker);
      return { getDocument, PDFDataRangeTransport };
    } finally {
      URL.revokeObjectURL(url);
    }
  })().catch(error => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

const pageBatch = 24;

const PdfPage = react.memo(function PdfPage({ pdf, number, initialSize, width, visible, renderZoom, position, onReady }) {
  useExplorerLocale();
  const [size, setSize] = useState(() => position.sizes?.get(number) ?? initialSize);
  const [failed, setFailed] = useState(false);
  const bitmapHost = useRef(null);
  // A fixed percentage is independent of the window width. Resizing in
  // this mode only changes the viewport, not the backing canvas.
  const renderWidth = renderZoom == null ? width : null;
  useEffect(() => {
    if (!visible) return;
    const host = bitmapHost.current;
    let canceled = false;
    let page;
    let task;
    async function render() {
      try {
        page = await pdf.getPage(number);
        if (canceled) return;
        const natural = page.getViewport({ scale: 1 });
        const bounds = { width: natural.width, height: natural.height };
        (position.sizes ??= new Map()).set(number, bounds);
        setSize(bounds);
        const pageViewport = page.getViewport({ scale: renderZoom ?? Math.min(renderWidth / natural.width, 2) });
        const pixels = Math.min(window.devicePixelRatio || 1, 4096 / Math.max(pageViewport.width, pageViewport.height));
        // Retain the displayed page during zoom until PDF.js finishes drawing its replacement.
        const bitmap = host.ownerDocument.createElement('canvas');
        bitmap.width = Math.max(1, Math.floor(pageViewport.width * pixels));
        bitmap.height = Math.max(1, Math.floor(pageViewport.height * pixels));
        task = page.render({
          canvas: bitmap, viewport: pageViewport, transform: [pixels, 0, 0, pixels, 0, 0],
        });
        await task.promise;
        if (canceled) return;
        host.replaceChildren(bitmap);
        setFailed(false);
        onReady?.();
      } catch {
        if (!canceled && !host.firstChild) {
          setFailed(true);
          onReady?.();
        }
      }
    }
    void render();
    return () => {
      canceled = true;
      task?.cancel();
      page?.cleanup();
    };
  }, [pdf, number, visible, renderWidth, renderZoom, position, onReady]);

  const fit = Math.min(width / size.width, 2);
  return h('div', {
    className: 'dwe-pdf-page', 'data-pdf-page': number, 'data-dwe-zoom-surface': '', 'data-fit-scale': fit,
    style: { aspectRatio: size.width + ' / ' + size.height,
      '--dwe-fit-width': size.width + 'px', '--dwe-fit-height': size.height + 'px',
      '--dwe-preview-zoom': 'var(--dwe-pdf-scale, ' + fit + ')' },
  }, visible && h('div', { ref: bitmapHost, className: 'dwe-pdf-bitmap', role: 'img', 'aria-label': trExplorer('ui.pageNumber', { n: number }), hidden: failed }),
  failed && h('p', { className: 'dwe-preview-hint' }, trExplorer('ui.page') + number + trExplorer('ui.unavailable')));
});

function rememberPosition(viewport, position) {
  const top = viewport.scrollTop + previewTopInset(viewport);
  const page = pdfPageAt(viewport, top);
  if (!page?.offsetHeight) return;
  position.page = Number(page.dataset.pdfPage);
  position.offset = (top - page.offsetTop) / page.offsetHeight;
  position.atTop = viewport.scrollTop === 0;
  position.horizontal = viewport.scrollLeft / Math.max(1, viewport.scrollWidth - viewport.clientWidth);
}

function restorePosition(viewport, position) {
  if (!position.page) return true;
  const page = viewport.querySelector('[data-pdf-page="' + position.page + '"]');
  if (!page?.offsetHeight) return false;
  viewport.scrollTop = position.atTop ? 0
    : page.offsetTop + page.offsetHeight * position.offset - previewTopInset(viewport);
  viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) * position.horizontal;
  return true;
}

// Keep controls outside the scroll container so page indexing, observation
// and panning never include a toolbar. Wheel feedback renders only this group.
function PdfZoomControls({ viewport, renderAtZoom, position }) {
  const { scale, change } = usePreviewZoom(viewport, renderAtZoom, position);
  const toggle = scale == null ? trExplorer('ui.actualSize100') : trExplorer('ui.fitWidth');
  const step = (direction, label) => h('button', {
    type: 'button', title: label, 'aria-label': label, className: 'dwe-zoom-step',
    disabled: scale != null && pdfZoomStep(scale, direction) == null, onClick: () => change(direction),
  });
  return h('div', { className: 'dwe-zoom-controls', 'data-dwe-pdf-zoom': '', role: 'group', 'aria-label': trExplorer('ui.pdfZoom') },
    step(-1, trExplorer('ui.zoomOut')),
    h('button', { type: 'button', className: 'dwe-zoom-value', title: toggle, 'aria-label': toggle,
      onClick: () => change(0) }, scale == null ? 'Fit' : Math.round(scale * 100) + '%'),
    step(1, trExplorer('ui.zoomIn')));
}

function PdfPages({ pdf, initialSize, position, onReady }) {
  const scroll = useRef(null);
  const committedWidth = useRef(0);
  const restoring = useRef(true);
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(() => new Set());
  const page = Math.min(position.page ?? 1, pdf.numPages);
  const [count, setCount] = useState(() => Math.min(pdf.numPages, page + pageBatch - 1));
  const [renderZoom, setRenderZoom] = useState(() => position.zoom);
  const measured = width > 0;

  useLayoutEffect(() => {
    const viewport = scroll.current;
    committedWidth.current = width;
    if (restoring.current && width > 0 && viewport.clientWidth > 16) {
      restoring.current = !restorePosition(viewport, position);
    }
  }, [width, count, position]);

  useLayoutEffect(() => {
    const viewport = scroll.current;
    const controller = new AbortController();
    const { signal } = controller;
    let requestedWidth = 0, settle;
    function capture() {
      if (!restoring.current && committedWidth.current > 0 && viewport.clientHeight
          && viewport.clientWidth - 16 === committedWidth.current) rememberPosition(viewport, position);
    }
    function measure() {
      const next = viewport.clientWidth - 16;
      // A parked tab measures zero. Retain its page elements and reading position.
      if (next <= 0 || !viewport.clientHeight) {
        clearTimeout(settle);
        requestedWidth = committedWidth.current;
        restoring.current = true;
      } else if (next !== requestedWidth) {
        requestedWidth = next;
        restoring.current = true;
        clearTimeout(settle);
        // A snap exposes just one settled width. Start its canvas update
        // under the cover instead of waiting for the manual-resize debounce.
        const snap = viewport.closest('[data-dwe-file-preview-float]')?.querySelector(':scope > .dwe-snap-cover:not([data-ready])');
        if (!committedWidth.current || snap) {
          if (committedWidth.current === next) restoring.current = !restorePosition(viewport, position);
          else setWidth(next);
        } else {
          // Let CSS fit the existing bitmaps while the edge is moving.
          // Rebuild the visible canvases only after the last sample.
          if (position.page) restorePosition(viewport, position);
          settle = setTimeout(() => {
            if (next !== committedWidth.current) setWidth(next);
            else restoring.current = false;
          }, 110);
        }
      } else if (restoring.current && committedWidth.current === next) {
        restoring.current = !restorePosition(viewport, position);
      }
    }
    viewport.addEventListener('scroll', capture, { passive: true, signal });
    document.addEventListener(previewWillMoveEvent, event => {
      if (event.target.contains?.(viewport)) capture();
    }, { signal });
    document.addEventListener(previewMovedEvent, event => {
      if (!event.target.contains?.(viewport)) return;
      restoring.current = true;
      measure();
    }, { signal });
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    measure();
    return () => {
      capture();
      clearTimeout(settle);
      controller.abort();
      observer.disconnect();
    };
  }, [position]);

  useEffect(() => {
    if (!measured) return;
    const viewport = scroll.current;
    const observer = new IntersectionObserver(entries => {
      if (!viewport.clientWidth || !viewport.clientHeight) return;
      setVisible(current => {
        const next = new Set(current);
        for (const entry of entries) {
          const number = Number(entry.target.dataset.pdfPage);
          if (!number) continue;
          if (entry.isIntersecting) next.add(number);
          else next.delete(number);
        }
        return next;
      });
      if (entries.some(entry => !entry.target.dataset.pdfPage && entry.isIntersecting)) {
        setCount(current => Math.min(pdf.numPages, current + pageBatch));
      }
    }, { root: viewport, rootMargin: '180px 0px' });
    for (const node of viewport.children) observer.observe(node);
    return () => observer.disconnect();
  }, [count, measured, pdf]);

  const pages = h('div', { className: 'dwe-pdf-scroll', ref: scroll, tabIndex: 0, 'aria-label': trExplorer('ui.pageCount', { n: pdf.numPages }) },
    measured && Array.from({ length: count }, (_, index) => h(PdfPage, {
      key: index + 1, pdf, number: index + 1, initialSize, width, renderZoom, position, onReady, visible: visible.has(index + 1),
    })),
    measured && count < pdf.numPages && h('div', { key: 'more', className: 'dwe-pdf-more', 'aria-hidden': true }));
  return h(react.Fragment, null, pages,
    h(PdfZoomControls, { viewport: scroll, renderAtZoom: setRenderZoom, position }));
}

export function PdfPreview({ source, standalone, position, beforePresent, onReady }) {
  const localPosition = useRef({});
  const reading = position ?? localPosition.current;
  const [document, setDocument] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let task;
    async function load() {
      try {
        const { getDocument, PDFDataRangeTransport } = await loadRuntime();
        if (signal.aborted) return;
        if (!Number.isSafeInteger(source.size) || source.size <= 0) throw new Error(trExplorer('ui.emptyDocument'));
        const range = new PDFDataRangeTransport(source.size, null);
        range.abort = () => controller.abort();
        range.requestDataRange = (begin, end) => {
          void (async () => {
            const span = begin + '-' + (end - 1);
            const expected = 'bytes ' + span + '/' + source.size;
            const response = await fetch(source.url, { signal, headers: { Range: 'bytes=' + span } });
            if (response.status !== 206 || response.headers.get('content-range') !== expected) {
              await response.body?.cancel();
              throw new Error(trExplorer('ui.cannotReadDocumentSection'));
            }
            const chunk = new Uint8Array(await response.arrayBuffer());
            if (chunk.length !== end - begin) throw new Error(trExplorer('ui.incompleteDocumentSection'));
            if (!signal.aborted) range.onDataRange(begin, chunk);
          })().catch(() => {
            if (signal.aborted) return;
            setFailed(true);
            controller.abort();
            void task?.destroy().catch(() => {});
          });
        };
        task = getDocument({
          range, disableStream: true, disableAutoFetch: true, cMapPacked: true, useWorkerFetch: false,
          cMapUrl: asset('cmaps/'), standardFontDataUrl: asset('standard_fonts/'), wasmUrl: asset('wasm/'),
          enableXfa: false, isEvalSupported: false,
        });
        const pdf = await task.promise;
        if (signal.aborted) return;
        const first = await pdf.getPage(1);
        await beforePresent?.();
        if (!signal.aborted) {
          if (reading.page > pdf.numPages) {
            reading.page = pdf.numPages;
            reading.offset = 0;
          }
          setDocument({ pdf, initialSize: first.getViewport({ scale: 1 }) });
        }
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [source, reading, beforePresent]);

  useEffect(() => {
    if (failed) onReady?.();
  }, [failed, onReady]);

  if (failed) return h(PreviewUnavailable, { standalone });
  return document ? h(PdfPages, { ...document, position: reading, onReady }) : h('p', { className: 'dwe-preview-hint', role: 'status' }, trExplorer('ui.loadingPages'));
}
