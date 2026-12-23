import { thumbnailType } from '../thumbnail-types.js';
import { Thumbnail } from './thumbnail.js';
import { previewActions } from './preview-actions.js';
import { audioType } from '../audio-types.js';
import { mediaIcon } from './media-controls.js';
import {
  musicSnapshot, subscribeMusic, musicProgress, subscribeMusicProgress,
  trackKey, watchMusicShortcut, toggleShortcutMusic,
} from './music-player.js';
import { distinctName } from './file-commands.js';
import { FileMenu } from './file-menu.js';
import { fileIcon } from './file-icon.js';
import { icon } from './interface-icon.js';
import { createDropFrame } from './drop-overlay.js';
import { shortcutDropTarget } from './preview-shortcut-drop.js';
import { releaseShortcut, shortcutReleaseVelocity } from './preview-shortcut-release.js';
import { createTabDragIcon } from './drag-icon.js';
import { createShortcutRailMotion } from './preview-shortcut-rail-motion.js';

const { createElement: h, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } = react;
const slotSelector = '[data-dwe-float-dock-slot]';
function openSidebar(sessionId) {
  if (!sessionId) return;
  const panel = document.querySelector('[data-sidebar-right-panel][data-sidebar-right-open][data-sidebar-right-session="'
    + CSS.escape(sessionId) + '"]');
  if (panel && !panel.closest('[inert], [hidden], [aria-hidden="true"]')) return panel;
}

export function PreviewWindowButtons({
  floating = false, fileActions, menuPlacement, closeLabel = '关闭侧栏预览', minimize, dockFile, openFloat, returnInline, maximize, close, raise, locateNew, openSystem,
}) {
  const closeGlyph = 'dsw-icon-close-outline-regular';
  const modes = [
    [previewActions.sidebar, dockFile],
    [previewActions.float, openFloat],
    [previewActions.fullscreen, maximize],
  ].map(([[label, glyph], run]) => [glyph, label, run]);
  const [menu, setMenu] = useState(null);
  const secondary = floating || close ? [
    ['preview-open-window', previewActions.float[0], !floating && openFloat],
    ['preview-open-sidebar', previewActions.sidebar[0], dockFile],
    ['preview-return-inline', '返回底部预览', returnInline && (() => returnInline(false))],
  ].filter(action => action[2]) : modes.filter(action => action[2]);
  if (returnInline || locateNew) secondary.push(['file-folder', '在新标签中定位', locateNew ?? (() => returnInline(true))]);
  if (openSystem) secondary.push(['external', '用默认应用打开', openSystem]);
  const showMore = event => {
    if (menu) { closeMenu(true); return; }
    const trigger = event.currentTarget;
    setMenu({ source: 'preview', trigger, focus: trigger, placement: menuPlacement });
  };
  const minimizeButton = ['float-minimize', '最小化', minimize];
  const moreButton = ['more', '更多预览操作', secondary.length && showMore];
  const actions = floating ? [
    moreButton, minimizeButton,
    openFloat ? ['preview-open-window', '退出全屏', () => openFloat()] : ['float-maximize', '最大化预览', maximize],
  ] : [
    moreButton, minimizeButton,
    ['float-maximize', '最大化预览', close && maximize],
    ['close', closeLabel, close],
  ];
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
      ...(tool === 'preview-return' && { title: '返回底部预览 · 右键在新标签中定位', onContextMenu: contextMenu }),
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
  return h(react.Fragment, null, ...controls, menu && h(FileMenu, {
    menu, close: closeMenu, label: '更多预览操作',
    groups: [{ label: '打开方式', items: secondary.map(([id, label]) => ({ id, label, icon: icon(id) })) },
      ...(extra?.groups ?? [])],
    invoke: id => {
      closeMenu(true);
      const action = secondary.find(action => action[0] === id);
      if (action) action[2]();
      else extra?.invoke(id);
    },
  }));
}

export function PreviewFloatControls({ dock, entry, dockFile, openFloat, returnInline }) {
  useSyncExternalStore(dock.subscribe, dock.getWindowSnapshot);
  if (!entry.floatControls) return null;
  const maximized = Boolean(entry.window?.maximized);
  const hasFile = entry.stack.tabs.length > 0;
  return reactDom.createPortal(h(PreviewWindowButtons, {
    floating: true,
    minimize: hasFile ? () => dock.minimize(entry) : undefined,
    dockFile: hasFile && dockFile,
    openFloat: maximized && (hasFile ? openFloat : () => dock.maximize(entry, false)),
    returnInline: hasFile && returnInline,
    maximize: !maximized && (() => dock.maximize(entry, true)),
    raise: () => dock.raise(entry),
  }), entry.floatControls);
}

function ShortcutOutline({ mode }) {
  return h('svg', { className: 'dwe-float-dock-outline', viewBox: '0 0 26 26', 'aria-hidden': true, focusable: 'false' },
    mode === 'maximized'
      ? h('rect', { x: 1.5, y: 1.5, width: 23, height: 23, rx: 5.5 })
      : h('path', { strokeLinecap: 'round', d: 'M12.5 1.5H7A5.5 5.5 0 0 0 1.5 7V19A5.5 5.5 0 0 0 7 24.5H12.5' }));
}

// Subscribe to the clock only for the current track. The rail and other
// shortcuts should not render on timeupdate.
function MusicShortcutProgress({ label }) {
  const { current, duration } = useSyncExternalStore(subscribeMusicProgress, musicProgress);
  const percent = duration > 0 ? Math.min(100, Math.max(0, 100 * current / duration)) : 0;
  return h('span', {
    className: 'dwe-shortcut-progress', role: 'progressbar', 'aria-label': label + ' 播放进度',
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
  const action = loading ? '取消加载' : playing ? '暂停' : failed ? '播放失败，点击重试' : '播放';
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

function DockShortcut({ dock, label, entry, floating, displayed, windowMode, openMenu, activate, close, drop, reorder, getSessionId, getDropPreview, prepareShortcutLoad }) {
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const attach = useCallback(node => dock.setShortcutSlot(entry, node), [dock, entry]);
  const { file, root } = entry.stack.tabs[0];
  const mime = audioType(file.name);
  const media = thumbnailType(file.name);
  const previewMode = floating && entry.window?.maximized ? 'maximized' : windowMode ? 'window' : 'sidebar';
  const mode = { maximized: '全屏', window: '小窗', sidebar: '侧栏' }[previewMode];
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
    let paneHint;
    let highlightedPane;
    let insertion;
    let geometry;
    let geometryDirty = true;
    let labelText = '';
    const invalidateGeometry = () => { geometryDirty = true; };
    let resize;
    const rail = shelf.closest('.dwe-sidebar-header-controls');
    let railChanges;
    let watched = new Set();
    let badgeX;
    let badgeY;

    function cancel() {
      drag.current = null;
      controller.abort();
      resize?.disconnect();
      railChanges?.disconnect();
      paneHint?.dispose();
      insertion?.node.removeAttribute('data-dwe-float-insert');
      source.removeAttribute('data-dwe-float-dragging');
      badge?.dispose();
      if (document.body.hasPointerCapture(pointerId)) document.body.releasePointerCapture(pointerId);
    }

    function measureTargets(sessionId) {
      const panel = openSidebar(sessionId);
      const panes = [...(panel?.querySelectorAll('[data-dockkit-pane]') ?? [])]
        .filter(node => !node.closest('[data-dockkit-float], [inert], [hidden], [aria-hidden="true"]'))
        .map(node => ({ id: node.dataset.dockkitPane, node, rect: node.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && rect.height > 0);
      const slots = [...shelf.querySelectorAll(slotSelector)].map(node => ({ node, rect: node.getBoundingClientRect() }));
      const elements = new Set([shelf, ...panes.map(({ node }) => node)]);
      if (panel) elements.add(panel);
      for (const element of watched) if (!elements.has(element)) resize.unobserve(element);
      for (const element of elements) if (!watched.has(element)) resize.observe(element, { box: 'border-box' });
      watched = elements;
      geometry = { sessionId, width: document.documentElement.clientWidth, height: document.documentElement.clientHeight,
        shelf: shelf.getBoundingClientRect(), fullscreen: Boolean(shelf.closest('[data-dwe-shortcuts-fullscreen]')),
        panes, slots };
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
      badge.element.toggleAttribute('data-dwe-shortcut-open-zone', mode === 'window' || mode === 'sidebar');
      badge.element.toggleAttribute('data-dwe-shortcut-label-right', event.clientX < 150);
      const nextLabel = mode === 'window' ? '小窗打开'
        : mode === 'sidebar' ? (destination.paneId ? '' : '右侧栏打开')
        : mode === 'reorder' ? '调整顺序' : '';
      if (nextLabel !== labelText) label.textContent = labelText = nextLabel;
      const nextInsertion = mode === 'reorder' ? insertionAt(event.clientY) : undefined;
      if (insertion?.node !== nextInsertion?.node || insertion?.after !== nextInsertion?.after) {
        insertion?.node.removeAttribute('data-dwe-float-insert');
        insertion = nextInsertion;
        insertion?.node.setAttribute('data-dwe-float-insert', insertion.after ? 'after' : 'before');
      }
      const nextPane = destination?.node
        ? geometry.panes.find(pane => pane.node === destination.node) : undefined;
      if (highlightedPane !== nextPane) {
        if (highlightedPane?.node !== nextPane?.node) paneHint?.hide();
        highlightedPane = nextPane;
        if (nextPane) (paneHint ??= createDropFrame('shortcut')).show(nextPane.rect, true);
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
          if (destination.mode === 'sidebar') {
            try {
              const target = getDropPreview(entry, destination, true)?.bounds;
              dock.dropSidebarShortcut(entry, face, target, velocity,
                () => session === getSessionId() && drop(entry, destination), destination.paneId);
            } finally {
              released.dispose();
              finished();
            }
            return;
          }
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
    'data-dwe-preview-mode': previewMode, 'data-dwe-music': mime || undefined,
    onFocus: event => {
      if (event.target.matches(':focus-visible')) event.currentTarget.setAttribute('data-dwe-shortcut-keyboard-focus', '');
    },
    onBlur: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute('data-dwe-shortcut-keyboard-focus');
    },
  }, h('button', {
    type: 'button', className: 'dwe-float-dock-button', title: file.absolute + ' · ' + mode, 'aria-pressed': Boolean(displayed),
    'aria-label': (displayed ? '最小化' : '显示') + mode + '预览：' + label,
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
  }, h('span', { className: 'dwe-float-dock-file-icon' }, fileIcon(file.name)), h(ShortcutOutline, { mode: previewMode })),
  h('span', { className: 'dwe-float-dock-label' },
    mime && h(MusicShortcut, { file, root, mime, label }),
    h('span', { className: 'dwe-float-dock-label-content', 'aria-hidden': true },
      fileIcon(file.name), h('span', { className: 'dwe-float-dock-label-name' }, label)),
    h('span', { className: 'dwe-float-dock-label-actions' }, h('button', {
      type: 'button', className: 'dwe-float-dock-label-close', title: '关闭', 'aria-label': '关闭 ' + label,
      onClick: event => close(entry, event),
    }, icon('close', 14)))),
  media && h(Thumbnail, { key: file.absolute + ':' + file.size, path: file.absolute, root, active: true, shortcut: true }));
}

function plusIcon() {
  return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true },
    h('path', { d: 'M8 2V14M2 8H14', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', fill: 'none' }));
}

export function PreviewFloatDock({ dock, host, shortcuts, openEmpty, activate, drop, move, inlineShortcutWindow,
  getSessionId, getDropPreview, prepareShortcutLoad, motionEnabled,
}) {
  useSyncExternalStore(dock.subscribe, dock.getWindowSnapshot);
  const [menu, setMenu] = useState();
  const moreOpen = menu?.source === 'rail';
  const closeMenu = useCallback(restore => {
    if (restore === true) menu?.trigger?.focus({ preventScroll: true });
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
  const paths = entries.map(item => item.stack.tabs[0]?.file.absolute);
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
  const index = entries.indexOf(menu?.entry);
  const closeAll = { id: 'all', label: '关闭全部', icon: icon('close'), destructive: true, disabled: !entries.length };
  const windowMode = ({ floating, entry }) => floating && (entry.window?.minimizedFromInline
    ? inlineShortcutWindow : !entry.window?.restoreToSidebar);
  const menuWindowMode = index >= 0 && windowMode(rows[index]);
  return reactDom.createPortal(h(react.Fragment, null,
    ...rows.map((row, position) => h(DockShortcut, { key: row.entry.key, dock, ...row,
      label: distinctName(paths[position], paths, position) || row.entry.stack.tabs[0].file.name, windowMode: windowMode(row),
      activate: (entry, button, event) => {
        rail.current?.hold(event);
        activate(entry, button);
      },
      close: (entry, event) => closeShortcut(entry, 'one', event),
      drop, getSessionId, getDropPreview, prepareShortcutLoad,
      reorder: (entry, address, after) => dock.reorder(entries, entry, entries.find(target => target.address === address), after),
      openMenu: (entry, event) => setMenu({ entry, x: event.clientX, y: event.clientY }) })),
    openEmpty && h('button', {
      type: 'button', className: 'dwe-float-dock-more', title: '更多小窗操作', 'aria-label': '更多小窗操作',
      'aria-haspopup': 'menu', 'aria-expanded': moreOpen, onClick: toggleMore,
    }, icon('more', 16)),
    openEmpty && moreOpen && h(FileMenu, {
      menu, close: closeMenu, label: '小窗操作',
      invoke: id => {
        closeMenu(true);
        if (id === 'empty') openEmpty();
        else if (id === 'minimize') dock.minimizeAll();
        else if (id === 'all' && entries.length) closeShortcut(entries[0], 'all');
      },
      groups: [{ label: '小窗操作', items: [
        { id: 'empty', label: '添加空白小窗', icon: plusIcon() },
        { id: 'minimize', label: '收起全部小窗', icon: icon('float-minimize'), disabled: !dock.canMinimizeAll() },
        closeAll,
      ] }],
    }),
    index >= 0 && h(FileMenu, {
      menu, close: closeMenu, label: '文件预览操作',
      invoke: mode => {
        closeMenu();
        if (mode === 'switch') move(menu.entry, !menuWindowMode);
        else closeShortcut(menu.entry, mode);
      },
      groups: [{ label: '文件预览操作', items: [
        { id: 'switch', label: menuWindowMode ? '侧栏打开' : '小窗打开', icon: icon(menuWindowMode ? 'preview-open-sidebar' : 'preview-open-window') },
        { id: 'one', label: '关闭', icon: icon('close'), destructive: true },
      ] }, { label: '批量关闭', items: [
        { id: 'below', label: '关闭下方所有', icon: icon('close'), destructive: true, disabled: index === entries.length - 1 },
        closeAll,
      ] }],
    })), host);
}
