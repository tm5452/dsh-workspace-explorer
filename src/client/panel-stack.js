import { sidebarTrackWidth, maxDrawerWidth, railOffset } from './sidebar-width.js';
import { movePreview } from '../ui/preview-surface.js';
import { previewMotionMs } from '../ui/panel-styles.js';

// The reference frame is exported at 13/8 pixels per logical pixel.
export const unit = 8 / 13;
const gap = 22 * unit;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function panelHeights(available, preferred = {}, open = false) {
  const scale = Math.min(1, available / (1238 * unit));
  const space = Math.max(0, available - gap);
  const minUpper = Math.min(210, space * .64);
  const minLower = Math.min(118, space - minUpper);
  const wanted = preferred.lower || 469 * unit * scale;
  const reserve = open ? clamp(wanted, minLower, space - minUpper) : 0;
  const upper = clamp(preferred.upper || 747 * unit * scale, minUpper, open ? space - reserve : available);
  const lower = open ? clamp(wanted, minLower, space - upper) : 0;
  return { upper, lower, minLower };
}

// Apply deltas against the pointer-down snapshot, so reversing at a
// constraint cannot accumulate rounding error or drift the bottom edge.
export function resizePanels(available, { upper, lower, minLower }, name, dy) {
  if (!lower) return { upper: panelHeights(available, { upper: Math.max(1, upper + dy) }).upper };
  if (name === 'lower') return { upper, lower: clamp(lower + dy, minLower, available - gap - upper) };
  const minUpper = panelHeights(available, { upper: 1 }, true).upper;
  const delta = clamp(dy, minUpper - upper, lower - minLower);
  return { upper: upper + delta, lower: lower - delta };
}

function element(parent, name) {
  const node = document.createElement('div');
  node.className = name;
  parent?.appendChild(node);
  return node;
}

// DockKit's handle is a plain div. Reuse its CSS module (including the
// :after glyph, theme tokens and hover state) without registering a fake
// floating pane or calling a resize action with a non-existent float id.
function liveResizeClass(doc) {
  const live = doc.querySelector('[data-dockkit-float-resize]');
  return live && [...live.classList].find(name => /_floatResize(?:_|$)/.test(name));
}

export function nativeResizeClass(doc) {
  const current = liveResizeClass(doc);
  if (current) return current;
  function scan(rules) {
    for (const rule of rules ?? []) {
      const match = rule.selectorText?.match(/\.([\w-]*_floatResize(?:_[\w-]+)?)(?=$|[: ,])/);
      if (match) return match[1];
      if (!rule.selectorText && rule.cssRules) {
        const nested = scan(rule.cssRules);
        if (nested) return nested;
      }
    }
  }
  for (const sheet of [...doc.styleSheets, ...(doc.adoptedStyleSheets ?? [])]) {
    try {
      const found = scan(sheet.cssRules);
      if (found) return found;
    } catch { /* Cross-origin stylesheet. */ }
  }
}

export function createPanelStack(getWidth, getGroup) {
  const mounts = new Map();
  let nativeGrip = nativeResizeClass(document);
  let scannedPanel, squeezeUntil = 0;
  const grips = [];
  const subscribers = new Set();
  let fullscreenVisit, readyFrame;
  const layer = element(null, 'dwe-panel-layer');
  const lower = element(layer, 'dwe-panel-lower');
  lower.hidden = true;
  const content = element(lower, 'dwe dwe-panel-content');
  const resize = new ResizeObserver(measure);
  let panel, group, preferred = {}, drag, request, available = 0;
  let sizes = panelHeights(0), previewShown = false, audioKey, audioHeight;
  const key = () => 'dsh-workspace-explorer.heights:' + group;

  function measure() {
    if (!panel) return;
    const top = panel.getBoundingClientRect().top;
    available = Math.max(0, document.documentElement.clientHeight - top - 48 * unit);
    layout();
  }

  function layout() {
    if (!panel) return;
    const wanted = audioKey ? { ...preferred, lower: audioHeight ?? 1 } : preferred;
    const previous = sizes;
    sizes = panelHeights(available, wanted, previewShown);
    if (previewShown && !previous.lower && !drag && previous.upper > sizes.upper) {
      squeezeUntil = performance.now() + previewMotionMs;
    } else if (!previewShown || drag) squeezeUntil = 0;
    panel.style.setProperty('--dwe-upper-height', sizes.upper + 'px');
    // Preserve the last open height as the basis for a reversible half-height exit.
    if (previewShown) lower.style.setProperty('--dwe-reader-height', sizes.lower + 'px');
  }

  function positionPanes() {
    const live = [], exiting = [];
    for (const [pane, { mount, open, leaving }] of mounts) {
      const cell = (open || leaving) && panel && mount.closest('[data-dockkit-host="dock"]');
      if (cell && panel.contains(cell) && !mount.closest('[hidden]') &&
          (!panel.hasAttribute('data-sidebar-right-open') || !cell.closest('[inert]'))) {
        (open ? live : exiting).push({ pane, cell });
      }
    }
    // A split pair shares one lower frame. Only collapse the last reader.
    const visible = live.length ? live : exiting;
    const wasShown = previewShown;
    previewShown = live.length > 0;
    if (lower.inert !== !previewShown) lower.inert = !previewShown;
    for (const [pane, { mount, open }] of mounts) {
      const showing = visible.some(entry => entry.pane === pane);
      // A visited native tab stays connected while hidden. Its PDF canvas
      // or Office frame can sleep here without a detach/resize/restore cycle.
      const idle = !showing && open && pane.parentNode === content && panel?.contains(mount)
        && mount.closest('[data-dockkit-host="dock"][hidden]');
      if (pane.hidden !== Boolean(idle)) pane.hidden = Boolean(idle);
      if (showing || idle || pane.parentNode === mount) continue;
      pane.style.removeProperty('order');
      delete pane.dataset.dweOriginPane;
      movePreview(pane, mount);
    }
    visible.sort((a, b) => Number(a.cell.dataset.dockkitColumn) - Number(b.cell.dataset.dockkitColumn));
    if (lower.hidden !== !visible.length) lower.hidden = !visible.length;
    // A split that also contains a document keeps the document's height.
    const nextAudio = live.length && live.every(({ pane }) => mounts.get(pane).audio)
      ? live.map(({ pane }) => mounts.get(pane).audio).join('\n') : undefined;
    if (wasShown !== previewShown || audioKey !== nextAudio) {
      if (drag) finish();
      audioKey = nextAudio;
      audioHeight = undefined;
      layer.toggleAttribute('data-dwe-joined', previewShown);
      layout();
    }
    for (const [index, { pane }] of visible.entries()) {
      const origin = mounts.get(pane).mount.closest('[data-dockkit-pane]')?.dataset.dockkitPane ?? '';
      if (pane.dataset.dweOriginPane !== origin) pane.dataset.dweOriginPane = origin;
      movePreview(pane, content);
      pane.style.order = String(index);
    }
  }

  function sync(next) {
    if (!nativeGrip && next) {
      nativeGrip = liveResizeClass(document) || (next !== scannedPanel && nativeResizeClass(document));
      scannedPanel = next;
      if (nativeGrip) for (const grip of grips) grip.classList.add(nativeGrip);
    }
    const sessionId = next?.matches('[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]:not([data-dwe-overlay])')
      ? next.dataset.sidebarRightSession : undefined;
    // Only dismiss the exact selections visible on entry. A new selection
    // (including a second click on the same row) gets its usual behavior.
    const changed = fullscreenVisit?.sessionId !== sessionId;
    if (changed) {
      const visible = new WeakMap();
      if (sessionId && panel === next) {
        for (const pane of content.children) {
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
      resize.disconnect();
      cancelAnimationFrame(readyFrame);
      if (panel !== next) panel?.removeAttribute('data-dwe-drawer-ready');
      panel?.style.removeProperty('--dwe-upper-height');
      panel = next;
      group = scope;
      preferred = {};
      try {
        const saved = JSON.parse(localStorage.getItem(key()));
        for (const name of ['upper', 'lower']) if (Number.isFinite(saved?.[name]) && saved[name] > 0) preferred[name] = saved[name];
      } catch { /* use the design sizes */ }
      if (panel) {
        movePreview(layer, panel);
        // DSH clears its opening flag on transitionend. A native cell
        // replaced before then must not start a second drawer entrance.
        readyFrame = requestAnimationFrame(() => {
          readyFrame = requestAnimationFrame(() => {
            if (panel === next) panel.toggleAttribute('data-dwe-drawer-ready', true);
          });
        });
        // The conversation track changes width during a toggle, not available height.
        resize.observe(document.documentElement);
        measure();
      }
    }
    positionPanes();
    if (!panel) layer.remove();
    if (changed) for (const notify of subscribers) notify();
  }

  function apply() {
    request = 0;
    if (!drag) return;
    const { axis, name, startX, startY, x, y, width } = drag;
    if (axis !== 'left' && (y !== startY || drag.changedHeight)) {
      const next = resizePanels(available, drag, name, y - startY);
      drag.changedHeight = true;
      preferred.upper = next.upper;
      if (next.lower != null) {
        if (audioKey) audioHeight = next.lower;
        else preferred.lower = next.lower;
      }
      layout();
    }
    if (axis !== 'bottom') {
      // Resizing the native grid on every pointer sample also reflows
      // the entire conversation. Keep the dock and rail local until release.
      const next = clamp(Math.round(width + startX - x), Math.min(300, drag.maxWidth), drag.maxWidth);
      if (drag.lastWidth === next) return;
      panel.style.setProperty('width', (next - 51 * unit) + 'px', 'important');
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
    const { controller, lastWidth, frame } = drag;
    frame?.removeAttribute('data-dwe-drag-frame');
    drag = undefined;
    controller.abort();
    if (lastWidth != null) {
      getWidth()?.commit(group, lastWidth);
      panel.dataset.dweCompactWidth = String(lastWidth);
      panel.style.removeProperty('width');
    }
    document.documentElement.removeAttribute('data-dwe-stack-resizing');
    document.dispatchEvent(new Event('dwe-stack-settled'));
    try { if (group) localStorage.setItem(key(), JSON.stringify(preferred)); } catch { /* session only */ }
  }

  function start(event, name, axis) {
    if (event.button !== 0 || drag || !panel) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const controller = new AbortController();
    const options = { signal: controller.signal };
    measure();
    const viewport = document.documentElement.clientWidth;
    const col = panel.closest('[data-rightbar-col]');
    const room = viewport - (col?.previousElementSibling?.getBoundingClientRect().left ?? 0);
    const maxWidth = maxDrawerWidth(room);
    const frame = col?.parentElement;
    frame?.setAttribute('data-dwe-drag-frame', '');
    drag = { name, axis, controller, frame, id: event.pointerId, startX: event.clientX, startY: event.clientY,
      viewport, room, maxWidth, rail: document.querySelector('.dwe-sidebar-header-controls'),
      x: event.clientX, y: event.clientY, ...sizes,
      width: sidebarTrackWidth(panel) || panel.getBoundingClientRect().width + 51 * unit };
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

  for (const [name, container] of [['upper', layer], ['lower', lower]]) {
    const edges = element(container, 'dwe-panel-edges');
    for (const axis of ['left', 'bottom', 'corner']) {
      const handle = element(edges, 'dwe-size-' + axis);
      if (axis === 'corner') {
        grips.push(handle);
        if (nativeGrip) handle.classList.add(nativeGrip);
      }
      handle.addEventListener('pointerdown', event => start(event, name, axis));
    }
  }
  window.addEventListener('resize', measure);
  return {
    sync,
    park() {
      // The lower reader lives outside the native dock body. Move it back
      // before DSH releases that session's DOM, while both ends are live.
      for (const [pane, { mount }] of mounts) {
        if (pane.parentNode === content && mount.isConnected) {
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
    squeezeRemaining() {
      if (!panel || !squeezeUntil || document.documentElement.hasAttribute('data-dwe-motion-off') ||
          matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
      return Math.max(0, squeezeUntil - performance.now());
    },
    attach(pane, mount, open, selection, leaving = false, audio) {
      const previous = mounts.get(pane);
      mounts.set(pane, { mount, open, selection, leaving, audio });
      if (previous?.mount === mount && previous.open === open && previous.leaving === leaving && previous.audio === audio &&
          (open ? pane.parentNode === content && !pane.hidden && panel?.contains(mount) && !mount.closest('[hidden]')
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
