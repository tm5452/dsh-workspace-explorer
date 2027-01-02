import { installFloatSnap } from './preview-float-snap.js';
import { animatePreviewBounds } from '../ui/preview-shortcut-release.js';
import { createPreviewShortcutMotion } from './preview-shortcut-motion.js';
import { installPreviewFloatBackdrop } from './preview-float-backdrop.js';
import { translatePreviewFloat, visibleFloatRect } from './preview-float-size.js';

const motionAttribute = 'data-dwe-float-motion';
const sidebarMotionAttribute = 'data-dwe-float-sidebar-moving';
const drawerAttribute = 'data-dwe-float-with-drawer';
const collapsingAttribute = 'data-dwe-float-collapsing';

export function createPreviewFloatDock({ focus, close, persist, pin, onMinimize, onRestore, motionEnabled, showFolder, parking, snap }) {
  const windows = new Map();
  const slots = new WeakMap();
  const fileOpenings = new Map();
  const listeners = new Set();
  let releaseShortcut;
  let backdrop;
  let windowRevision = 0;
  let order = Date.now();
  const playFullMotion = () => motionEnabled() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dockedPage = entry => entry.host?.querySelector('[data-dwe-docked-preview]');
  const shortcutMotion = createPreviewShortcutMotion((entry, destination) => destination === 'shortcut'
    ? slots.get(entry)?.querySelector('.dwe-float-dock-button') : dockedPage(entry), publishMotion, playFullMotion, showFolder, parking);

  // Motion updates the rail and the active reader, not every mounted folder.
  function publish() {
    windowRevision++;
    publishMotion();
  }

  function publishMotion() {
    for (const listener of listeners) listener();
  }

  function cancelFileOpen(entry) {
    const opening = fileOpenings.get(entry);
    if (!opening) return;
    fileOpenings.delete(entry);
    clearTimeout(opening.timeout);
    opening.animation?.cancel();
  }

  // A double-click can activate a cached tab synchronously or create a new
  // DockKit host later. Start once, as soon as that host is available.
  function fileOpenMounted(entry) {
    const opening = fileOpenings.get(entry);
    if (!opening || opening.animation || entry.target?.floating !== opening.floating) return;
    const window = opening.floating && windows.get(entry);
    const element = opening.floating ? window?.element : entry.host;
    if (!element?.isConnected || !element.animate) return;
    if (!playFullMotion() || shortcutMotion.readerState(entry)) return cancelFileOpen(entry);
    // Restoring an existing float may have scheduled a rail flight. Replace
    // that transform before first paint, leaving its final position intact.
    if (window) cancelMotion(window);
    clearTimeout(opening.timeout);
    opening.element = element;
    if (opening.origin && window) {
      fileOpenings.delete(entry);
      if (element.inert) return;
      element.setAttribute(motionAttribute, '');
      const base = element.getBoundingClientRect();
      animate(window, opening.origin, base, base);
      return;
    }
    const frames = opening.floating
      ? [{ opacity: 0, scale: '.92' }, { opacity: 1, scale: '1' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    const animation = opening.animation = element.animate(frames, {
      duration: opening.floating ? 200 : 160, easing: 'cubic-bezier(.18, .75, .28, 1)', fill: 'backwards',
    });
    animation.onfinish = animation.oncancel = () => {
      if (fileOpenings.get(entry) === opening) fileOpenings.delete(entry);
    };
  }

  function animateFileOpen(entry, floating, origin) {
    if (!entry) return;
    cancelFileOpen(entry);
    if (!playFullMotion()) return;
    const opening = { floating, origin };
    fileOpenings.set(entry, opening);
    // Failed or superseded native tab creations must not animate a later open.
    opening.timeout = setTimeout(() => {
      if (fileOpenings.get(entry) === opening) cancelFileOpen(entry);
    }, 1500);
    fileOpenMounted(entry);
  }

  function cancelShortcutRelease() {
    const previous = releaseShortcut;
    releaseShortcut = undefined;
    previous?.cancel?.();
  }

  function forgetDrawer(window) {
    window.drawerReturn = undefined;
    window.element.removeAttribute(drawerAttribute);
  }

  function apply({ entry, element }) {
    const { maximized, dockOrder } = entry.window ?? {};
    element.toggleAttribute('data-dwe-float-maximized', Boolean(maximized));
    element.toggleAttribute('data-dwe-float-minimized', dockOrder !== undefined);
    element.inert = dockOrder !== undefined;
    if (maximized || element.inert) backdrop?.hide(entry);
  }

  function cancelMotion(window) {
    stopSidebarSlide(window);
    cancelAnimationFrame(window.frame);
    window.animation?.cancel();
    window.animation = undefined;
    window.element.removeAttribute(motionAttribute);
    window.slot?.removeAttribute(collapsingAttribute);
  }

  function stopSidebarSlide(window) {
    clearTimeout(window.sidebarSlideTimer);
    window.sidebarSlideTimer = undefined;
    window.element.removeAttribute(sidebarMotionAttribute);
  }

  function allowSidebarSlide(window) {
    const { element } = window;
    if (element.hasAttribute(motionAttribute) || !playFullMotion()) return false;
    element.setAttribute(sidebarMotionAttribute, '');
    element.getBoundingClientRect();
    return true;
  }

  function animate(window, source, destination, base) {
    if (!source?.width || !source.height || !destination?.width || !destination.height) {
      cancelMotion(window);
      return;
    }
    const { element } = window;
    base ??= element.getBoundingClientRect();
    if (!base.width || !base.height) return cancelMotion(window);
    const animation = animatePreviewBounds(element, source, destination, base);
    window.animation = animation;
    animation.onfinish = () => {
      if (window.animation !== animation) return;
      // Keep the last frame at the target until the hide/restore state takes over.
      window.frame = requestAnimationFrame(() => cancelMotion(window));
    };
  }

  function setState(window, state) {
    forgetDrawer(window);
    const previous = window.entry.window;
    window.entry.window = state;
    apply(window);
    if (previous?.maximized && visibleSnap(window.entry) &&
        sidebarState?.sessionId === window.entry.sessionId && !sidebarState.expanded) {
      window.snap?.center();
    } else claimSnap(window.entry);
    // dockOrder is transient. Skip storage and index work on ordinary toggles.
    if (!previous || previous.shortcutOrder !== state.shortcutOrder || previous.maximized !== state.maximized ||
        previous.minimizedFromInline !== state.minimizedFromInline) persist(window.entry);
    backdrop?.schedule();
  }

  function canMinimize(window) {
    return window && (window.slot || window.entry.unpinned) && window.entry.window?.dockOrder === undefined;
  }

  function minimize(window, withDrawer = false) {
    const { element, entry } = window;
    cancelFileOpen(entry);
    const source = !withDrawer && playFullMotion() ? element.getBoundingClientRect() : undefined;
    const destination = source && window.slot?.getBoundingClientRect();
    const interrupted = element.hasAttribute(motionAttribute) || element.hasAttribute(sidebarMotionAttribute);
    if (entry.unpinned) pin(entry);
    onMinimize?.(entry);
    cancelMotion(window);
    if (source) {
      element.setAttribute(motionAttribute, '');
      window.slot?.setAttribute(collapsingAttribute, '');
    }
    setState(window, { ...entry.window, dockOrder: ++order,
      minimizedFromInline: entry.window?.restoreToInline || entry.window?.minimizedFromInline });
    if (withDrawer) {
      // The rail is already clickable. The live window follows the drawer CSS
      // until it is offscreen, without a separate flight to the shortcut.
      window.drawerReturn = { order: entry.window.dockOrder, side: entry.window.snapSide,
        active: entry.stack?.active, session: entry.sessionId };
      element.setAttribute(drawerAttribute, '');
    }
    if (destination?.width && destination.height) animate(window, source, destination, interrupted ? undefined : source);
    else if (source) window.frame = requestAnimationFrame(() => animate(window, source, window.slot?.getBoundingClientRect()));
  }

  // Left and right can coexist. A spanning preview occupies both columns.
  // Hidden shortcuts keep their readers and can reclaim the slot on restore.
  function visibleSnap(entry) {
    const state = entry.window;
    return state?.snapSide && !state.maximized && state.dockOrder === undefined && !entry.explicitClose;
  }

  const overlaps = (a, b) => a === 'all' || b === 'all' || a === b;
  let sidebarState, snapOrder = 0;
  function claimSnap(entry) {
    if (!visibleSnap(entry)) return;
    if (sidebarState?.sessionId === entry.sessionId && sidebarState.fullscreen) {
      windows.get(entry)?.snap?.center();
      return;
    }
    const current = windows.get(entry);
    if (current) current.snapOrder = ++snapOrder;
    let changed = false;
    for (const other of [...windows.values()]) {
      if (other.entry === entry || other.entry.sessionId !== entry.sessionId || !visibleSnap(other.entry)) continue;
      const side = entry.window.snapSide;
      const occupied = other.entry.window.snapSide;
      if (!overlaps(side, occupied)) continue;
      // A second file can open before React mounts the first shortcut button.
      minimize(other);
      changed = true;
    }
    if (changed) publish();
  }

  function syncSidebar(sessionId, expanded, fullscreen, paired = false) {
    const previous = sidebarState;
    const same = previous?.sessionId === sessionId;
    if (same && previous.expanded === expanded && previous.fullscreen === fullscreen && previous.paired === paired) return;
    sidebarState = { sessionId, expanded, fullscreen, paired };
    const closing = same && previous.expanded && !expanded;
    const merging = same && previous.paired && !paired;
    const local = [...windows.values()].filter(({ entry }) => entry.sessionId === sessionId);
    const attached = local.filter(({ entry }) => visibleSnap(entry));
    if (closing) {
      for (const window of attached) minimize(window, true);
      if (attached.length) publish();
      return;
    }
    if (!expanded) return;
    // A manual restore, even if immediately minimized again, consumes the
    // return. Never evict a new reader to resume a previous one.
    const returning = local.filter(window => window.drawerReturn)
      .sort((a, b) => b.snapOrder - a.snapOrder);
    let changed = false;
    for (const window of returning) {
      const { entry, drawerReturn: saved } = window;
      forgetDrawer(window);
      if (fullscreen || saved.session !== sessionId || saved.order !== entry.window?.dockOrder ||
          saved.side !== entry.window.snapSide || saved.active !== entry.stack?.active ||
          entry.window.maximized || entry.explicitClose || entry.needsOpen || entry.stack?.suspended ||
          attached.some(other => !paired || overlaps(saved.side, other.entry.window.snapSide))) continue;
      // Retain the actual snap (including a manually chosen half), without
      // taking focus or invoking normal shortcut placement.
      setState(window, { ...entry.window, dockOrder: undefined });
      attached.push(window);
      changed = true;
    }
    if (fullscreen) {
      for (const window of attached) window.snap?.center();
      return;
    }
    if (merging && attached.length > 1) {
      attached.sort((a, b) => b.snapOrder - a.snapOrder).shift();
      for (const window of attached) minimize(window);
      changed = true;
    }
    if (changed) publish();
  }

  function connectInput({ entry, element }) {
    const lifetime = new AbortController();
    const options = { capture: true, signal: lifetime.signal };
    let frameInput;
    let frameDocument;
    let officeFrame;

    function canInteract(event) {
      return !element.inert && (event.currentTarget === element || element.contains(officeFrame));
    }

    function interact(event) {
      if (canInteract(event)) backdrop?.resume();
    }

    function press(event) {
      if (!event.isPrimary || !canInteract(event)) return;
      if (event.target.closest?.('[data-dockkit-float-grip], [data-dockkit-float-resize], [data-dwe-float-resize]')) {
        const window = windows.get(entry);
        if (window) {
          stopSidebarSlide(window);
          window.sidebarShift = undefined;
        }
      }
      focus(entry);
      backdrop?.resume();
    }

    function bindInput(target, options) {
      target.addEventListener('pointerdown', press, options);
      target.addEventListener('keydown', interact, options);
      target.addEventListener('wheel', interact, { ...options, passive: true });
    }

    function bindOfficeFrame(frame) {
      const nextDocument = frame?.contentDocument;
      if (frameDocument === nextDocument) return;
      officeFrame = frame;
      frameInput?.abort();
      frameDocument = nextDocument;
      if (!nextDocument) return;
      frameInput = new AbortController();
      bindInput(nextDocument, { capture: true, signal: frameInput.signal });
    }

    bindInput(element, options);
    bindOfficeFrame(element.querySelector('.dwe-office-frame'));
    element.addEventListener('load', event => {
      if (event.target instanceof HTMLIFrameElement && event.target.matches('.dwe-office-frame')) {
        bindOfficeFrame(event.target);
      }
    }, options);
    // Sandboxed HTML documents report focus through their iframe in the parent.
    window.addEventListener('blur', () => queueMicrotask(() => {
      if (lifetime.signal.aborted || element.inert) return;
      const frame = document.activeElement;
      if (!frame?.matches('.dwe-html-preview') || !element.contains(frame)) return;
      focus(entry);
      backdrop?.resume();
    }), options);

    return () => {
      lifetime.abort();
      frameInput?.abort();
    };
  }

  return {
    syncSidebar,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getWindowSnapshot: () => windowRevision,
    installBackdrop(readSurface) {
      backdrop = installPreviewFloatBackdrop(windows, readSurface);
      return () => {
        backdrop.dispose();
        backdrop = undefined;
      };
    },
    refreshBackdrop() { backdrop?.schedule(); },
    fitBackdrop(entry) { backdrop?.fit(entry); },
    showBackdrop(entry) { backdrop?.showFor(entry); },
    updateBackdropSidebar(rightGap, fullscreenPanel, conversation) { backdrop?.updateSidebar(rightGap, fullscreenPanel, conversation); },
    rebaseForSidebar(sessionId, layout, viewport, from, to, move) {
      let moved = false;
      for (const window of windows.values()) {
        const { entry, element } = window;
        if (entry.target?.sessionId !== sessionId || !entry.target.floating || entry.window?.maximized
            || entry.window?.dockOrder !== undefined || !element.isConnected) continue;
        const pane = layout.nodes[entry.target.paneId];
        if (pane?.host !== 'float' || !pane.rect) continue;
        if (element.hasAttribute('data-dwe-snapped') || element.hasAttribute('data-dwe-snap-moving')) continue;
        const previous = window.sidebarShift;
        const paneX = previous?.paneId === pane.id && previous.x === pane.rect.x && previous.width === pane.rect.width
          ? previous.unclampedX : pane.rect.x;
        const rect = translatePreviewFloat({ ...visibleFloatRect(pane.rect, viewport), x: paneX }, viewport, from, to);
        const changed = rect.x !== pane.rect.x || rect.y !== pane.rect.y;
        const wasSliding = window.sidebarSlideTimer !== undefined;
        const slide = changed && allowSidebarSlide(window);
        if (!move(entry, pane, rect)) {
          if (slide && !wasSliding) stopSidebarSlide(window);
          continue;
        }
        if (slide) {
          clearTimeout(window.sidebarSlideTimer);
          window.sidebarSlideTimer = setTimeout(() => stopSidebarSlide(window), 500);
        }
        window.sidebarShift = { paneId: pane.id, x: rect.x, width: rect.width, unclampedX: paneX + to.x - from.x };
        moved ||= changed;
      }
      if (moved) backdrop?.schedule();
      return moved;
    },
    shortcutOrigin(entry, button) {
      if (!playFullMotion()) return;
      const source = slots.get(entry) ?? button;
      if (source?.isConnected) return source.getBoundingClientRect();
    },
    animateFileOpen,
    fileOpenMounted,
    fileOpenUnmounted(entry, element) {
      if (fileOpenings.get(entry)?.element === element) cancelFileOpen(entry);
    },
    startShortcutRelease(start) {
      cancelShortcutRelease();
      const current = {};
      releaseShortcut = current;
      current.cancel = start(() => {
        if (releaseShortcut === current) releaseShortcut = undefined;
      });
    },
    cancelShortcutRelease,
    flyShortcut: shortcutMotion.start,
    expandSidebarShortcut: shortcutMotion.expandSidebar,
    dropSidebarShortcut: shortcutMotion.dropSidebar,
    sidebarReaderMounted: shortcutMotion.sidebarMounted,
    retractShortcutToInline(entry, label, finish) {
      const button = slots.get(entry)?.querySelector('.dwe-float-dock-button');
      if (!shortcutMotion.returnToInline(entry, button, label, finish)) finish();
    },
    toggleSidebarReader: shortcutMotion.toggleReader,
    sidebarReaderState: shortcutMotion.readerState,
    retractPreviewToShortcut(entry, park) {
      cancelFileOpen(entry);
      if (shortcutMotion.state(entry) === 'retracting' || shortcutMotion.retractOpening(entry, park)) return;
      const page = dockedPage(entry);
      shortcutMotion.cancel(entry);
      shortcutMotion.retractSidebar(entry, page, park);
    },
    shortcutFlightState: shortcutMotion.state,
    cancelShortcutFlight(entry) {
      if (fileOpenings.get(entry)?.origin) cancelFileOpen(entry);
      shortcutMotion.cancel(entry);
    },
    clearShortcutFlights() {
      for (const entry of fileOpenings.keys()) cancelFileOpen(entry);
      cancelShortcutRelease();
      shortcutMotion.clear();
    },
    stopMotion() {
      for (const entry of fileOpenings.keys()) cancelFileOpen(entry);
      // Drag releases have their own lifetime, independent of the preference for click animations.
      shortcutMotion.clear(true);
      for (const window of windows.values()) cancelMotion(window);
    },
    canMinimizeAll() { return [...windows.values()].some(canMinimize); },
    minimizeAll() {
      const opened = [...windows.values()].filter(canMinimize);
      for (const window of opened) minimize(window);
      if (opened.length) publish();
      return opened.length;
    },
    installQuickMinimize(getMode) {
      const lifetime = new AbortController();
      const options = { capture: true, signal: lifetime.signal };
      const outside = event => event.isTrusted && event.button === 0 && event.target instanceof Element
        && !event.target.closest('[data-dwe-file-preview-float], [data-dwe-float-scroll]');
      document.addEventListener('mousedown', event => {
        if (event.detail > 1 && getMode() === 'anywhere' && outside(event)
            && [...windows.values()].some(canMinimize)) event.preventDefault();
      }, options);
      document.addEventListener('click', event => {
        if (event.detail < 2 || !outside(event)) return;
        const mode = getMode();
        const trigger = mode === 'anywhere' && event.detail === 3
          || mode === 'composer' && event.detail === 2 && event.target.closest('[data-composer-card]')
          || mode === 'blank' && event.detail === 2 && event.target.closest('[data-composer-card]') &&
            !event.target.closest('button, a, input, textarea, select, [contenteditable], [role="textbox"], [role="button"]') &&
            !Array.from(event.target.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) &&
            !window.getSelection()?.toString().trim();
        if (!trigger) return;
        const opened = [...windows.values()].filter(canMinimize);
        if (!opened.length) return;
        event.preventDefault();
        event.stopPropagation();
        for (const window of opened) minimize(window);
        publish();
      }, options);
      return () => lifetime.abort();
    },
    placeInitial(entry, bounds, target = 'all') {
      // A native review can already be mounted. A new file can still be
      // waiting for React, so also carry the target through its first mount.
      const side = bounds ? target : undefined;
      entry.snapReturnSize = undefined;
      if (entry.window?.snapSide !== side) {
        entry.window = { ...entry.window, snapSide: side };
        persist(entry);
      }
      windows.get(entry)?.snap?.place(bounds, side);
      if (bounds && windows.has(entry)) claimSnap(entry);
    },
    connect(entry, element) {
      const window = { entry, element, slot: slots.get(entry) };
      windows.set(entry, window);
      const shortcutOrder = entry.window?.shortcutOrder ?? entry.window?.dockOrder ?? ++order;
      order = Math.max(order, shortcutOrder);
      element.setAttribute('data-dwe-file-preview-float', '');
      const disconnectInput = connectInput(window);
      window.snap = snap && installFloatSnap(entry, element, {
        ...snap, onSnap: claimSnap, persist, motion: playFullMotion, refresh: () => backdrop?.schedule(),
      });
      setState(window, { ...entry.window, shortcutOrder });
      if (!element.inert && !entry.window?.maximized) backdrop?.resume();
      publish();
      return () => {
        disconnectInput();
        window.snap?.dispose();
        if (windows.get(entry) !== window) return;
        cancelMotion(window);
        forgetDrawer(window);
        delete entry.floatControls;
        windows.delete(entry);
        backdrop?.schedule();
        for (const name of ['data-dwe-file-preview-float', 'data-dwe-float-minimized', 'data-dwe-float-maximized']) {
          element.removeAttribute(name);
        }
        element.inert = false;
        publish();
      };
    },
    setShortcutSlot(entry, slot) {
      if (slot) {
        slots.set(entry, slot);
        shortcutMotion.targetMounted(entry);
        const shortcutOrder = entry.window?.shortcutOrder ?? ++order;
        order = Math.max(order, shortcutOrder);
        if (entry.window?.shortcutOrder === undefined) {
          entry.window = { ...entry.window, shortcutOrder };
          persist(entry);
        }
      } else slots.delete(entry);
      const window = windows.get(entry);
      if (!window) return;
      window.slot = slot;
      slot?.toggleAttribute(collapsingAttribute, entry.window?.dockOrder !== undefined
        && window.element.hasAttribute(motionAttribute));
    },
    raise: focus,
    refresh(entry) {
      const window = windows.get(entry);
      if (window) {
        cancelMotion(window);
        forgetDrawer(window);
        apply(window);
        claimSnap(entry);
        backdrop?.schedule();
        publish();
      }
    },
    minimize(entry) {
      const window = windows.get(entry);
      if (!canMinimize(window)) return;
      minimize(window);
      publish();
    },
    maximize(entry, maximized = !entry.window?.maximized) {
      const window = windows.get(entry);
      const state = { ...entry.window, maximized,
        restoreToInline: maximized && entry.window?.restoreToInline };
      if (window) {
        stopSidebarSlide(window);
        setState(window, state);
      }
      else {
        // A freshly rebound preview applies this state when its floating pane mounts.
        entry.window = state;
        persist(entry);
      }
      publish();
    },
    restore(entry, state, { animate: playMotion = true, positionProvided = false } = {}) {
      const window = windows.get(entry);
      if (!window) return;
      backdrop?.resume();
      if (entry.window?.dockOrder === undefined) {
        focus(entry);
        return;
      }
      const animateRestore = playMotion && playFullMotion();
      // A minimized float keeps its layout. Sample both endpoints before
      // changing visibility/focus to avoid a second synchronous layout.
      const cached = animateRestore && !window.element.hasAttribute(motionAttribute)
        && (state?.maximized ?? entry.window.maximized) === entry.window.maximized
        ? window.element.getBoundingClientRect() : undefined;
      const source = animateRestore && (window.element.hasAttribute(motionAttribute) ? window.element.getBoundingClientRect()
        : window.slot?.getBoundingClientRect());
      cancelMotion(window);
      window.sidebarShift = undefined;
      const moved = onRestore?.(entry, positionProvided, state?.maximized ?? entry.window.maximized);
      if (animateRestore) window.element.setAttribute(motionAttribute, '');
      setState(window, { ...entry.window, ...state, dockOrder: undefined });
      focus(entry);
      if (animateRestore) {
        const start = () => {
          const base = !moved && cached?.width ? cached : window.element.getBoundingClientRect();
          animate(window, source, base, base);
        };
        if (moved) window.frame = requestAnimationFrame(start);
        else start();
      }
      publish();
    },
    close(list, entry, mode) {
      const index = list.indexOf(entry);
      if (index < 0) return;
      const targets = mode === 'all' ? list : mode === 'below' ? list.slice(index + 1) : [entry];
      for (const target of targets) close(target);
    },
    reorder(entries, entry, target, after) {
      const list = [...entries];
      if (entry === target || !list.includes(entry) || !list.includes(target)) return;
      list.splice(list.indexOf(entry), 1);
      list.splice(list.indexOf(target) + Number(after), 0, entry);
      for (const item of list) {
        item.window = { ...item.window, shortcutOrder: ++order };
        persist(item);
      }
      publish();
    },
  };
}
