import { t as trExplorer } from '../locales/index.js';
// markdown-preview.js — rendered Markdown preview with a source toggle.
//
// The preview reads the file once through the local file service (the same
// 2 MB text window the source view uses), renders it with React elements and
// keeps a bottom switch between the rendered document and the raw text. The
// choice is remembered per file while the page lives, so moving the preview
// between the inline pane, the sidebar and a floating window keeps it.

import { PreviewUnavailable } from './preview-unavailable.js';
import { TextFilePreview } from './text-preview.js';
import { disks } from './workspace.js';
import { resolveMarkdownAsset, parseMarkdown } from './markdown.js';
import { usePreviewQuote } from './preview-quote.js';

const { createElement: h, useEffect, useLayoutEffect, useMemo, useRef, useState } = react;

// Rendering is capped well below the 2 MB read window: a huge DOM would stall
// the UI, and the source view keeps the rest of the file reachable.
const renderLimit = 512 * 1024;
const viewMemory = new Map();

function viewKey(file, root) {
  return (root ?? '') + '\u0000' + file.absolute;
}

function readMarkdown(file, root, active, beforePresent) {
  const [state, setState] = useState({ status: 'idle' });
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const { signal } = controller;
    setState({ status: 'loading' });
    void disks.read(file.absolute, signal, root).then(async page => {
      await beforePresent?.();
      if (signal.aborted) return;
      const text = typeof page?.text === 'string' ? page.text : '';
      setState({ status: 'ready', text, eof: page?.eof !== false });
    }).catch(async error => {
      await beforePresent?.();
      if (!signal.aborted) setState({ status: 'failed', error });
    });
    return () => controller.abort();
  }, [active, file.absolute, root, beforePresent]);
  return state;
}

function MarkdownImage({ path, alt, root }) {
  const [state, setState] = useState({ status: path ? 'loading' : 'missing' });
  useEffect(() => {
    if (!path) { setState({ status: 'missing' }); return; }
    const controller = new AbortController();
    let ticket;
    setState({ status: 'loading' });
    void disks.imagePreview(path, controller.signal, root).then(source => {
      if (controller.signal.aborted) {
        void disks.releasePreview(source.ticket);
        return;
      }
      ticket = source.ticket;
      setState({ status: 'ready', url: source.url });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'failed' });
    });
    return () => {
      controller.abort();
      if (ticket) void disks.releasePreview(ticket);
    };
  }, [path, root]);

  if (state.status === 'ready') {
    return h('img', {
      className: 'dwe-md-image', src: state.url, alt: alt ?? '', draggable: false,
      onError: () => setState({ status: 'failed' }),
    });
  }
  const label = alt?.trim();
  return h('span', { className: 'dwe-md-image-missing', 'data-state': state.status, title: path ?? undefined },
    state.status === 'loading' ? trExplorer('ui.readingImage') : label ? trExplorer('ui.image') + label : trExplorer('ui.cannotDisplayImage'));
}

function externalLink(href) {
  return /^(?:https?|mailto):/iu.test(href ?? '');
}

function inlineChildren(nodes, key, context) {
  return nodes.map((node, index) => {
    const id = key + ':' + index;
    switch (node.type) {
      case 'text':
        return node.value;
      case 'break':
        return h('br', { key: id });
      case 'code':
        return h('code', { key: id, className: 'dwe-md-inline-code' }, node.value);
      case 'strong':
        return h('strong', { key: id }, ...inlineChildren(node.children, id, context));
      case 'em':
        return h('em', { key: id }, ...inlineChildren(node.children, id, context));
      case 'del':
        return h('del', { key: id }, ...inlineChildren(node.children, id, context));
      case 'link':
        return externalLink(node.href)
          ? h('a', {
            key: id, href: node.href, title: node.title, target: '_blank', rel: 'noopener noreferrer',
            onClick: event => event.stopPropagation(),
          }, ...inlineChildren(node.children, id, context))
          : h('span', { key: id, className: 'dwe-md-link', title: node.href }, ...inlineChildren(node.children, id, context));
      case 'image':
        return h(MarkdownImage, {
          key: id, path: resolveMarkdownAsset(context.absolute, node.src), alt: node.alt, root: context.root,
        });
      default:
        return null;
    }
  });
}

function renderListItem(item, index, context) {
  const box = item.checked === undefined ? null : h('span', {
    key: 'task', className: 'dwe-md-task', 'data-done': item.checked || undefined,
    role: 'img', 'aria-label': item.checked ? trExplorer('ui.completed2') : trExplorer('ui.incomplete'),
  }, '✓');
  let children;
  if (box && item.blocks[0]?.type === 'paragraph') {
    const first = item.blocks[0];
    children = [
      h('p', { key: 'taskp', 'data-md-block': first.line }, box, ...inlineChildren(first.inline, 'taskp', context)),
      ...renderBlocks(item.blocks.slice(1), context),
    ];
  } else children = renderBlocks(item.blocks, context);
  return h('li', {
    key: 'i' + index, 'data-md-block': item.line,
    'data-task': item.checked === undefined ? undefined : item.checked ? 'done' : 'open',
  }, ...children);
}

function renderBlocks(blocks, context) {
  return blocks.map((block, index) => {
    const key = 'b' + index;
    switch (block.type) {
      case 'heading': {
        const Tag = 'h' + Math.min(6, Math.max(1, block.level));
        return h(Tag, { key, 'data-md-block': block.line }, ...inlineChildren(block.inline, key, context));
      }
      case 'paragraph':
        return h('p', { key, 'data-md-block': block.line }, ...inlineChildren(block.inline, key, context));
      case 'code':
        return h('pre', { key, 'data-md-block': block.line, className: 'dwe-md-block' },
          h('code', { className: block.lang ? 'language-' + block.lang : undefined }, block.value));
      case 'quote':
        return h('blockquote', { key, 'data-md-block': block.line }, ...renderBlocks(block.blocks, context));
      case 'hr':
        return h('hr', { key, 'data-md-block': block.line });
      case 'list': {
        const Tag = block.ordered ? 'ol' : 'ul';
        const props = { key, 'data-md-block': block.line };
        if (block.ordered && block.start !== 1) props.start = block.start;
        return h(Tag, props, ...block.items.map((item, itemIndex) => renderListItem(item, itemIndex, context)));
      }
      case 'table':
        return h('div', { key, className: 'dwe-md-table', 'data-md-block': block.line },
          h('table', null,
            h('thead', null, h('tr', null, ...block.header.map((cell, cellIndex) => h('th', {
              key: 'h' + cellIndex, style: block.align[cellIndex] ? { textAlign: block.align[cellIndex] } : undefined,
            }, ...inlineChildren(cell, key + 'h' + cellIndex, context))))),
            h('tbody', null, ...block.rows.map((row, rowIndex) => h('tr', { key: 'r' + rowIndex },
              ...row.map((cell, cellIndex) => h('td', {
                key: 'c' + cellIndex, style: block.align[cellIndex] ? { textAlign: block.align[cellIndex] } : undefined,
              }, ...inlineChildren(cell, key + 'r' + rowIndex + 'c' + cellIndex, context))))))));
      default:
        return null;
    }
  });
}

function quoteBlock(node) {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  return element?.closest?.('[data-md-block]');
}

export function MarkdownDocument({ blocks, absolute, root }) {
  const context = { absolute, root };
  return h('div', { className: 'dwe-markdown' }, ...renderBlocks(blocks, context));
}

export function MarkdownFilePreview({ file, root, standalone, onQuote, beforePresent, onReady }) {
  const surface = useRef(null);
  const scroll = useRef(null);
  const key = viewKey(file, root);
  const [view, setView] = useState(() => viewMemory.get(key) ?? 'rendered');
  const state = readMarkdown(file, root, view === 'rendered', beforePresent);
  const parsed = useMemo(() => {
    if (state.status !== 'ready') return null;
    try {
      const text = state.text ?? '';
      if (text.length <= renderLimit) return { blocks: parseMarkdown(text).blocks, truncated: false };
      const cut = text.lastIndexOf('\n', renderLimit);
      return { blocks: parseMarkdown(text.slice(0, cut > 0 ? cut : renderLimit)).blocks, truncated: true };
    } catch {
      return null;
    }
  }, [state.status, state.text]);

  useEffect(() => {
    if (view === 'rendered' && (state.status === 'ready' || state.status === 'failed')) onReady?.();
  }, [view, state.status, onReady]);

  // A file opened at a line (for example from a session link) starts at the
  // block that contains that source line.
  useLayoutEffect(() => {
    const box = scroll.current;
    if (view !== 'rendered' || !parsed || !box || !Number.isSafeInteger(file.line) || file.line < 1) return;
    let target = null;
    for (const block of box.querySelectorAll('[data-md-block]')) {
      if (Number(block.dataset.mdBlock) > file.line) break;
      target = block;
    }
    if (!target) return;
    const block = target.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    box.scrollTop += block.top - frame.top - 16;
  }, [view, parsed, file.line]);

  const readQuote = (selection, event) => {
    const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    if (!range || !surface.current?.contains(range.startContainer)) return;
    const text = selection.toString();
    if (!text.trim()) return;
    if (event?.target?.closest?.('.dwe-selection-quote')) return;
    const from = Number(quoteBlock(range.startContainer)?.dataset.mdBlock);
    const to = Number(quoteBlock(range.endContainer)?.dataset.mdBlock);
    const location = Number.isSafeInteger(from) && from > 0
      ? trExplorer('ui.lineNumber', { n: from }) + (Number.isSafeInteger(to) && to !== from ? trExplorer('ui.to') + trExplorer('ui.lineNumber', { n: to }) : '')
      : trExplorer('ui.renderedPreview');
    return { text, location, rect: range.getClientRects()[0] };
  };
  const quoteButton = usePreviewQuote(surface, view === 'rendered' && state.status === 'ready' ? onQuote : undefined, readQuote);

  const choose = next => {
    viewMemory.set(key, next);
    setView(next);
  };
  const toggle = (label, value) => h('button', {
    type: 'button', 'aria-pressed': view === value, onClick: () => choose(value),
  }, label);

  let status = '';
  if (view === 'rendered' && state.status === 'ready') {
    if (!parsed) status = trExplorer('ui.renderingFailedShowingSource');
    else if (state.eof === false) status = trExplorer('ui.previewTruncatedSeeSourceForFull');
    else if (parsed.truncated) status = trExplorer('ui.onlyTheFirst512KBRendered');
  }

  return h('div', { className: 'dwe-markdown-file', ref: surface },
    view === 'source'
      ? h(TextFilePreview, {
        key: 'source', file, root, standalone, onQuote, beforePresent, onReady,
      })
      : state.status === 'failed' ? h(PreviewUnavailable, { standalone, error: state.error })
        : state.status === 'ready' && parsed
          ? h('div', {
            ref: scroll, className: 'dwe-markdown-scroll', tabIndex: 0, 'aria-label': trExplorer('ui.markdownPreview'),
          }, h(MarkdownDocument, { blocks: parsed.blocks, absolute: file.absolute, root }))
          : state.status === 'ready'
            ? h(TextFilePreview, { key: 'fallback', file, root, standalone, onQuote, beforePresent, onReady })
            : h('p', { className: 'dwe-preview-hint', role: 'status' }, trExplorer('ui.readingMarkdown')),
    state.status !== 'failed' && h('div', { className: 'dwe-markdown-bar' },
      h('span', { className: 'dwe-markdown-status', role: 'status' }, status),
      h('div', { className: 'dwe-markdown-switch', role: 'group', 'aria-label': trExplorer('ui.markdownView') },
        toggle(trExplorer('ui.preview'), 'rendered'),
        toggle(trExplorer('ui.source'), 'source'))),
    quoteButton);
}
