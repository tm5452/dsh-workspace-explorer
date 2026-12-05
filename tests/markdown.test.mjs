import assert from 'node:assert/strict';
import test from 'node:test';
import { isMarkdownFile, parseInline, parseMarkdown, resolveMarkdownAsset } from '../src/ui/markdown.js';

function firstBlock(source) {
  return parseMarkdown(source).blocks[0];
}

function plain(nodes) {
  return nodes.map(node => {
    if (node.type === 'text') return node.value;
    if (node.type === 'break') return '\n';
    if (node.type === 'code') return '`' + node.value + '`';
    if (node.type === 'image') return '![' + node.alt + ']';
    if (node.type === 'link') return plain(node.children);
    return plain(node.children ?? []);
  }).join('');
}

test('detects Markdown file names', () => {
  assert.equal(isMarkdownFile('README.md'), true);
  assert.equal(isMarkdownFile('notes.markdown'), true);
  assert.equal(isMarkdownFile('A.MKD'), true);
  assert.equal(isMarkdownFile('page.mdx'), false);
  assert.equal(isMarkdownFile('md'), false);
  assert.equal(isMarkdownFile(undefined), false);
});

test('parses ATX and setext headings with source lines', () => {
  const { blocks } = parseMarkdown('# One\n\ntext\n\nTwo\n---\n');
  assert.deepEqual(blocks.map(block => block.type), ['heading', 'paragraph', 'heading']);
  assert.equal(blocks[0].level, 1);
  assert.equal(blocks[0].line, 1);
  assert.equal(blocks[2].level, 2);
  assert.equal(plain(blocks[2].inline), 'Two');
  assert.equal(plain(parseMarkdown('### Closed ###').blocks[0].inline), 'Closed');
});

test('parses GFM tables with alignment, inline cells and escaped pipes', () => {
  const block = firstBlock('| Name | Size |\n|:-----|-----:|\n| `a` | 1 \\| 2 |\n');
  assert.equal(block.type, 'table');
  assert.deepEqual(block.align, ['left', 'right']);
  assert.equal(plain(block.header[0]), 'Name');
  assert.equal(plain(block.rows[0][0]), '`a`');
  assert.equal(plain(block.rows[0][1]), '1 | 2');
});

test('parses fenced and indented code without interpreting content', () => {
  const fenced = firstBlock('```js\nconst a = "<b>";\n```\n');
  assert.equal(fenced.type, 'code');
  assert.equal(fenced.lang, 'js');
  assert.equal(fenced.value, 'const a = "<b>";');

  const long = firstBlock('````\n```\ninner\n````\n');
  assert.equal(long.value, '```\ninner');

  const indented = firstBlock('    plain <script>\n    second\n');
  assert.equal(indented.type, 'code');
  assert.equal(indented.value, 'plain <script>\nsecond');
});

test('parses nested lists, ordered starts and task items', () => {
  const block = firstBlock('3. three\n4. four\n   - [x] done\n   - [ ] open\n');
  assert.equal(block.type, 'list');
  assert.equal(block.ordered, true);
  assert.equal(block.start, 3);
  assert.equal(block.items.length, 2);
  const nested = block.items[1].blocks[1];
  assert.equal(nested.type, 'list');
  assert.equal(nested.items[0].checked, true);
  assert.equal(nested.items[1].checked, false);
  assert.equal(plain(nested.items[0].blocks[0].inline), 'done');
});

test('parses block quotes with nested blocks and lazy continuation', () => {
  const block = firstBlock('> first\n> second\n>\n> - item\n\noutside\n');
  assert.equal(block.type, 'quote');
  assert.equal(block.blocks.length, 2);
  assert.equal(block.blocks[0].type, 'paragraph');
  assert.equal(block.blocks[1].type, 'list');
  assert.equal(plain(block.blocks[0].inline), 'first second');
});

test('keeps paragraphs, rules and hard breaks', () => {
  const { blocks } = parseMarkdown('one\ntwo\n\n---\n\nthree  \nfour\n');
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(plain(blocks[0].inline), 'one two');
  assert.equal(blocks[1].type, 'hr');
  assert.equal(plain(blocks[2].inline), 'three\nfour');
});

test('parses inline emphasis, code, links and images', () => {
  const nodes = parseInline('**bold** *em* ~~gone~~ `a*b` [site](https://example.com "Title") ![alt](pics/a.png)');
  assert.deepEqual(nodes.map(node => node.type), ['strong', 'text', 'em', 'text', 'del', 'text', 'code', 'text', 'link', 'text', 'image']);
  assert.equal(nodes[8].href, 'https://example.com');
  assert.equal(nodes[8].title, 'Title');
  assert.equal(nodes[10].src, 'pics/a.png');
  assert.equal(nodes[10].alt, 'alt');
});

test('leaves raw HTML as text so a preview cannot inject markup', () => {
  const nodes = parseInline('<img src=x onerror=alert(1)> <b>bold</b>');
  assert.deepEqual(nodes.map(node => node.type), ['text']);
  assert.equal(nodes[0].value, '<img src=x onerror=alert(1)> <b>bold</b>');
  assert.equal(parseInline('a & b < c').length, 1);
});

test('resolves local image paths but refuses remote sources', () => {
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', 'img/shot.png'), 'C:\\Work\\docs\\img\\shot.png');
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', '../assets/a%20b.png'), 'C:\\Work\\assets\\a b.png');
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', '.\\a.png'), 'C:\\Work\\docs\\a.png');
  assert.equal(resolveMarkdownAsset('/home/me/docs/readme.md', 'img/a.png'), '/home/me/docs/img/a.png');
  assert.equal(resolveMarkdownAsset('/home/me/docs/readme.md', '/srv/a.png'), '/srv/a.png');
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', 'https://example.com/a.png'), null);
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', 'data:image/png;base64,AA'), null);
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', '#anchor'), null);
});

test('ignores a byte-order mark and accepts forward-slash Windows paths', () => {
  assert.equal(parseMarkdown('\uFEFF# Title').blocks[0].type, 'heading');
  assert.equal(resolveMarkdownAsset('C:/Work/docs/readme.md', 'img/a.png'), 'C:\\Work\\docs\\img\\a.png');
  assert.equal(resolveMarkdownAsset('C:\\Work\\docs\\readme.md', '..\\a.png'), 'C:\\Work\\a.png');
});

test('parses README-style structure without throwing', () => {
  const source = [
    '# Title',
    '',
    'Intro with **bold**, *em* and [a link](https://example.com).',
    '',
    '## Usage',
    '',
    '1. First',
    '2. Second',
    '',
    '```sh',
    'npm test',
    '```',
    '',
    '> Note: `code` inside a quote',
    '',
    '| Column | Value |',
    '| --- | --- |',
    '| one | two |',
    '',
    '<details>',
    '<summary>More</summary>',
    '',
    'hidden text',
    '</details>',
    '',
  ].join('\n');
  const { blocks } = parseMarkdown(source);
  assert.ok(blocks.length >= 8);
  assert.equal(blocks[0].type, 'heading');
  assert.ok(blocks.every(block => Number.isSafeInteger(block.line) && block.line > 0));
});
