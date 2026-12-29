import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { thumbnailType } from '../thumbnail-types.js';
import { Thumbnail } from './thumbnail.js';
import { previewActions } from './preview-actions.js';
import { audioType } from '../audio-types.js';
import { mediaIcon } from './media-controls.js';
import {
  musicSnapshot, subscribeMusic, musicProgress, subscribeMusicProgress,
  trackKey, watchMusicShortcut, toggleShortcutMusic,
} from './music-player.js';
import { distinctNames } from './file-commands.js';
import { FileMenu } from './file-menu.js';
import { fileIcon } from './file-icon.js';
import { icon } from './interface-icon.js';
import { shortcutDropTarget } from './preview-shortcut-drop.js';
import { releaseShortcut, shortcutReleaseVelocity } from './preview-shortcut-release.js';
import { createTabDragIcon } from './drag-icon.js';
import { createShortcutRailMotion } from './preview-shortcut-rail-motion.js';

const { createElement: h, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } = react;
const slotSelector = '[data-dwe-float-dock-slot]';
export function PreviewWindowButtons({
  closeLabel = trExplorer('ui.closePreview'), closeInMenu = false, floating = false, menuPlacement,
  minimize, openFloat, returnInline, maximize, close, raise, locateNew, openSystem, fileActions,
}) {
    useExplorerLocale();
  const closeGlyph = 'dsw-icon-close-outline-regular';
  const [maximizeLabel, maximizeIcon] = previewActions.fullscreen;
  const [floatLabel, floatIcon] = previewActions.float;
  const maximizeAction = [maximizeIcon, maximizeLabel, maximize];
  const returnAction = ['preview-return-inline', trExplorer('ui.returnToBottomPreview'), returnInline && (() => returnInline(false)), 'preview-return'];
  const [menu, setMenu] = useState(null);
  const secondary = (floating ? [returnAction] : [[floatIcon, floatLabel, openFloat], maximizeAction])
    .filter(action => action[2]);
  if (returnInline || locateNew) secondary.push(['file-folder', trExplorer('ui.locateInNewTab'), locateNew ?? (() => returnInline(true))]);
  if (closeInMenu && close) secondary.push(['close', closeLabel, close]);
  const showMore = event => {
    if (menu) { closeMenu(true); return; }
    const trigger = event.currentTarget;
    setMenu({ source: 'preview', trigger, focus: trigger, placement: menuPlacement });
  };
  const more = ['more', trExplorer('ui.morePreviewActions'), (secondary.length || openSystem) && showMore];
  const minimizeAction = ['float-minimize', trExplorer('ui.minimize'), minimize];
  const windowAction = openFloat ? [floatIcon, trExplorer('ui.exitFullScreen'), () => openFloat()] : maximizeAction;
  const actions = floating ? [more, minimizeAction, windowAction] : [minimizeAction, returnAction, more];
  actions.push(['close', closeLabel, !closeInMenu && close]);
  const contextMenu = event => {
    event.preventDefault();
    event.stopPropagation();
    returnInline(true);
  };
  const controls = actions.filter(([, , click]) => click).map(action => {
    const [name, label, click, tool] = action;
    const button = h('button', {
      key: name, type: 'button', title: label, 'aria-label': label, 'data-dwe-float-action': name,
      'data-dwe-tool': tool,
      ...(name === 'more' && { 'aria-haspopup': 'menu', 'aria-expanded': Boolean(menu) }),
      ...(tool === 'preview-return' && { title: trExplorer('ui.returnToBottomPreviewRightClick'), onContextMenu: contextMenu }),
      onPointerDown: event => {
        event.stopPropagation();
        if (event.button === 0 && !(name === 'more' && menu)) raise?.();
      },
      onClick: click,
    }, name === 'close' && document.getElementById(closeGlyph)
      ? h('svg', { width: 16, height: 16, 'aria-hidden': true }, h('use', { href: '#' + closeGlyph })) : icon(name, 16));
    return button;
  });
  const closeMenu = useCallback(restore => {
    if (restore === true) menu?.focus?.focus({ preventScroll: true });
    setMenu(null);
  }, [menu]);
  const extra = menu && fileActions?.();
  const groups = extra?.groups ?? (openSystem ? [{ label: trExplorer('ui.manageFiles'), items: [
    { id: 'system', label: trExplorer('ui.openWithDefaultApp'), icon: icon('external') },
  ] }] : []);
  return h(react.Fragment, null, ...controls, menu && h(FileMenu, {
    menu, close: closeMenu, label: trExplorer('ui.morePreviewActions'),
    groups: [{ label: trExplorer('ui.openWith'), items: secondary.map(([id, label]) => ({ id, label, icon: icon(id) })) }, ...groups],
    invoke: id => {
      closeMenu(true);
      const action = secondary.find(item => item[0] === id);
      if (action) action[2]();
      else if (id === 'system' && openSystem) openSystem();
      else extra?.invoke(id);
    },
  }));
}

export function PreviewFloatControls({ dock, entry, openFloat, returnInline, openSystem }) {
  useSyncExternalStore(dock.subscribe, () => entry.floatControls);
  useSyncExternalStore(dock.subscribe, () => Boolean(entry.window?.maximized));
  if (!entry.floatControls) return null;
  const maximized = Boolean(entry.window?.maximized);
  const hasFile = entry.stack.tabs.length > 0;
  return reactDom.createPortal(h(PreviewWindowButtons, {
    floating: true,
    minimize: hasFile ? () => dock.minimize(entry) : undefined,
    openFloat: maximized && (hasFile ? openFloat : () => dock.maximize(entry, false)),
    returnInline: hasFile && returnInline,
    openSystem: hasFile && openSystem,
    maximize: !maximized && (() => dock.maximize(entry, true)),
    raise: () => dock.raise(entry),
  }), entry.floatControls);
}

// Subscribe to the clock only for the current track. The rail and other
// shortcuts should not render on timeupdate.
function MusicShortcutProgress({ label }) {
  const { current, duration } = useSyncExternalStore(subscribeMusicProgress, musicProgress);
  const percent = duration > 0 ? Math.min(100, Math.max(0, 100 * current / duration)) : 0;
  return h('span', {
    className: 'dwe-shortcut-progress', role: 'progressbar', 'aria-label': label + trExplorer('ui.playbackPosition2'),
    'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(percent),
  }, h('span', { style: { width: percent + '%' } }));
}

function MusicShortcut({ file, root, mime, label }) {
  const key = trackKey(file);
  useEffect(() => watchMusicShortcut(key), [key]);
  const state = useSyncExternalStore(subscribeMusic, musicSnapshot);
  const active = state.track?.key === key;
  const loading = state.loadingKey === key;
  const failed = state.errorKey === key || (active && state.failed);
  const playing = active && state.playing && !failed;
  const action = loading ? trExplorer('ui.cancelLoading') : playing ? trExplorer('ui.pause') : failed ? trExplorer('ui.playbackFailedClickToRetry') : trExplorer('ui.play');
  return h(react.Fragment, null,
    active && !state.ended && !failed && h(MusicShortcutProgress, { label }),
    h('button', {
      type: 'button', className: 'dwe-shortcut-play', title: action, 'aria-label': action + ' ' + label,
      'aria-pressed': playing, 'aria-busy': loading || undefined,
      onPointerDown: event => event.stopPropagation(),
      onClick: event => {
        event.stopPropagation();
        void toggleShortcutMusic(file, root, mime);
      },
    }, mediaIcon(playing || loading ? 'pause' : 'play', 11)));
}

function DockShortcut({ dock, label, entry, displayed, selected, expanded, openMenu, activate, close, drop, reorder, getSessionId, getDropPreview, prepareShortcutLoad }) {
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const attach = useCallback(node => dock.setShortcutSlot(entry, node), [dock, entry]);
  const { file, root } = entry.stack.tabs[0];
  const mime = audioType(file.name);
  const media = thumbnailType(file.name);
  const mode = entry.window?.maximized ? trExplorer('ui.fullScreen') : trExplorer('ui.floatingWindow');
  const flightState = useSyncExternalStore(dock.subscribe, () => dock.shortcutFlightState(entry));

  useEffect(() => () => drag.current?.cancel(), []);

  function start(event) {
    if (event.button !== 0) return;
    suppressClick.current = false;
    drag.current?.cancel();
    dock.cancelShortcutRelease();
    const button = event.currentTarget;
    const source = button.closest(slotSelector);
    const shelf = source.parentElement;
    const { pointerId, clientX: x, clientY: y } = event;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    let badge;
    let face;
    let label;
    const samples = [{ x, y, time: event.timeStamp }];
    let insertion;
    let geometry;
    let geometryDirty = true;
    let labelText = '';
    const invalidateGeometry = () => { geometryDirty = true; };
    let resize;
    const rail = shelf.closest('.dwe-sidebar-header-controls');
    let railChanges;
    let badgeX;
    let badgeY;

    function cancel() {
      drag.current = null;
      controller.abort();
      resize?.disconnect();
      railChanges?.disconnect();
      insertion?.node.removeAttribute('data-dwe-float-insert');
      source.removeAttribute('data-dwe-float-dragging');
      badge?.dispose();
      if (document.body.hasPointerCapture(pointerId)) document.body.releasePointerCapture(pointerId);
    }

    function measureTargets(sessionId) {
      const slots = [...shelf.querySelectorAll(slotSelector)].map(node => ({ node, rect: node.getBoundingClientRect() }));
      resize.observe(shelf, { box: 'border-box' });
      geometry = { sessionId, width: document.documentElement.clientWidth, height: document.documentElement.clientHeight,
        shelf: shelf.getBoundingClientRect(), fullscreen: Boolean(shelf.closest('[data-dwe-shortcuts-fullscreen]')),
        slots };
      geometryDirty = false;
    }

    function destinationAt(event, fresh = false) {
      const session = getSessionId();
      if (fresh || geometryDirty || geometry?.sessionId !== session) measureTargets(session);
      return shortcutDropTarget({ ...geometry, x: event.clientX, y: event.clientY });
    }

    function insertionAt(y) {
      const { slots } = geometry;
      const candidate = slots.find(slot => slot.rect.bottom + 2 > y) ?? slots.at(-1);
      if (!candidate || candidate.node === source) return;
      return { node: candidate.node, after: y > candidate.rect.top + candidate.rect.height / 2 };
    }

    function positionBadge({ clientX, clientY }) {
      const left = Math.max(0, clientX - 14);
      const top = Math.max(0, clientY - 14);
      if (left === badgeX && top === badgeY) return;
      badgeX = left;
      badgeY = top;
      badge.element.style.transform = 'translate3d(' + left + 'px, ' + top + 'px, 0)';
    }

    function move(event) {
      if (event.pointerId !== pointerId) return;
      while (samples.length && event.timeStamp - samples[0].time > 90) samples.shift();
      const positions = event.getCoalescedEvents?.();
      for (const position of positions?.length ? positions : [event]) {
        samples.push({ x: position.clientX, y: position.clientY, time: position.timeStamp });
      }
      if (!badge && Math.hypot(event.clientX - x, event.clientY - y) < 6) return;
      resize ??= new ResizeObserver(invalidateGeometry);
      const destination = destinationAt(event);
      const mode = destination?.mode;
      if (!badge) {
        railChanges = new MutationObserver(invalidateGeometry);
        if (rail) railChanges.observe(rail, { attributes: true,
          attributeFilter: ['style', 'data-dwe-shortcuts-fullscreen', 'data-dwe-shortcuts-detached'] });
        source.setAttribute('data-dwe-float-dragging', '');
        suppressClick.current = true;
        dock.cancelShortcutFlight(entry);
        document.body.setPointerCapture(pointerId);
        badge = createTabDragIcon(button.querySelector('.dwe-float-dock-file-icon svg'), 'dwe-float-dock-drag');
        badge.element.toggleAttribute('data-opened', displayed);
        face = document.createElement('span');
        face.className = 'dwe-float-dock-drag-face';
        face.append(...badge.element.childNodes);
        badge.element.append(face);
        label = document.createElement('span');
        label.className = 'dwe-shortcut-drop-label';
        badge.element.append(label);
        document.body.append(badge.element);
      }
      event.preventDefault();
      positionBadge(event);
      badge.element.toggleAttribute('data-dwe-shortcut-open-zone', mode === 'window');
      badge.element.toggleAttribute('data-dwe-shortcut-label-right', event.clientX < 150);
      const nextLabel = mode === 'window' ? trExplorer('ui.openInFloatingWindow2')
        : mode === 'reorder' ? trExplorer('ui.reorder') : '';
      if (nextLabel !== labelText) label.textContent = labelText = nextLabel;
      const nextInsertion = mode === 'reorder' ? insertionAt(event.clientY) : undefined;
      if (insertion?.node !== nextInsertion?.node || insertion?.after !== nextInsertion?.after) {
        insertion?.node.removeAttribute('data-dwe-float-insert');
        insertion = nextInsertion;
        insertion?.node.setAttribute('data-dwe-float-insert', insertion.after ? 'after' : 'before');
      }
    }

    function finish(event) {
      if (event.pointerId !== pointerId) return;
      const destination = badge && event.type === 'pointerup' ? destinationAt(event, true) : undefined;
      const target = destination?.mode === 'reorder' ? insertionAt(event.clientY) : undefined;
      if (destination && destination.mode !== 'reorder') {
        const session = getSessionId();
        const released = badge;
        const last = samples.at(-1);
        if (last.x !== event.clientX || last.y !== event.clientY) {
          samples.push({ x: event.clientX, y: event.clientY, time: event.timeStamp });
          positionBadge(event);
        }
        badge = undefined;
        cancel();
        dock.startShortcutRelease(finished => {
          const locate = point => getDropPreview(entry, point);
          const velocity = shortcutReleaseVelocity(samples, event.timeStamp);
          const load = prepareShortcutLoad?.(entry);
          const finish = () => {
            try { load?.finish(); } finally { finished(); }
          };
          return releaseShortcut(released, face, destination, velocity, (point, movesSurface) => {
            if (session !== getSessionId()) return false;
            if (movesSurface) load?.park();
            return drop(entry, point);
          }, locate, point => getDropPreview(entry, point, true), finish);
        });
        return;
      }
      cancel();
      if (target) reorder(entry, target.node.dataset.dweFloatDockSlot, target.after);
    }

    drag.current = { cancel };
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', finish, options);
    window.addEventListener('pointercancel', finish, options);
    window.addEventListener('scroll', invalidateGeometry, { ...options, passive: true });
    window.addEventListener('resize', invalidateGeometry, options);
    window.addEventListener('blur', cancel, { signal: controller.signal });
  }

  return h('div', {
    ref: attach, className: 'dwe-float-dock-slot', 'data-dwe-float-dock-slot': entry.address,
    'data-dwe-music': mime || undefined,
    onFocus: event => {
      if (event.target.matches(':focus-visible')) event.currentTarget.setAttribute('data-dwe-shortcut-keyboard-focus', '');
    },
    onBlur: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute('data-dwe-shortcut-keyboard-focus');
    },
  }, h('button', {
    type: 'button', className: 'dwe-float-dock-button', title: file.absolute + ' · ' + mode, 'aria-pressed': Boolean(displayed),
    'aria-label': (displayed ? trExplorer('ui.minimize') : trExplorer('ui.show')) + mode + trExplorer('ui.preview2') + label,
    'data-dwe-context-selected': selected || undefined, 'aria-expanded': expanded, 'aria-haspopup': 'menu',
    'data-dwe-shortcut-flight-target': (flightState === 'shortcut' || flightState === 'inline') || undefined,
    'data-dwe-shortcut-retracting': flightState === 'retracting' || undefined,
    onClick: event => {
      if (!suppressClick.current || event.detail === 0) activate(entry, event.currentTarget, event);
      suppressClick.current = false;
    },
    onContextMenu: event => {
      event.preventDefault();
      event.stopPropagation();
      openMenu(entry, event);
    },
    onPointerDown: start,
  }, h('span', { className: 'dwe-float-dock-file-icon' }, fileIcon(file.name))),
  h('span', { className: 'dwe-float-dock-label' },
    mime && h(MusicShortcut, { file, root, mime, label }),
    h('span', { className: 'dwe-float-dock-label-content', 'aria-hidden': true },
      fileIcon(file.name), h('span', { className: 'dwe-float-dock-label-name' }, label)),
    h('span', { className: 'dwe-float-dock-label-actions' }, h('button', {
      type: 'button', className: 'dwe-float-dock-label-close', title: trExplorer('ui.close'), 'aria-label': trExplorer('ui.close2') + label,
      onClick: event => close(entry, event),
    }, icon('close', 14)))),
  media && h(Thumbnail, { key: file.absolute + ':' + file.size, path: file.absolute, root, active: true, shortcut: true }));
}

function plusIcon() {
  return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true },
    h('path', { d: 'M8 2V14M2 8H14', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', fill: 'none' }));
}

export function PreviewFloatDock({ dock, host, shortcuts, openEmpty, activate, drop, switchPreview, openFile, locateFile,
  getSessionId, getDropPreview, prepareShortcutLoad, motionEnabled,
}) {
    useExplorerLocale();
  useSyncExternalStore(dock.subscribe, dock.getWindowSnapshot);
  const [menu, setMenu] = useState();
  // Context selection is separate from whether the preview window is showing.
  const [selection, select] = useState();
  const moreOpen = menu?.source === 'rail';
  const railGroup = moreOpen && host.closest('[data-dwe-shortcuts-fullscreen]');
  const sidebarItems = railGroup ? [
    ['mode', trExplorer('ui.exitFullScreen'), 'preview-exit-fullscreen'],
    ['split', trExplorer('ui.splitPane'), 'preview-open-sidebar'],
    ['sidebar-toggle', trExplorer('ui.collapseRightSidebar'), 'dock-to-sidebar'],
  ].flatMap(([key, fallback, glyph]) => {
    const button = railGroup.querySelector('[data-dwe-' + key + '-proxy]');
    if (!button || button.hidden || button.inert) return [];
    return [{ id: key, label: button.getAttribute('aria-label') || fallback, icon: icon(glyph),
      disabled: button.disabled, run: () => button.click() }];
  }) : [];
  const closeMenu = useCallback(restore => {
    if (restore === true) (menu?.trigger ?? menu?.origin)?.focus({ preventScroll: true });
    setMenu(undefined);
  }, [menu]);
  function toggleMore(event) {
    if (moreOpen) { closeMenu(true); return; }
    setMenu({ source: 'rail', trigger: event.currentTarget });
  }
  const rail = useRef(null);
  useLayoutEffect(() => {
    rail.current = createShortcutRailMotion(host, motionEnabled);
    return () => { rail.current.dispose(); rail.current = null; };
  }, [host, motionEnabled]);
  const rows = [...shortcuts].sort((a, b) => (a.entry.window?.shortcutOrder ?? Infinity) - (b.entry.window?.shortcutOrder ?? Infinity));
  const entries = rows.map(({ entry }) => entry);
  const labels = distinctNames(entries.map(item => item.stack.tabs[0]?.file.absolute));
  function closeShortcut(entry, mode, event) {
    rail.current?.hold(event);
    const targets = mode === 'all' ? entries : mode === 'below' ? entries.slice(entries.indexOf(entry) + 1) : [entry];
    rail.current?.captureClose(targets.map(target => target.address));
    dock.close(entries, entry, mode);
  }
  useLayoutEffect(() => {
    rail.current?.sync((address, event) => {
      const entry = entries.find(item => item.address === address);
      if (entry) closeShortcut(entry, 'one', event);
    });
  });
  const selected = selection && entries.includes(selection);
  useEffect(() => {
    if (!selection) return;
    if (!selected) { select(undefined); return; }
    if (menu) return;
    const clear = () => select(undefined);
    document.addEventListener('pointerdown', clear, true);
    return () => document.removeEventListener('pointerdown', clear, true);
  }, [menu, selection, selected]);
  const index = entries.indexOf(menu?.entry);
  // The shortcut represents the first file, even when its window is minimized.
  const shortcut = index >= 0 && !menu.entry.review && menu.entry.stack.tabs[0];
  const closeAll = { id: 'all', label: trExplorer('ui.closeAll'), icon: icon('close'), destructive: true, disabled: !entries.length };
  const isMaximized = Boolean(menu?.entry?.window?.maximized);
  const switchAction = isMaximized ? previewActions.float : previewActions.fullscreen;
  return reactDom.createPortal(h(react.Fragment, null,
    ...rows.map((row, position) => h(DockShortcut, { key: row.entry.key, dock, ...row,
      selected: row.entry === selection, expanded: row.entry === menu?.entry,
      label: labels[position] || row.entry.stack.tabs[0].file.name,
      activate: (entry, button, event) => {
        rail.current?.hold(event);
        select(undefined);
        activate(entry, button);
      },
      close: (entry, event) => closeShortcut(entry, 'one', event),
      drop, getSessionId, getDropPreview, prepareShortcutLoad,
      reorder: (entry, address, after) => dock.reorder(entries, entry, entries.find(target => target.address === address), after),
      openMenu: (entry, event) => {
        select(entry);
        setMenu({ entry, origin: event.currentTarget, x: event.clientX, y: event.clientY });
      } })),
    openEmpty && h('button', {
      type: 'button', className: 'dwe-float-dock-more', title: trExplorer('ui.moreWindowActions'), 'aria-label': trExplorer('ui.moreWindowActions'),
      'aria-haspopup': 'menu', 'aria-expanded': moreOpen, onClick: toggleMore,
    }, icon('more', 16)),
    openEmpty && moreOpen && h(FileMenu, {
      menu, close: closeMenu, label: trExplorer('ui.windowActions'),
      invoke: id => {
        closeMenu(true);
        if (id === 'empty') openEmpty();
        else if (id === 'minimize') dock.minimizeAll();
        else if (id === 'all' && entries.length) closeShortcut(entries[0], 'all');
        else sidebarItems.find(item => item.id === id)?.run();
      },
      groups: [...(sidebarItems.length ? [{ label: trExplorer('ui.rightSidebar'), items: sidebarItems }] : []), { label: trExplorer('ui.windowActions'), items: [
        { id: 'empty', label: trExplorer('ui.newBlankWindow'), icon: plusIcon() },
        { id: 'minimize', label: trExplorer('ui.minimizeAllWindows'), icon: icon('float-minimize'), disabled: !dock.canMinimizeAll() },
        closeAll,
      ] }],
    }),
    index >= 0 && h(FileMenu, {
      menu, close: closeMenu, label: trExplorer('ui.previewActions'),
      invoke: mode => {
        closeMenu();
        if (mode === 'switch') switchPreview(menu.entry, !isMaximized);
        else if (mode === 'system') openFile(shortcut);
        else if (mode === 'locate') locateFile(shortcut.file, menu.entry.target?.paneId);
        else closeShortcut(menu.entry, mode);
      },
      groups: [{ label: trExplorer('ui.previewActions'), items: [
        { id: 'switch', label: switchAction[0], icon: icon(switchAction[1]) },
        { id: 'one', label: trExplorer('ui.close'), icon: icon('close'), destructive: true },
      ] }, ...(shortcut ? [{ label: trExplorer('ui.manageFiles'), items: [
        { id: 'system', label: trExplorer('ui.openWithDefaultApp'), icon: icon('external') },
        { id: 'locate', label: trExplorer('ui.locateInNewTab'), icon: icon('file-folder') },
      ] }] : []), { label: trExplorer('ui.closeMultiple'), items: [
        { id: 'below', label: trExplorer('ui.closeAllBelow'), icon: icon('close'), destructive: true, disabled: index === entries.length - 1 },
        closeAll,
      ] }],
    })), host);
}
