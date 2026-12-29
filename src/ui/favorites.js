import { t as trExplorer } from '../locales/index.js';
import { pathKey, pathName, renamePath, underPath, localPath } from './navigation.js';
import { icon } from './interface-icon.js';
import { fileIcon } from './file-icon.js';

const key = 'dsh-workspace-explorer.favorites';
const dragType = 'application/x-dwe-favorite';
const { createElement: h, useLayoutEffect, useRef, useState, useSyncExternalStore } = react;
const listeners = new Set();

function unique(paths) {
  const seen = new Set();
  return paths.filter(path => {
    const id = pathKey(path);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function read() {
  try {
    const paths = JSON.parse(localStorage.getItem(key));
    return Array.isArray(paths) ? unique(paths.map(path => localPath(path)).filter(Boolean)) : [];
  } catch { return []; }
}

let folders = read();

function update(next, persist = true) {
  if (next.length === folders.length && next.every((path, index) => path === folders[index])) return;
  folders = next;
  if (persist) {
    try { localStorage.setItem(key, JSON.stringify(folders)); } catch { /* Keep the current window's favorites. */ }
  }
  for (const listener of listeners) listener();
}

function storageChanged(event) {
  if (event.key === key || event.key === null) update(read(), false);
}

function subscribe(listener) {
  if (!listeners.size) window.addEventListener('storage', storageChanged);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', storageChanged);
  };
}

export function useFavorites() {
  return useSyncExternalStore(subscribe, () => folders);
}

export function removeFavorite(path) {
  update(folders.filter(folder => pathKey(folder) !== pathKey(path)));
}

export function toggleFavorite(path) {
  if (folders.some(folder => pathKey(folder) === pathKey(path))) removeFavorite(path);
  else update([...folders, path]);
}

export function clearFavorites() {
  update([]);
}

export function renameFavorites(from, to) {
  update(unique(folders.map(path => renamePath(path, from, to))));
}

function moveFavorite(from, to, after) {
  if (from === to || !folders.includes(from) || !folders.includes(to)) return;
  const next = folders.filter(path => path !== from);
  next.splice(next.indexOf(to) + Number(after), 0, from);
  update(next);
}

export function Favorites({ nested = false, anchor, close, folders, navigate, currentPath, removeIcon, workspaceMode, root, openLocalTab }) {
  const panel = useRef(null);
  const dragged = useRef(null);
  const dropRow = useRef(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [editing, setEditing] = useState(false);

  function clearDropRow() {
    if (dropRow.current) delete dropRow.current.dataset.dweFavoriteDrop;
    dropRow.current = null;
  }

  function resetDrag() {
    dragged.current = null;
    clearDropRow();
  }

  function stopEditing() {
    resetDrag();
    setEditing(false);
    setConfirmClear(false);
    requestAnimationFrame(() => panel.current?.querySelector('.dwe-favorites-edit')?.focus({ preventScroll: true }));
  }

  function isAfter(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientY >= bounds.top + bounds.height / 2;
  }

  useLayoutEffect(() => {
    const popup = panel.current;
    if (nested) {
      // The parent FileMenu owns positioning and outside-click dismissal.
      if (editing) popup.querySelector('.dwe-favorites-exit')?.focus({ preventScroll: true });
      return;
    }
    const button = anchor.current;
    const parent = popup.offsetParent;
    if (!button || !parent) return;

    function position() {
      const bounds = parent.getBoundingClientRect();
      const trigger = button.getBoundingClientRect();
      popup.style.left = Math.max(4, Math.min(trigger.right - bounds.left - popup.offsetWidth,
        bounds.width - popup.offsetWidth - 4)) + 'px';
      popup.style.maxHeight = `min(250px, 50vh, ${Math.max(0, bounds.height - 8)}px)`;
      popup.style.top = Math.max(4, Math.min(trigger.bottom - bounds.top + 4,
        bounds.height - popup.offsetHeight - 4)) + 'px';
    }

    const observer = new ResizeObserver(position);
    observer.observe(parent);
    observer.observe(popup);
    position();
    const lifetime = new AbortController();
    const options = { capture: true, signal: lifetime.signal };
    function outside(event) {
      if (event.target.hasAttribute?.('data-dwe-favorite-scroll')) return;
      if (popup.contains(event.target) || button.contains(event.target)) return;
      close();
    }
    for (const event of ['pointerdown', 'click', 'wheel', 'focusin']) {
      document.addEventListener(event, outside, options);
    }
    window.addEventListener('blur', close, { signal: lifetime.signal });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (editing && popup.contains(event.target)) {
          event.preventDefault();
          stopEditing();
          return;
        }
        if (popup.contains(document.activeElement)) button.focus({ preventScroll: true });
        close();
      } else outside(event);
    }, options);
    return () => { observer.disconnect(); lifetime.abort(); };
  }, [anchor, nested, nested ? null : close, editing]);

  return h('section', { ref: panel, className: 'dwe-favorites dwe-file-menu-panel', 'aria-label': trExplorer('ui.favorites'),
    'data-editing': editing || undefined,
    onKeyDown: nested && editing ? event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      stopEditing();
    } : undefined },
    h('header', null, h('strong', null, trExplorer('ui.favorites')),
      editing && h('button', { type: 'button', className: 'dwe-clear-favorites',
        disabled: !folders.length, onClick: () => {
          if (!confirmClear) { setConfirmClear(true); return; }
          clearFavorites();
          setConfirmClear(false);
        } }, confirmClear ? trExplorer('ui.clear') + folders.length + trExplorer('ui.items2') : trExplorer('ui.clearFavorites')),
      editing ? h('button', { type: 'button', className: 'dwe-favorites-exit', onClick: stopEditing }, trExplorer('ui.exit'))
        : h('button', { type: 'button', className: 'dwe-tool dwe-favorites-edit', title: trExplorer('ui.editFavorites'),
          'aria-label': trExplorer('ui.editFavorites'), onClick: () => setEditing(true) }, icon('favorites-edit', 18))),
    folders.length ? h('ul', { onDragLeave: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) clearDropRow();
    } }, ...folders.map(path => {
      const name = pathName(path);
      const outsideRoot = workspaceMode && !underPath(path, root);
      return h('li', {
        key: path, draggable: editing,
        onDragStart: event => {
          if (!editing) { event.preventDefault(); return; }
          dragged.current = path;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData(dragType, path);
        },
        onDragOver: event => {
          if (!dragged.current || !event.dataTransfer.types.includes(dragType)) return;
          if (dropRow.current !== event.currentTarget) clearDropRow();
          if (dragged.current === path) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          dropRow.current = event.currentTarget;
          dropRow.current.dataset.dweFavoriteDrop = isAfter(event) ? 'after' : 'before';
        },
        onDrop: event => {
          const from = dragged.current;
          if (!from || event.dataTransfer.getData(dragType) !== from) return;
          event.preventDefault();
          resetDrag();
          moveFavorite(from, path, isAfter(event));
        },
        onDragEnd: resetDrag,
      },
        h('button', {
          type: 'button', className: 'dwe-favorite-location', title: outsideRoot ? trExplorer('ui.outsideWorkspace') + path : path,
          'aria-disabled': editing || undefined,
          onClick: editing ? undefined : () => navigate(path),
          disabled: !editing && outsideRoot,
          'aria-current': pathKey(currentPath) === pathKey(path) ? 'location' : undefined,
        }, fileIcon(name, 'directory'),
        h('span', { className: 'dwe-favorite-text' }, name)),
        !editing && outsideRoot && h('button', { type: 'button', className: 'dwe-outside',
          title: trExplorer('ui.openInNewLocalTab') + path, onClick: () => openLocalTab(path) }, trExplorer('ui.outsideWorkspaceOpenInNewTab')),
        editing && h('button', {
          type: 'button', className: 'dwe-tool', title: trExplorer('ui.removeFavorite'), 'aria-label': trExplorer('ui.removeFavorite2') + name,
          onClick: () => removeFavorite(path),
        }, removeIcon));
    })) : h('p', null, trExplorer('ui.clickTheStarInTheAddress')));
}
