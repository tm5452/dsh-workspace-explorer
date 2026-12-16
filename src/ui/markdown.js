// markdown.js — dependency-free Markdown reader for the file preview.
//
// It parses a CommonMark/GFM subset into a small block + inline AST that
// markdown-preview.js renders with React elements. Raw HTML is never
// interpreted: every tag stays literal text, so a preview cannot inject markup
// or styles into the DSH window.
//
// Blocks carry the 1-based source line they start on. The rendered preview uses
// it to describe a text selection that the user quotes into the conversation.

export const markdownExtensions = new Set(['md', 'markdown', 'mdown', 'mkd']);

export function isMarkdownFile(name) {
  const dot = typeof name === 'string' ? name.lastIndexOf('.') : -1;
  return dot > 0 && markdownExtensions.has(name.slice(dot + 1).toLowerCase());
}

/**
 * Resolve an image source written in a Markdown file to a local path.
 * Returns null for anything that is not a local file: remote URLs, data URIs,
 * mail links and absolute web paths, which the preview never fetches.
 */
export function resolveMarkdownAsset(absolute, source) {
  if (typeof absolute !== 'string' || typeof source !== 'string' || !source) return null;
  if (!absolute || /^[a-z][a-z0-9+.-]*:/iu.test(source) || source.startsWith('//')) return null;
  let value = source.split('#')[0].split('?')[0];
  try { value = decodeURIComponent(value); } catch { return null; }
  if (!value) return null;
  value = value.replace(/\\/gu, '/');
  if (/^[a-z]:\//iu.test(value)) return normalizeSegments(value.replace(/\//gu, '\\'));
  if (value.startsWith('/')) return normalizeSegments(value);
  const windows = /^[a-z]:[\\/]/iu.test(absolute) || (absolute.includes('\\') && !absolute.startsWith('/'));
  const segments = windows ? absolute.split(/[\\/]/u) : absolute.split('/');
  segments.pop();
  for (const part of value.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { if (segments.length > 1) segments.pop(); continue; }
    segments.push(part);
  }
  return normalizeSegments(segments.join(windows ? '\\' : '/'));
}

function normalizeSegments(value) {
  if (value.startsWith('/')) {
    const parts = [];
    for (const part of value.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') parts.pop();
      else parts.push(part);
    }
    return '/' + parts.join('/');
  }
  const parts = value.split('\\');
  if (parts[0].length === 2 && parts[0][1] === ':') {
    const head = [parts[0].toUpperCase()];
    for (const part of parts.slice(1)) {
      if (!part || part === '.') continue;
      if (part === '..') { if (head.length > 1) head.pop(); continue; }
      head.push(part);
    }
    return head.join('\\');
  }
  const relative = [];
  for (const part of value.split(/[\\/]/u)) {
    if (!part || part === '.') continue;
    if (part === '..') { if (relative.length) relative.pop(); continue; }
    relative.push(part);
  }
  return relative.join('\\');
}

export function parseMarkdown(text) {
  const lines = scanLines(String(text ?? '').replace(/^\uFEFF/u, ''));
  return { blocks: parseBlocks(lines, 0, lines.length), lineCount: lines.length };
}

function scanLines(text) {
  const lines = [];
  let start = 0;
  let number = 1;
  for (;;) {
    const newline = text.indexOf('\n', start);
    const end = newline < 0 ? text.length : newline;
    const value = text.slice(start, end).replace(/\r$/u, '');
    // Only leading tabs are expanded; a tab inside code content stays intact.
    lines.push({ text: value.replace(/^\t+/u, tabs => '    '.repeat(tabs.length)), line: number });
    if (newline < 0) break;
    start = end + 1;
    number += 1;
  }
  return lines;
}

function parseBlocks(lines, from, to) {
  const blocks = [];
  let index = from;
  while (index < to) {
    const line = lines[index];
    if (!line.text.trim()) { index += 1; continue; }

    const fence = fenceStart(line.text);
    if (fence) {
      const result = readFence(lines, index, to, fence);
      blocks.push(result.block);
      index = result.next;
      continue;
    }
    const heading = atxHeading(line.text);
    if (heading) {
      blocks.push({ type: 'heading', level: heading.level, inline: parseInline(heading.text), line: line.line });
      index += 1;
      continue;
    }
    if (isRule(line.text)) {
      blocks.push({ type: 'hr', line: line.line });
      index += 1;
      continue;
    }
    if (/^ {0,3}>/u.test(line.text)) {
      const result = readQuote(lines, index, to);
      blocks.push(result.block);
      index = result.next;
      continue;
    }
    const marker = listMarker(line.text);
    if (marker) {
      const result = readList(lines, index, to, marker);
      blocks.push(result.block);
      index = result.next;
      continue;
    }
    const table = readTable(lines, index, to);
    if (table) {
      blocks.push(table.block);
      index = table.next;
      continue;
    }
    const setext = index + 1 < to ? /^ {0,3}(=+|-+)[ \t]*$/u.exec(lines[index + 1].text) : null;
    if (setext) {
      blocks.push({ type: 'heading', level: setext[1][0] === '=' ? 1 : 2, inline: parseInline(line.text.trim()), line: line.line });
      index += 2;
      continue;
    }
    if (/^ {4}/u.test(line.text)) {
      const result = readIndentedCode(lines, index, to);
      blocks.push(result.block);
      index = result.next;
      continue;
    }
    const paragraph = readParagraph(lines, index, to);
    blocks.push(paragraph.block);
    index = paragraph.next;
  }
  return blocks;
}

function startsBlock(lines, index, to) {
  const text = lines[index].text;
  if (!text.trim()) return true;
  if (atxHeading(text) || fenceStart(text) || isRule(text) || /^ {0,3}>/u.test(text)) return true;
  if (listMarker(text)) return true;
  if (/^ {4}/u.test(text)) return true;
  return index + 1 < to && Boolean(tableHeader(lines, index, to));
}

function readParagraph(lines, index, to) {
  const parts = [];
  let cursor = index;
  while (cursor < to) {
    const current = lines[cursor];
    if (!current.text.trim()) break;
    if (cursor > index && startsBlock(lines, cursor, to)) break;
    parts.push(current.text.replace(/^ {0,3}/u, ''));
    cursor += 1;
  }
  return { block: { type: 'paragraph', inline: parseInline(parts.join('\n')), line: lines[index].line }, next: cursor };
}

function atxHeading(text) {
  const match = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/u.exec(text);
  if (!match) return null;
  return { level: match[1].length, text: (match[2] ?? '').replace(/[ \t]+#+[ \t]*$/u, '').trim() };
}

function isRule(text) {
  return /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/u.test(text);
}

function fenceStart(text) {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(text);
  if (!match) return null;
  if (match[1][0] === '`' && match[2].includes('`')) return null;
  return { marker: match[1][0], length: match[1].length, info: match[2].trim() };
}

function readFence(lines, index, to, fence) {
  const close = new RegExp('^ {0,3}' + fence.marker.repeat(fence.length) + '+[ \\t]*$', 'u');
  const value = [];
  let cursor = index + 1;
  while (cursor < to) {
    if (close.test(lines[cursor].text)) { cursor += 1; break; }
    value.push(lines[cursor].text);
    cursor += 1;
  }
  const lang = (fence.info.split(/\s+/u)[0] ?? '').replace(/[^A-Za-z0-9_+#.-]/gu, '');
  return { block: { type: 'code', value: value.join('\n'), lang, line: lines[index].line }, next: cursor };
}

function readQuote(lines, index, to) {
  const inner = [];
  let cursor = index;
  while (cursor < to) {
    const text = lines[cursor].text;
    const match = /^ {0,3}>[ \t]?(.*)$/u.exec(text);
    if (match) {
      inner.push({ text: match[1], line: lines[cursor].line });
      cursor += 1;
      continue;
    }
    if (!text.trim()) {
      let look = cursor + 1;
      while (look < to && !lines[look].text.trim()) look += 1;
      if (look < to && /^ {0,3}>/u.test(lines[look].text)) {
        inner.push({ text: '', line: lines[cursor].line });
        cursor += 1;
        continue;
      }
      break;
    }
    if (startsBlock(lines, cursor, to)) break;
    inner.push({ text, line: lines[cursor].line });
    cursor += 1;
  }
  return {
    block: { type: 'quote', blocks: parseBlocks(inner, 0, inner.length), line: lines[index].line },
    next: cursor,
  };
}

function listMarker(text) {
  const match = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+|$)(.*)$/u.exec(text);
  if (!match) return null;
  const ordered = /\d/u.test(match[2]);
  const spacing = match[3].length === 0 ? 1 : match[3].length > 4 ? 1 : match[3].length;
  return {
    indent: match[1].length,
    ordered,
    start: ordered ? Number.parseInt(match[2], 10) : 1,
    contentIndent: match[1].length + match[2].length + spacing,
    text: match[4],
  };
}

function readList(lines, index, to, first) {
  const items = [];
  const base = first.indent;
  let cursor = index;
  while (cursor < to) {
    const line = lines[cursor];
    const marker = listMarker(line.text);
    if (!marker || marker.ordered !== first.ordered || marker.indent > base) break;
    const content = [{ text: marker.text, line: line.line }];
    let next = cursor + 1;
    let blanks = 0;
    while (next < to) {
      const current = lines[next];
      const indent = /^ */u.exec(current.text)[0].length;
      if (!current.text.trim()) {
        blanks += 1;
        content.push({ text: '', line: current.line });
        next += 1;
        continue;
      }
      if (indent >= marker.contentIndent) {
        content.push({ text: current.text.slice(marker.contentIndent), line: current.line });
        blanks = 0;
        next += 1;
        continue;
      }
      if (blanks === 0 && !startsBlock(lines, next, to) && !listMarker(current.text)) {
        content.push({ text: current.text.replace(/^ {0,3}/u, ''), line: current.line });
        next += 1;
        continue;
      }
      break;
    }
    while (content.length && !content[content.length - 1].text.trim()) content.pop();
    let checked;
    const task = /^\[([ xX])\](?:[ \t]+(.*))?$/u.exec(content[0]?.text ?? '');
    if (task) {
      checked = task[1] !== ' ';
      content[0] = { text: task[2] ?? '', line: content[0].line };
    }
    items.push({ line: line.line, checked, blocks: parseBlocks(content, 0, content.length) });
    cursor = next;
  }
  return {
    block: { type: 'list', ordered: first.ordered, start: first.start, items, line: lines[index].line },
    next: cursor,
  };
}

function readIndentedCode(lines, index, to) {
  const value = [];
  let cursor = index;
  while (cursor < to) {
    const text = lines[cursor].text;
    if (!text.trim()) { value.push(''); cursor += 1; continue; }
    if (!/^ {4}/u.test(text)) break;
    value.push(text.slice(4));
    cursor += 1;
  }
  while (value.length && !value[value.length - 1]) value.pop();
  return { block: { type: 'code', value: value.join('\n'), lang: '', line: lines[index].line }, next: cursor };
}

function tableHeader(lines, index, to) {
  if (index + 1 >= to) return null;
  if (!lines[index].text.includes('|')) return null;
  const header = splitRow(lines[index].text);
  const delimiter = splitRow(lines[index + 1].text);
  if (!header || !delimiter || header.length !== delimiter.length) return null;
  const align = [];
  for (const cell of delimiter) {
    const value = cell.trim();
    if (!/^:?-{1,}:?$/u.test(value)) return null;
    align.push(value.startsWith(':') && value.endsWith(':') ? 'center'
      : value.endsWith(':') ? 'right' : value.startsWith(':') ? 'left' : null);
  }
  return { header, align };
}

function readTable(lines, index, to) {
  const head = tableHeader(lines, index, to);
  if (!head) return null;
  const rows = [];
  let cursor = index + 2;
  while (cursor < to) {
    const text = lines[cursor].text;
    if (!text.trim() || !text.includes('|')) break;
    if (listMarker(text) || atxHeading(text) || fenceStart(text) || isRule(text)) break;
    const cells = splitRow(text);
    if (!cells) break;
    rows.push(Array.from({ length: head.header.length }, (_, cell) => cells[cell] ?? ''));
    cursor += 1;
  }
  return {
    block: { type: 'table', header: head.header.map(parseInline), align: head.align, rows: rows.map(row => row.map(parseInline)), line: lines[index].line },
    next: cursor,
  };
}

function splitRow(text) {
  if (!text.includes('|')) return null;
  let value = text.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
  const cells = [];
  let cell = '';
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if (character === '\\' && value[index + 1] === '|') { cell += '|'; index += 1; continue; }
    if (character === '|') { cells.push(cell.trim()); cell = ''; continue; }
    cell += character;
  }
  cells.push(cell.trim());
  return cells;
}

const escapable = new Set(['\\', '`', '*', '_', '{', '}', '[', ']', '(', ')', '#', '+', '-', '.', '!', '~', '|', '>']);

export function parseInline(source) {
  const text = String(source ?? '');
  const nodes = [];
  let buffer = '';
  let index = 0;
  const flush = () => {
    if (!buffer) return;
    nodes.push({ type: 'text', value: buffer });
    buffer = '';
  };

  while (index < text.length) {
    const character = text[index];

    if (character === '\\' && escapable.has(text[index + 1])) {
      buffer += text[index + 1];
      index += 2;
      continue;
    }
    if (character === '`') {
      const run = /^`+/u.exec(text.slice(index))[0];
      const close = closingBackticks(text, index + run.length, run);
      if (close >= 0) {
        let value = text.slice(index + run.length, close).replace(/\n/gu, ' ');
        if (value.length > 2 && value.startsWith(' ') && value.endsWith(' ') && value.trim()) value = value.slice(1, -1);
        flush();
        nodes.push({ type: 'code', value });
        index = close + run.length;
        continue;
      }
      buffer += run;
      index += run.length;
      continue;
    }
    if (character === '!' && text[index + 1] === '[') {
      const image = readInlineTarget(text, index + 1);
      if (image) {
        flush();
        nodes.push({ type: 'image', src: image.href, alt: image.label, title: image.title });
        index = image.end;
        continue;
      }
    }
    if (character === '[') {
      const link = readInlineTarget(text, index);
      if (link) {
        flush();
        nodes.push({ type: 'link', href: link.href, title: link.title, children: parseInline(link.label) });
        index = link.end;
        continue;
      }
    }
    if (character === '~' && text[index + 1] === '~') {
      const close = findMarker(text, index, '~~', 2);
      if (close >= 0) {
        flush();
        nodes.push({ type: 'del', children: parseInline(text.slice(index + 2, close)) });
        index = close + 2;
        continue;
      }
    }
    if (character === '*' || character === '_') {
      const double = text[index + 1] === character;
      const emphasis = double ? readEmphasis(text, index, character + character) : null;
      if (emphasis) {
        flush();
        nodes.push({ type: 'strong', children: parseInline(emphasis.inner) });
        index = emphasis.end;
        continue;
      }
      const single = readEmphasis(text, index, character);
      if (single) {
        flush();
        nodes.push({ type: 'em', children: parseInline(single.inner) });
        index = single.end;
        continue;
      }
      buffer += character;
      index += 1;
      continue;
    }
    if (character === '<') {
      const rest = text.slice(index);
      const autolink = /^<((?:https?|mailto):[^<>\s]+)>/iu.exec(rest);
      const mail = /^<([a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+)>/iu.exec(rest);
      if (autolink || mail) {
        const href = autolink ? autolink[1] : 'mailto:' + mail[1];
        const label = autolink ? autolink[1] : mail[1];
        flush();
        nodes.push({ type: 'link', href, title: undefined, children: [{ type: 'text', value: label }] });
        index += (autolink ?? mail)[0].length;
        continue;
      }
      buffer += character;
      index += 1;
      continue;
    }
    if (character === '\n') {
      const hard = / {2,}$/u.test(buffer) || /\\$/u.test(buffer);
      if (hard) {
        buffer = buffer.replace(/ {2,}$/u, '').replace(/\\$/u, '');
        flush();
        nodes.push({ type: 'break' });
      } else buffer += ' ';
      index += 1;
      continue;
    }
    buffer += character;
    index += 1;
  }
  flush();
  return nodes;
}

function closingBackticks(text, from, run) {
  let cursor = from;
  while (cursor < text.length) {
    const next = text.indexOf(run, cursor);
    if (next < 0) return -1;
    if (text[next - 1] === '`' || text[next + run.length] === '`') { cursor = next + 1; continue; }
    return next;
  }
  return -1;
}

function findMarker(text, index, marker, skip) {
  let cursor = index + skip;
  while (cursor < text.length) {
    const found = text.indexOf(marker, cursor);
    if (found < 0) return -1;
    if (text[found - 1] === '\\') { cursor = found + 1; continue; }
    if (found === index + skip) { cursor = found + marker.length; continue; }
    return found;
  }
  return -1;
}

function readEmphasis(text, index, marker) {
  if (marker[0] === '_' && index > 0 && /[A-Za-z0-9]/u.test(text[index - 1])) return null;
  const after = index + marker.length;
  if (after >= text.length || /\s/u.test(text[after])) return null;
  let cursor = after;
  while (cursor < text.length) {
    const found = text.indexOf(marker, cursor);
    if (found < 0) return null;
    if (text[found - 1] === '\\' || text[found - 1] === ' ' || text[found - 1] === '\n') { cursor = found + marker.length; continue; }
    if (marker[0] === '_' && /[A-Za-z0-9]/u.test(text[found + marker.length] ?? '')) { cursor = found + marker.length; continue; }
    return { inner: text.slice(after, found), end: found + marker.length };
  }
  return null;
}

function readInlineTarget(text, index) {
  let depth = 0;
  let cursor = index;
  let close = -1;
  for (; cursor < text.length; cursor++) {
    const character = text[cursor];
    if (character === '\\') { cursor += 1; continue; }
    if (character === '[') depth += 1;
    else if (character === ']') {
      depth -= 1;
      if (depth === 0) { close = cursor; break; }
    }
  }
  if (close < 0 || text[close + 1] !== '(') return null;
  let end = close + 2;
  let nested = 0;
  for (; end < text.length; end++) {
    const character = text[end];
    if (character === '\\') { end += 1; continue; }
    if (character === '(') nested += 1;
    else if (character === ')') {
      if (nested === 0) break;
      nested -= 1;
    }
  }
  if (end >= text.length) return null;
  const destination = splitDestination(text.slice(close + 2, end).trim());
  return { label: text.slice(index + 1, close), href: destination.href, title: destination.title, end: end + 1 };
}

function splitDestination(value) {
  if (!value) return { href: '', title: undefined };
  if (value.startsWith('<')) {
    const close = value.indexOf('>');
    if (close > 0) {
      const title = value.slice(close + 1).trim().replace(/^["'(]/u, '').replace(/["')]$/u, '');
      return { href: value.slice(1, close), title: title || undefined };
    }
  }
  const match = /^(\S+)(?:\s+(?:"([^"]*)"|'([^']*)'|\(([^)]*)\)))?$/u.exec(value);
  if (!match) return { href: value, title: undefined };
  return { href: match[1], title: match[2] ?? match[3] ?? match[4] };
}
