export function hasUnifiedDiff(text) {
  return /^--- [^\n]+\n\+\+\+ [^\n]+\n@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/m.test(text);
}

export function diffKind(line) {
  if (/^(@@ |diff --git |--- |\+\+\+ )/.test(line)) return 'header';
  if (line.startsWith('+')) return 'added';
  if (line.startsWith('-')) return 'removed';
}

export function ReviewButton({ label, onClick, active }) {
  const h = react.createElement;
  return h('button', { className: 'dwe-review-link dwe-extension-button', type: 'button',
    'aria-label': label, title: label, 'aria-pressed': active, 'data-window-drag-exclude': '',
    onClick: event => { event.stopPropagation(); onClick(); } },
    active ? h('svg', { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor',
      strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
      h('path', { d: 'M8 4 3 9l5 5M3 9h9a5 5 0 0 1 5 5v2' })) :
    h('svg', { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', strokeWidth: 2,
      strokeLinecap: 'round', 'aria-hidden': true },
      h('path', { stroke: '#19ab6a', d: 'M4 6h7M7.5 2.5v7' }),
      h('path', { stroke: '#ef5350', d: 'M9 14h7' })));
}
