import { t as trExplorer } from '../locales/index.js';
import { maxDrawerWidth, railOffset, trackForPair, trackForSurvivor } from './sidebar-width.js';
import { movePreview } from '../ui/preview-surface.js';
import { previewMotionMs } from '../ui/panel-styles.js';

// The reference frame is exported at 13/8 pixels per logical pixel.
export const unit = 8 / 13;
const gap = 22 * unit;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function panelHeights(available, preferred = {}, open = false) {
  const space = Math.max(0, available - gap);
  const minUpper = Math.min(210, space * .64);
  const minLower = Math.min(118, space - minUpper);
  if (!open) return { upper: available, lower: 0, minLower };
  const wanted = preferred.lower || 469 * unit * Math.min(1, available / (1238 * unit));
  const lower = clamp(wanted, minLower, space - minUpper);
  return { upper: space - lower, lower, minLower };
}

export function resizePanels(available, { upper, lower, minLower }, name, dy) {
  if (!lower || name !== 'upper') return { upper, lower };
  const minUpper = Math.min(210, Math.max(0, available - gap) * .64);
  const delta = clamp(dy, minUpper - upper, lower - minLower);
  return { upper: upper + delta, lower: lower - delta };
}

export function boundedShare(value, width) {
  const limit = clamp(180 / Math.max(1, width - gap), .2, .44);
  return clamp(value, limit, 1 - limit);
}

function element(parent, name) {
  const node = document.createElement('div');
  node.className = name;
  parent?.appendChild(node);
  return node;
}

export function createPanelStack(getWidth, getGroup, sidebar, saveLayout) {
  const mounts = new Map();
  const subscribers = new Set();
  const resize = new ResizeObserver(measure);
  const gutter = 51 * unit;
  const columns = [makeColumn(0), makeColumn(1)];
  const divider = element(null, 'dwe-column-gap');
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-orientation', 'vertical');
  divider.setAttribute('aria-label', trExplorer('ui.resizePanes'));
  divider.tabIndex = 0;
  divider.addEventListener('pointerdown', event => start(event, null, 'split'));
  divider.addEventListener('keydown', event => {
    if (!pair || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    setShare(boundedShare(share + (event.key === 'ArrowRight' ? .05 : -.05), panel.clientWidth));
    commitShare();
  });
  let panel, group, available = 0, drag, request, fullscreenVisit, readyFrame;
  let ids = [], pair, share = .5, widthOwner, animations = [];
  const key = () => 'dsh-workspace-explorer.heights:' + group;

  function makeColumn(index) {
    const layer = element(null, 'dwe-panel-layer');
    layer.dataset.dweStack = String(index);
    const lower = element(layer, 'dwe-panel-lower');
    lower.hidden = true;
    const content = element(lower, 'dwe dwe-panel-content');
    const col = { index, layer, lower, content, preferred: {}, sizes: panelHeights(0), squeeze: 0 };
    function handle(parent, axis) {
      const node = element(parent, 'dwe-size-' + axis);
      node.addEventListener('pointerdown', event => start(event, col, axis));
    }
    const upperEdges = element(layer, 'dwe-panel-edges');
    handle(upperEdges, 'bottom');
    if (!index) {
      handle(upperEdges, 'left');
      handle(element(lower, 'dwe-panel-edges'), 'left');
    } else element(lower, 'dwe-panel-edges');
    return col;
  }

  function save() {
    if (!group) return;
    try {
      localStorage.setItem(key(), JSON.stringify({ ...columns[0].preferred, second: columns[1].preferred }));
    } catch { /* session only */ }
  }

  function measure() {
    if (!panel) return;
    available = Math.max(0, document.documentElement.clientHeight - panel.getBoundingClientRect().top - 48 * unit);
    panel.style.setProperty('--dwe-stack-height', available + 'px');
    for (const col of columns) layout(col);
  }

  function layout(col) {
    if (!panel) return;
    const wanted = col.audio ? { lower: col.audioHeight ?? 158 } : col.preferred;
    const previous = col.sizes;
    const sizes = col.sizes = panelHeights(available, wanted, col.open);
    if (col.open && !previous.lower && !drag && previous.upper > sizes.upper) {
      col.squeeze = performance.now() + previewMotionMs;
    } else if (!col.open || drag) col.squeeze = 0;
    panel.style.setProperty('--dwe-top-' + col.index, sizes.upper + 'px');
    if (col.open) col.lower.style.setProperty('--dwe-reader-height', sizes.lower + 'px');
  }

  function positionPanes() {
    const visible = [[], []];
    for (const [pane, owner] of mounts) {
      const { mount, open, leaving } = owner;
      const cell = (open || leaving) && panel && mount.closest('[data-dockkit-host="dock"]');
      const showing = cell && panel.contains(cell) && !mount.closest('[hidden]') &&
        (!panel.hasAttribute('data-sidebar-right-open') || !cell.closest('[inert]'));
      if (showing) {
        const index = cell.dataset.dockkitColumn === '1' ? 1 : 0;
        // A React layout effect can precede the split observer. Keep a
        // connected reader in place until its new layer is also connected.
        if (columns[index].layer.parentNode !== panel) return;
        visible[index].push({ pane, owner });
      } else {
        const idle = open && panel?.contains(mount) && mount.closest('[data-dockkit-host="dock"][hidden]')
          && columns.some(col => pane.parentNode === col.content);
        if (pane.hidden !== Boolean(idle)) pane.hidden = Boolean(idle);
        if (idle) {
          if (!pair && pane.parentNode === columns[1].content) movePreview(pane, columns[0].content);
          continue;
        }
        if (pane.parentNode === mount) continue;
        delete pane.dataset.dweOriginPane;
        movePreview(pane, mount);
      }
    }
    for (const col of columns) {
      const entries = visible[col.index];
      const selected = entries.find(entry => entry.owner.open) ?? entries[0];
      const open = Boolean(selected?.owner.open);
      const audio = open ? selected.owner.audio : undefined;
      if (col.lower.hidden !== !selected) col.lower.hidden = !selected;
      if (col.lower.inert !== !open) col.lower.inert = !open;
      if (col.open !== open || col.audio !== audio) {
        if (drag?.col === col) finish();
        col.open = open;
        col.audio = audio;
        col.audioHeight = undefined;
        col.layer.toggleAttribute('data-dwe-joined', open);
        layout(col);
      }
      for (const entry of entries) {
        const { pane, owner } = entry;
        if (pane.hidden !== (entry !== selected)) pane.hidden = entry !== selected;
        const origin = owner.mount.closest('[data-dockkit-pane]')?.dataset.dockkitPane ?? '';
        if (pane.dataset.dweOriginPane !== origin) pane.dataset.dweOriginPane = origin;
        movePreview(pane, col.content);
      }
    }
  }

  function setShare(value) {
    share = value;
    const left = 'calc(' + (share * 100) + '% - ' + (gap * share) + 'px)';
    if (panel.style.getPropertyValue('--dwe-first') !== left) panel.style.setProperty('--dwe-first', left);
    divider.setAttribute('aria-valuenow', String(Math.round(share * 100)));
  }

  function commitShare() {
    if (!pair) return;
    const session = panel.dataset.sidebarRightSession;
    sidebar.actionsFor?.(session)?.resizeSplit?.(session, pair, [share, 1 - share]);
  }

  function cancelEntrance() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function enter(side, oldWidth) {
    if (document.documentElement.hasAttribute('data-dwe-motion-off') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const width = panel.getBoundingClientRect().width;
    const timing = { duration: 230, easing: 'cubic-bezier(.22,.75,.24,1)' };
    for (const col of columns) {
      const first = col.index === 0;
      const dx = first ? width - oldWidth : width * (1 - share) + gap * share + gutter;
      const frames = side === 'left' ? (first ? [{ opacity: 0 }, { opacity: 1 }] : null)
        : [{ translate: dx + 'px 0' }, { translate: '0px 0' }];
      if (!frames) continue;
      for (const node of [col.layer, ...panel.querySelectorAll('[data-dockkit-host="dock"][data-dockkit-column="' + col.index + '"]:not([hidden])')]) {
        if (node.animate) animations.push(node.animate(frames, timing));
      }
    }
  }

  function syncColumns() {
    const state = sidebar.mountedSurface?.()?.layout;
    const root = state?.nodes?.[state.rootId];
    if (!root || panel.dataset.sidebarRightSession !== sidebar.mounted.getSnapshot()) return;
    const nextPair = root.kind === 'split' && root.children.length === 2 ? root.id : undefined;
    const nextIds = nextPair ? root.children.slice() : [root.id];
    // A store callback may precede the React commit that installs the new cells.
    if (nextPair && !panel.querySelector('[data-dockkit-host="dock"][data-dockkit-column="1"], [data-dockkit-empty]')) return;
    const width = getWidth();
    if (pair === nextPair && widthOwner === width && ids.length === nextIds.length && ids.every((id, i) => id === nextIds[i])) {
      if (pair && !drag && root.sizes?.[0] !== share && root.sizes?.[0] > 0) setShare(root.sizes[0]);
      return;
    }
    finish();
    cancelEntrance();
    const live = panel.hasAttribute('data-sidebar-right-open') && !panel.closest('[data-dwe-sidebar-handoff]');
    const splitting = !pair && nextPair && ids.length === 1 && nextIds.includes(ids[0]);
    const merging = pair && !nextPair && ids.includes(nextIds[0]);
    // Reassigning a cell from column 0 to 1 must not start a vertical
    // preview transition while the horizontal entrance is being prepared.
    panel.setAttribute('data-dwe-changing-pair', '');
    const oldWidth = panel.getBoundingClientRect().width;
    let track, side;
    if (splitting && oldWidth && live) {
      side = nextIds[0] === ids[0] ? 'right' : 'left';
      track = trackForPair(oldWidth + gutter);
      if (side === 'left') {
        [columns[0].preferred, columns[1].preferred] = [columns[1].preferred, columns[0].preferred];
      }
    } else if (merging && oldWidth && live) {
      const kept = ids.indexOf(nextIds[0]);
      track = trackForSurvivor(oldWidth + gutter, kept ? 1 - share : share);
      if (kept) {
        [columns[0].preferred, columns[1].preferred] = [columns[1].preferred, columns[0].preferred];
      }
    }
    ids = nextIds;
    pair = nextPair;
    widthOwner = width;
    panel.toggleAttribute('data-dwe-paired', Boolean(pair));
    if (pair) {
      movePreview(columns[1].layer, panel);
      movePreview(divider, panel);
      setShare(root.sizes?.[0] ?? .5);
    } else divider.remove();
    width?.setPair(group, Boolean(pair), track);
    if (track != null) {
      panel.dataset.dweCompactWidth = String(track);
      document.dispatchEvent(new Event('dwe-stack-settled'));
      save();
    }
    positionPanes();
    if (!pair) columns[1].layer.remove();
    for (const col of columns) layout(col);
    // Flush only on topology changes, never on ordinary tab selections.
    panel.getBoundingClientRect();
    panel.removeAttribute('data-dwe-changing-pair');
    if (side) enter(side, oldWidth);
  }

  function sync(next) {
    const sessionId = next?.matches('[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]:not([data-dwe-overlay])')
      ? next.dataset.sidebarRightSession : undefined;
    const changed = fullscreenVisit?.sessionId !== sessionId;
    if (changed) {
      const visible = new WeakMap();
      if (sessionId && panel === next) {
        for (const col of columns) for (const pane of col.content.children) {
          const owner = mounts.get(pane);
          if (owner?.open && !pane.hidden) visible.set(pane, { selection: owner.selection });
        }
      }
      fullscreenVisit = sessionId ? { sessionId, visible } : undefined;
    }
    if (next?.dataset.sidebarRightPanel !== 'push' && !next?.hasAttribute('data-dwe-overlay')) next = undefined;
    const scope = getGroup();
    if (panel !== next || group !== scope) {
      finish();
      cancelEntrance();
      resize.disconnect();
      cancelAnimationFrame(readyFrame);
      panel?.removeAttribute('data-dwe-drawer-ready');
      panel?.removeAttribute('data-dwe-paired');
      for (const prop of ['--dwe-stack-height', '--dwe-top-0', '--dwe-top-1', '--dwe-first']) panel?.style.removeProperty(prop);
      panel = next;
      group = scope;
      ids = [];
      pair = widthOwner = undefined;
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key())); } catch { /* default layout */ }
      for (const col of columns) {
        const lower = (col.index ? saved?.second : saved)?.lower;
        col.preferred = Number.isFinite(lower) && lower > 0 ? { lower } : {};
        col.audioHeight = undefined;
      }
      if (panel) {
        movePreview(columns[0].layer, panel);
        readyFrame = requestAnimationFrame(() => {
          readyFrame = requestAnimationFrame(() => {
            if (panel === next) panel.toggleAttribute('data-dwe-drawer-ready', true);
          });
        });
        resize.observe(document.documentElement);
        measure();
      }
    }
    if (panel) syncColumns();
    positionPanes();
    if (!panel) {
      for (const col of columns) col.layer.remove();
      divider.remove();
    }
    if (changed) for (const notify of subscribers) notify();
  }

  function apply() {
    request = 0;
    if (!drag) return;
    const { axis, col, startX, startY, x, y, width } = drag;
    if (axis === 'split') {
      setShare(boundedShare(drag.share + (x - startX) / Math.max(1, width - gap), width));
    } else if (axis === 'bottom') {
      const next = resizePanels(available, drag, 'upper', y - startY);
      if (col.audio) col.audioHeight = next.lower;
      else col.preferred.lower = next.lower;
      layout(col);
    } else {
      if (x === startX && drag.lastWidth == null) return;
      const next = clamp(Math.round(width + startX - x), Math.min(300, width, drag.maxWidth), drag.maxWidth);
      if (drag.lastWidth === next) return;
      panel.style.setProperty('width', (next - gutter) + 'px', 'important');
      if (drag.rail) {
        drag.rail.style.setProperty('--dwe-shortcut-right', railOffset(next, drag.room) + 'px');
        drag.rail.style.setProperty('--dwe-shortcut-available-width', Math.max(49 * unit, drag.viewport - next - 18) + 'px');
      }
      drag.lastWidth = next;
    }
  }

  function finish(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    if (request) cancelAnimationFrame(request);
    if (event?.type === 'pointerup') {
      drag.x = event.clientX;
      drag.y = event.clientY;
    }
    apply();
    const { controller, lastWidth, frame, axis } = drag;
    frame?.removeAttribute('data-dwe-drag-frame');
    drag = undefined;
    controller.abort();
    if (lastWidth != null) {
      getWidth()?.commit(group, lastWidth);
      panel.dataset.dweCompactWidth = String(lastWidth);
      panel.style.removeProperty('width');
    }
    document.documentElement.removeAttribute('data-dwe-stack-resizing');
    if (axis === 'split') {
      commitShare();
      saveLayout?.();
    }
    document.dispatchEvent(new Event('dwe-stack-settled'));
    save();
  }

  function start(event, col, axis) {
    if (event.button !== 0 || drag || !panel) return;
    event.preventDefault();
    event.stopPropagation();
    cancelEntrance();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    measure();
    const viewport = document.documentElement.clientWidth;
    const host = panel.closest('[data-rightbar-col]');
    const room = viewport - (host?.previousElementSibling?.getBoundingClientRect().left ?? 0);
    const frame = host?.parentElement;
    frame?.setAttribute('data-dwe-drag-frame', '');
    drag = { col, axis, controller, frame, id: event.pointerId, startX: event.clientX, startY: event.clientY,
      viewport, room, maxWidth: maxDrawerWidth(room), rail: document.querySelector('.dwe-sidebar-header-controls'),
      x: event.clientX, y: event.clientY, ...col?.sizes, share,
      width: panel.getBoundingClientRect().width + (axis === 'left' ? gutter : 0) };
    document.documentElement.setAttribute('data-dwe-stack-resizing', '');
    handle.addEventListener('pointermove', move => {
      if (move.pointerId !== drag.id) return;
      drag.x = move.clientX;
      drag.y = move.clientY;
      if (!request) request = requestAnimationFrame(apply);
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finish, options);
    window.addEventListener('blur', finish, options);
  }

  window.addEventListener('resize', measure);
  return {
    sync,
    park() {
      for (const [pane, { mount }] of mounts) {
        if (columns.some(col => pane.parentNode === col.content) && mount.isConnected) {
          pane.hidden = false;
          movePreview(pane, mount);
        }
      }
    },
    subscribe(notify) {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    fullscreen(sessionId) {
      return sessionId && fullscreenVisit?.sessionId === sessionId ? fullscreenVisit : null;
    },
    squeezeRemaining(node) {
      if (!panel || document.documentElement.hasAttribute('data-dwe-motion-off') ||
          matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
      const index = node?.closest('[data-dwe-stack]')?.dataset.dweStack ?? node?.closest('[data-dockkit-column]')?.dataset.dockkitColumn;
      return Math.max(0, (columns[index]?.squeeze ?? 0) - performance.now());
    },
    attach(pane, mount, open, selection, leaving = false, audio) {
      const previous = mounts.get(pane);
      mounts.set(pane, { mount, open, selection, leaving, audio });
      if (previous?.mount === mount && previous.open === open && previous.leaving === leaving && previous.audio === audio &&
          (open ? columns.some(col => pane.parentNode === col.content) && !pane.hidden && panel?.contains(mount) && !mount.closest('[hidden]')
            : !leaving && pane.parentNode === mount)) return;
      positionPanes();
    },
    detach(pane) {
      if (mounts.delete(pane)) {
        pane.hidden = false;
        positionPanes();
      }
    },
    dispose() {
      subscribers.clear();
      sync(undefined);
      mounts.clear();
      resize.disconnect();
      window.removeEventListener('resize', measure);
    },
  };
}
