import { t as trExplorer, useExplorerLocale, previewText } from '../locales/index.js';
import { PREVIEW_IDS, previewBodies, previewDefinitions } from '../vendor/ui/views.js';
import { installScrollThumbs } from './scroll-thumbs.js';
import { officeExtensions } from '../document-types.js';
import { thumbnailType } from '../thumbnail-types.js';
import { disks } from './workspace.js';
import { PreviewUnavailable } from './preview-unavailable.js';
import { PdfPreview } from './pdf-preview.js';
import { OfficePreview } from './office-preview.js';
import { useMediaViewport } from './preview-zoom.js';
import { TextFilePreview } from './text-preview.js';
import { NativeTextPreview } from './native-text-preview.js';
import { MarkdownFilePreview } from './markdown-preview.js';
import { isMarkdownFile } from './markdown.js';
import { formatSize } from './file-size.js';
import { VideoPreview } from './video-preview.js';
import { MusicPreview } from './music-preview.js';
import { audioType } from '../audio-types.js';
import { fileIcon } from './file-icon.js';
import { icon } from './interface-icon.js';

const { createElement: h, useEffect, useRef, useState } = react;
const coverActions = {
  get [PREVIEW_IDS.archive]() { return trExplorer('ui.previewArchive'); },
  get [PREVIEW_IDS.model]() { return trExplorer('ui.viewModel'); },
  get [PREVIEW_IDS.font]() { return trExplorer('ui.viewFontSample'); },
  get [PREVIEW_IDS.subtitle]() { return trExplorer('ui.viewSubtitles'); },
  get [PREVIEW_IDS.toml]() { return trExplorer('ui.viewConfiguration'); },
  get [PREVIEW_IDS.vcd]() { return trExplorer('ui.viewWaveform'); },
  get [PREVIEW_IDS.jcamp]() { return trExplorer('ui.viewSpectrum'); },
  get [PREVIEW_IDS.kicad]() { return trExplorer('ui.viewSchematic'); },
  get [PREVIEW_IDS.ihex]() { return trExplorer('ui.viewFirmware'); },
  get [PREVIEW_IDS.dfu]() { return trExplorer('ui.viewFirmware'); },
};

export class PreviewBoundary extends react.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onReady?.();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return this.props.fallback ?? h(PreviewUnavailable, { standalone: this.props.standalone });
  }
}

function PreviewCover({ file, root, label, start }) {
  const [resolvedSize, setResolvedSize] = useState(undefined);
  const { absolute, name, size } = file;

  useEffect(() => {
    if (size !== undefined) return;
    const controller = new AbortController();
    void disks.locate(absolute, controller.signal, root).then(result => {
      if (!controller.signal.aborted) setResolvedSize(result.size);
    }, () => {});
    return () => controller.abort();
  }, [absolute, size, root]);

  return h('div', { className: 'dwe-preview-cover' },
    h('div', { className: 'dwe-cover-content' },
      h('div', { className: 'dwe-cover-action' },
        fileIcon(file.name, 'file', 36),
        h('button', {
          type: 'button', className: 'dwe-cover-open',
          title: label, 'aria-label': label, onClick: start,
        }, label)),
      h('div', { className: 'dwe-cover-details' },
        h('div', { className: 'dwe-cover-file', title: name }, name),
        h('div', { className: 'dwe-cover-size' }, formatSize(size ?? resolvedSize)))));
}

function ImagePreview({ url, name, onError, onReady, onMediaSize }) {
  const scroll = useRef(null);
  const { modified, reset } = useMediaViewport(scroll);
  return h(react.Fragment, null,
    h('div', { className: 'dwe-image-scroll', ref: scroll, tabIndex: 0, 'aria-label': trExplorer('ui.imagePreview') },
      h('img', {
        className: 'dwe-image', src: url, alt: name, decoding: 'async', fetchPriority: 'high', draggable: false, 'data-dwe-zoom-surface': '',
        onLoad: async ({ currentTarget: image }) => {
          onMediaSize?.(image.naturalWidth, image.naturalHeight);
          if (image.decode) await image.decode().catch(() => {});
          if (image.parentNode === scroll.current && scroll.current && image.getAttribute('src') === url) onReady?.();
        }, onError,
      })),
    h('div', { className: 'dwe-zoom-controls' },
      h('button', {
        type: 'button', className: 'dwe-image-fit', title: trExplorer('ui.fitToWindow'), 'aria-label': trExplorer('ui.fitToWindow'),
        disabled: !modified, onClick: reset,
      }, icon('image-fit', 18))));
}

// Serialized into the HTML preview, without access to Explorer or file APIs.
function reportHtmlTop() {
  function report() {
    parent.postMessage({ type: 'dwe-html-top', top: document.scrollingElement.scrollTop <= 0 }, '*');
  }
  document.addEventListener('scroll', report, { passive: true });
  window.addEventListener('message', event => {
    if (event.source === parent && event.data === 'dwe-query-top') report();
  });
  report();
}

export function Preview({ native, file, root, openImmediately = false, confirmed = openImmediately,
  onConfirm, sendQuote, pdfPosition, beforePresent, onReady, onMediaSize,
}) {
    useExplorerLocale();
  const dot = file.name.lastIndexOf('.');
  const extension = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  const mediaType = thumbnailType(file.name);
  if (mediaType?.startsWith('video/')) {
    return h(VideoPreview, { file, root, mime: mediaType, onConfirm, beforePresent, onReady, onMediaSize });
  }
  const audio = audioType(file.name);
  if (audio) {
    return h(MusicPreview, { file, root, mime: audio, beforePresent, onReady });
  }
  return h(FilePreview, { native, file, root, openImmediately, confirmed, onConfirm, extension, mime: mediaType,
    sendQuote, pdfPosition, beforePresent, onReady, onMediaSize });
}

function FilePreview({ native, file, root, openImmediately, confirmed, onConfirm, extension, mime, sendQuote, pdfPosition, beforePresent, onReady, onMediaSize }) {
  useExplorerLocale();
  const [result, setResult] = useState({ kind: 'loading' });
  const isHtml = extension === 'html' || extension === 'htm';
  const definition = previewDefinitions.find(entry => entry.extensions.includes(extension));
  const isOffice = officeExtensions.has(extension);
  const isDocument = extension === 'pdf' || isOffice;
  const Body = previewBodies[definition?.id];
  const isMarkdown = isMarkdownFile(file.name) && !mime;
  const waiting = !isDocument && Boolean(isHtml || Body) && !confirmed;
  const isText = !isHtml && !isDocument && !Body && !mime && !isMarkdown;
  const onQuote = sendQuote && (selection => sendQuote(file, selection));

  useEffect(() => {
    // Markdown reads through MarkdownFilePreview; asking the image service for
    // a .md only produces a failed request and an early unavailable state.
    if (waiting || isText || isOffice || isMarkdown) return;
    const controller = new AbortController();
    const signal = controller.signal;
    let objectUrl;
    let previewTicket;
    async function load() {
      try {
        if (isHtml || Body) {
          const data = await disks.readBytes(file.absolute, signal, root);
          await beforePresent?.();
          if (signal.aborted) return;
          if (isHtml) {
            // Keep the original bytes, encoding and opaque-origin iframe.
            // Only report the top edge. The frame keeps its opaque origin.
            const dark = document.body.hasAttribute('data-ds-dark-theme');
            const thumbs = '<script>document.documentElement.toggleAttribute("data-dwe-dark-scroll",' +
              dark + ');(' + installScrollThumbs.toString() + ')(document,true);(' + reportHtmlTop.toString() + ')()</script>';
            objectUrl = URL.createObjectURL(new Blob([data, thumbs], { type: 'text/html' }));
            setResult({ kind: 'html', url: objectUrl });
          } else {
            setResult({ kind: 'vendor', Body, data });
          }
        } else {
          const read = isDocument ? disks.documentPreview : disks.imagePreview;
          const source = await read(file.absolute, signal, root);
          if (signal.aborted) {
            void disks.releasePreview(source.ticket);
            return;
          }
          previewTicket = source.ticket;
          await beforePresent?.();
          if (!signal.aborted) setResult({ kind: isDocument ? 'pdf' : 'image', source });
        }
      } catch (error) {
        await beforePresent?.();
        if (!signal.aborted) setResult({ kind: 'unavailable', error });
      }
    }
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (previewTicket) void disks.releasePreview(previewTicket);
    };
  }, [file.absolute, root, waiting, Body, isDocument, isHtml, isText, isOffice, isMarkdown, beforePresent]);

  useEffect(() => {
    // The Markdown preview owns readiness while it renders or falls back to source.
    if (isMarkdown) return;
    if (waiting || result.kind === 'vendor' || result.kind === 'unavailable') onReady?.();
  }, [isMarkdown, waiting, result.kind, onReady]);

  if (isMarkdown || isText) {
    const props = { file, root, standalone: openImmediately, onQuote, beforePresent, onReady };
    const key = JSON.stringify([file.absolute, file.line, root]);
    const fallback = h(TextFilePreview, { ...props, key });
    const source = native && (file.size ?? 0) <= 32 * 1024 * 1024 && !/\.(diff|patch)$/i.test(file.name)
      ? h(PreviewBoundary, { key: JSON.stringify([native.sessionId, file.absolute]), fallback },
        h(NativeTextPreview, { ...props, native }))
      : fallback;
    return isMarkdown ? h(MarkdownFilePreview, { ...props, key, source, native }) : source;
  }
  if (waiting) {
    const label = isHtml ? trExplorer('ui.openWebPreview') : coverActions[definition?.id] ?? trExplorer('ui.showPreview');
    return h(PreviewCover, { file, root, label, start: onConfirm });
  }
  if (isOffice) return h(OfficePreview, {
    key: JSON.stringify([file.absolute, root]), file, root, standalone: openImmediately, onQuote, beforePresent, onReady,
  });
  switch (result.kind) {
    case 'html':
      return h('iframe', {
        className: 'dwe-html-preview', src: result.url, title: file.name, onLoad: onReady,
        sandbox: 'allow-scripts', referrerPolicy: 'no-referrer',
      });
    case 'vendor':
      return h(result.Body, {
        t: previewText,
        content: { kind: 'bytes', data: result.data }, resourceAddress: file.address, wrap: true,
        detailInitiallyOpen: openImmediately, detailToggleIcon: definition?.id === PREVIEW_IDS.archive ? icon('preview', 18) : undefined,
      });
    case 'pdf':
      return h(PdfPreview, { source: result.source, standalone: openImmediately, position: pdfPosition, beforePresent, onReady });
    case 'image':
      return h(ImagePreview, {
        key: result.source.url, url: result.source.url, name: file.name, onReady, onMediaSize,
        onError: () => setResult({ kind: 'unavailable' }),
      });
    case 'unavailable':
      return h(PreviewUnavailable, { standalone: openImmediately, error: result.error });
    default:
      return h('p', { className: 'dwe-preview-hint', role: 'status' },
        isDocument ? trExplorer('ui.loadingDocument') : trExplorer('ui.readingFile'));
  }
}
