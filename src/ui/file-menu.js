import { useExplorerLocale, t as trExplorer, localText } from '../locales/index.js';
import { trashLabel } from './platform.js';

const { createElement: h, Fragment, useLayoutEffect, useRef, useState } = react;

function positionSubmenu(parent, trigger, panel) {
  const bounds = parent.getBoundingClientRect();
  const row = trigger.getBoundingClientRect();
  const width = panel.offsetWidth;
  const left = bounds.left - width - 2;
  const right = bounds.right + 2;
  let x = left;
  let y = row.top - 4;
  if (left < 4) {
    x = right;
    if (right + width > window.innerWidth - 4) {
      // On a narrow desktop leave the parent row available to toggle back.
      x = row.right - width;
      const above = row.top > window.innerHeight - row.bottom;
      const room = (above ? row.top : window.innerHeight - row.bottom) - 8;
      panel.style.maxHeight = Math.max(40, room) + 'px';
      y = above ? row.top - panel.offsetHeight - 4 : row.bottom + 4;
    }
  }
  panel.style.left = Math.max(4, Math.min(x, window.innerWidth - width - 4)) + 'px';
  panel.style.top = Math.max(4, Math.min(y, window.innerHeight - panel.offsetHeight - 4)) + 'px';
}

export function FileMenu({ menu, groups, close, invoke, caption, label = trExplorer('ui.fileActions'), closing = false, onExited }) {
  const language = useExplorerLocale();
  const root = useRef(null);
  const submenu = useRef(null);
  const [expanded, setExpanded] = useState(null);
  const active = expanded?.menu === menu ? expanded : null;
  useLayoutEffect(() => {
    const node = root.current;
    if (closing) {
      // Wait only for this popup. A quick reopen cancels this cleanup.
      let cancelled = false;
      const fades = node.getAnimations().filter(animation => animation.transitionProperty === 'opacity');
      Promise.allSettled(fades.map(animation => animation.finished)).then(() => {
        if (!cancelled) onExited(null);
      });
      return () => { cancelled = true; };
    }
    node.style.maxHeight = '';
    const bounds = node.getBoundingClientRect();
    const anchor = menu.trigger?.getBoundingClientRect();
    let x = menu.x;
    let y = (menu.y ?? 0) + (node.querySelector('button')?.offsetHeight ?? 0) / 2;
    if (anchor && menu.placement === 'left') {
      const room = Math.max(1, anchor.left - 8);
      const height = window.innerHeight - 8;
      node.toggleAttribute('data-dwe-menu-columns', bounds.height > height && room >= 350);
      const scale = Math.min(1, room / node.offsetWidth, height / node.offsetHeight);
      node.style.transform = scale < 1 ? 'scale(' + scale + ')' : '';
      node.style.right = (window.innerWidth - anchor.left + 4) + 'px';
      node.style.top = Math.max(4, Math.min(anchor.top, window.innerHeight - node.offsetHeight * scale - 4)) + 'px';
    } else if (anchor) {
      x = menu.source === 'search-scope' ? anchor.left - 4 : anchor.right - bounds.width;
      y = anchor.bottom + 4;
      if (y + bounds.height > window.innerHeight - 4) {
        if (anchor.top >= bounds.height + 8) y = anchor.top - bounds.height - 4;
        else if (anchor.left >= bounds.width + 8) x = anchor.left - bounds.width - 4;
        else if (anchor.right + bounds.width + 8 <= window.innerWidth) x = anchor.right + 4;
        else {
          const above = anchor.top > window.innerHeight - anchor.bottom;
          const space = (above ? anchor.top : window.innerHeight - anchor.bottom) - 8;
          node.style.maxHeight = Math.max(40, space) + 'px';
          if (above) y = 4;
        }
      }
    }
    if (menu.placement !== 'left') {
      node.style.left = Math.max(4, Math.min(x, window.innerWidth - bounds.width - 4)) + 'px';
      node.style.top = Math.max(4, Math.min(y, window.innerHeight - node.offsetHeight - 4)) + 'px';
    }
    const checked = menu.source === 'search-scope' && node.querySelector('button[aria-checked="true"]');
    (checked || node.querySelector('button:not(:disabled)') || node).focus({ preventScroll: true });
  }, [menu, closing, onExited, language]);

  useLayoutEffect(() => {
    if (!active || closing || !submenu.current) return;
    const panel = submenu.current;
    const node = root.current;
    const position = () => positionSubmenu(node, active.trigger, panel);
    position();
    const observer = panel.hasAttribute?.('data-dwe-favorites-column') ? new ResizeObserver(position) : null;
    observer?.observe(panel);
    (panel.querySelector('button:not(:disabled)') || panel).focus({ preventScroll: true });
    const collapse = () => setExpanded(null);
    node.addEventListener('scroll', collapse);
    return () => { observer?.disconnect(); node.removeEventListener('scroll', collapse); };
  }, [active, closing]);

  useLayoutEffect(() => {
    if (closing) return;
    const node = root.current;
    const toolbar = menu.source === 'more';
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    function outside(event) {
      if (event.target.hasAttribute?.('data-dwe-favorite-scroll')) return;
      // The trigger owns its click. Closing on pointerdown would reopen the menu on click.
      if (menu.trigger?.contains(event.target)) return;
      // Blank grid cells and the gutter between panels are outside the visible popup.
      const gap = toolbar && event.target === node && ['pointerdown', 'click', 'contextmenu'].includes(event.type);
      if (!gap && node.contains(event.target)) return;
      close();
    }
    const scope = toolbar ? window : document;
    scope.addEventListener('pointerdown', outside, options);
    scope.addEventListener('click', outside, options);
    scope.addEventListener('focusin', outside, options);
    scope.addEventListener('wheel', outside, options);
    if (toolbar) scope.addEventListener('contextmenu', outside, options);
    // Focus moves to the embedded document when a click lands in a preview iframe.
    window.addEventListener('blur', close, { signal: controller.signal });
    window.addEventListener('resize', close, options);
    return () => controller.abort();
  }, [close, menu.trigger, menu.source, closing]);

  function renderPanel({ label, items }, nested = false) {
    return h('div', { className: 'dwe-file-menu-panel', key: nested ? 'submenu:' + active.id : 'group:' + (items[0]?.id ?? label), role: nested ? 'menu' : 'group', 'aria-label': label,
      ...(nested && { ref: submenu, tabIndex: -1, 'data-dwe-view-column': true }) },
      ...items.map((item, index) => h(Fragment, { key: item.id },
        index > 0 && (item.divider || item.id === 'reveal') && h('div', { className: 'dwe-file-menu-divider', role: 'separator' }),
        h('button', {
          type: 'button', role: item.checked === undefined ? 'menuitem' : item.toggle ? 'menuitemcheckbox' : 'menuitemradio', 'aria-checked': item.checked, disabled: item.disabled, 'data-dwe-action': item.id,
          'data-dwe-destructive': item.destructive || undefined,
          ...(item.submenu && { 'aria-haspopup': 'menu', 'aria-expanded': active?.id === item.id }),
          onClick: closing ? undefined : event => {
            if (!item.submenu) return invoke(item.id);
            setExpanded(active?.id === item.id ? null : { menu, id: item.id, trigger: event.currentTarget });
          },
        }, item.icon, h('span', null, item.label),
          item.submenu && h('span', { className: 'dwe-submenu-arrow', 'aria-hidden': true }, '‹'),
          item.checked && h('span', { className: 'dwe-menu-check', 'aria-hidden': true }, '✓')))));
  }
  const panels = groups.filter(group => group.items.length).map(group => renderPanel(group));
  const child = active && groups.flatMap(group => group.items).find(item => item.id === active.id)?.submenu;
  if (child?.content) {
    panels.push(h('div', { key: 'submenu:' + active.id, ref: submenu, tabIndex: -1, role: 'menu',
      'aria-label': child.label, 'data-dwe-favorites-column': true }, child.content));
  } else if (child) panels.push(renderPanel(child, true));

  return reactDom.createPortal(h('div', {
    // A portal mounted on body still belongs to its originating preview window.
    'data-dwe-float-menu': (menu.trigger ?? menu.origin)?.closest?.('[data-dwe-file-preview-float]') ? '' : undefined,
    'data-dwe-closing': closing || undefined, 'aria-hidden': closing || undefined, inert: closing || undefined,
    ref: root, className: 'dwe-file-menu', 'data-dwe-menu': menu.source, 'data-dwe-placement': menu.placement, role: 'menu', 'aria-label': label, tabIndex: -1,
    onContextMenu: event => event.preventDefault(),
    onKeyDown: event => {
      if (closing) return;
      if (active && (event.key === 'Escape' || event.key === 'ArrowRight')) {
        event.preventDefault();
        event.stopPropagation();
        setExpanded(null);
        active.trigger.focus({ preventScroll: true });
        return;
      }
      if (event.key === 'ArrowLeft' && event.target.matches('button[aria-haspopup="menu"]')) {
        event.preventDefault();
        event.stopPropagation();
        if (active) submenu.current?.querySelector('button:not(:disabled)')?.focus();
        else event.target.click();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      const scope = submenu.current?.contains(event.target) ? submenu.current : root.current;
      const buttons = [...scope.querySelectorAll('button:not(:disabled)')].filter(button => button.closest('[role="menu"]') === scope);
      if (!buttons.length) return;
      const current = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus({ preventScroll: true });
      buttons[next].scrollIntoView({ block: 'nearest' });
      event.preventDefault();
      event.stopPropagation();
    },
  }, caption && h('div', { className: 'dwe-file-menu-panel dwe-menu-caption' }, caption), ...panels), document.body);
}

export function DeleteDialog({ entries, close, remove }) {
  const root = useRef(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const dialog = root.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return h('dialog', {
    ref: root, className: 'dwe-file-dialog', 'aria-label': trExplorer('ui.deleteItems'),
    onKeyDown: event => event.stopPropagation(),
    onCancel: event => { event.preventDefault(); if (!working) close(); },
  }, h('form', {
    onSubmit: async event => {
      event.preventDefault();
      if (working) return;
      setWorking(true);
      setError('');
      try { await remove(); }
      catch (error) { setError(error.message); setWorking(false); }
    },
  },
  h('h2', null, trExplorer(entries.length === 1 ? 'ui.deleteOne' : 'ui.deleteMany', { n: entries.length, bin: localText(trashLabel) })),
  entries.length === 1
    ? h('div', { className: 'dwe-delete-path', title: entries[0].absolute }, entries[0].absolute)
    : h('ul', { className: 'dwe-delete-path dwe-delete-paths' },
      ...entries.map(entry => h('li', { key: entry.absolute, title: entry.absolute }, entry.absolute))),
  error && h('p', { role: 'alert' }, error),
  h('div', { className: 'dwe-dialog-actions' },
    h('button', { type: 'button', autoFocus: true, onClick: close, disabled: working }, trExplorer('ui.cancel')),
    h('button', {
      type: 'submit', 'data-dwe-action': 'delete', disabled: working,
    }, working ? trExplorer('ui.moving') : trExplorer('ui.moveAction', { bin: localText(trashLabel) })))));
}

export function RenameDialog({ entry, close, rename }) {
  const root = useRef(null);
  const input = useRef(null);
  const [name, setName] = useState(entry.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    const dialog = root.current;
    dialog.showModal();
    const dot = entry.type === 'file' ? entry.name.lastIndexOf('.') : -1;
    input.current.setSelectionRange(0, dot > 0 ? dot : entry.name.length);
    return () => dialog.close();
  }, [entry]);

  return h('dialog', {
    ref: root, className: 'dwe-file-dialog', 'aria-label': trExplorer('ui.rename'),
    onKeyDown: event => event.stopPropagation(),
    onCancel: event => { event.preventDefault(); if (!saving) close(); },
  }, h('form', {
    onSubmit: async event => {
      event.preventDefault();
      if (saving || !name.trim()) return;
      setSaving(true);
      setError('');
      try { await rename(name); }
      catch (error) { setError(error.message); setSaving(false); }
    },
  },
  h('h2', null, trExplorer('ui.rename')),
  h('label', null, trExplorer('ui.newName'), h('input', {
    ref: input, value: name, autoFocus: true, spellCheck: false, readOnly: saving,
    onChange: event => { setName(event.target.value); setError(''); },
  })),
  error && h('p', { role: 'alert' }, error),
  h('div', { className: 'dwe-dialog-actions' },
    h('button', { type: 'button', onClick: close, disabled: saving }, trExplorer('ui.cancel')),
    h('button', { type: 'submit', disabled: saving || !name.trim() }, saving ? trExplorer('ui.renaming') : trExplorer('ui.ok')))));
}
