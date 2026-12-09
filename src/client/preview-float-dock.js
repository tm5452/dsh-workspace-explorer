import { createPreviewShortcutMotion } from './preview-shortcut-motion.js';
import { installPreviewFloatBackdrop } from './preview-float-backdrop.js';
import { translatePreviewFloat } from './preview-float-size.js';

const motionAttribute = 'data-dwe-float-motion';
const sidebarMotionAttribute = 'data-dwe-float-sidebar-moving';
const collapsingAttribute = 'data-dwe-float-collapsing';

export function createPreviewFloatDock({ focus, close, persist, pin, onMinimize, onRestore, motionEnabled }) {
  const windows = new Map();
  const slots = new WeakMap();
  const listeners = new Set();
  let releaseShortcut;
  let scheduleBackdrop;
  let resumeBackdrop;
  let forceBackdrop;
  let setBackdropSidebar;
  let revision = 0;
  let order = Date.now();
  const playFullMotion = () => motionEnabled() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dockedLabel = entry => entry.host?.querySelector('[data-dwe-docked-preview] .dwe-preview-drag');
  const shortcutMotion = createPreviewShortcutMotion((entry, destination) => destination === 'shortcut'
    ? slots.get(entry)?.querySelector('.dwe-float-dock-button') : dockedLabel(entry), publish, playFullMotion);

  function publish() {
    revision++;
    for (const listener of listeners) listener();
  }

  function cancelShortcutRelease() {
    const previous = releaseShortcut;
    releaseShortcut = undefined;
    previous?.cancel?.();
  }

  function apply({ entry, element }) {
    const { maximized, dockOrder } = entry.window ?? {};
    element.toggleAttribute('data-dwe-float-maximized', Boolean(maximized));
    element.toggleAttribute('data-dwe-float-minimized', dockOrder !== undefined);
    element.inert = dockOrder !== undefined;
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

  function animate(window, source, destination) {
    if (!source?.width || !source.height || !destination?.width || !destination.height) {
      cancelMotion(window);
      return;
    }
    const { element } = window;
    const base = element.getBoundingClientRect();
    const animation = element.animate([source, destination].map(rect => ({
      transformOrigin: '0 0',
      transform: `translate(${rect.left - base.left}px, ${rect.top - base.top}px) scale(${rect.width / base.width}, ${rect.height / base.height})`,
    })), {
      duration: 260, easing: 'cubic-bezier(.18, .75, .28, 1)', fill: 'both',
    });
    window.animation = animation;
    animation.onfinish = () => {
      if (window.animation !== animation) return;
      // Keep the last frame at the target until the hide/restore state takes over.
      window.frame = requestAnimationFrame(() => cancelMotion(window));
    };
  }

  function setState(window, state) {
    window.entry.window = state;
    apply(window);
    persist(window.entry);
    scheduleBackdrop?.();
  }

  function canMinimize(window) {
    return window && (window.slot || window.entry.unpinned) && window.entry.window?.dockOrder === undefined;
  }

  function minimize(window) {
    const { element, entry } = window;
    const source = playFullMotion() ? element.getBoundingClientRect() : undefined;
    if (entry.unpinned) pin(entry);
    onMinimize?.(entry);
    cancelMotion(window);
    if (source) {
      element.setAttribute(motionAttribute, '');
      window.slot?.setAttribute(collapsingAttribute, '');
    }
    setState(window, { ...entry.window, dockOrder: ++order,
      minimizedFromInline: entry.window?.restoreToInline || entry.window?.minimizedFromInline });
    if (source) window.frame = requestAnimationFrame(() => animate(window, source, window.slot?.getBoundingClientRect()));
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
      if (canInteract(event)) resumeBackdrop?.();
    }

    function press(event) {
      if (!event.isPrimary || !canInteract(event)) return;
      if (event.target.closest?.('[data-dockkit-float-grip], [data-dockkit-float-resize]')) {
        const window = windows.get(entry);
        if (window) {
          stopSidebarSlide(window);
          window.sidebarShift = undefined;
        }
      }
      focus(entry);
      resumeBackdrop?.();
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
      resumeBackdrop?.();
    }), options);

    return () => {
      lifetime.abort();
      frameInput?.abort();
    };
  }

  return {
    motionEnabled,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => revision,
    installBackdrop(readSurface) {
      const backdrop = installPreviewFloatBackdrop(windows, readSurface);
      scheduleBackdrop = backdrop.schedule;
      resumeBackdrop = backdrop.resume;
      forceBackdrop = backdrop.showFor;
      setBackdropSidebar = backdrop.updateSidebar;
      return () => {
        scheduleBackdrop = undefined;
        resumeBackdrop = undefined;
        forceBackdrop = undefined;
        setBackdropSidebar = undefined;
        backdrop.dispose();
      };
    },
    refreshBackdrop() { scheduleBackdrop?.(); },
    updateBackdropSidebar(rightGap, fullscreenPanel, conversation) { setBackdropSidebar?.(rightGap, fullscreenPanel, conversation); },
    rebaseForSidebar(sessionId, layout, viewport, from, to, move) {
      let moved = false;
      for (const window of windows.values()) {
        const { entry, element } = window;
        if (entry.target?.sessionId !== sessionId || !entry.target.floating || entry.window?.maximized
            || entry.window?.dockOrder !== undefined || !element.isConnected) continue;
        const pane = layout.nodes[entry.target.paneId];
        if (pane?.host !== 'float' || !pane.rect) continue;
        const previous = window.sidebarShift;
        const paneX = previous?.paneId === pane.id && previous.x === pane.rect.x && previous.width === pane.rect.width
          ? previous.unclampedX : pane.rect.x;
        const rect = translatePreviewFloat({ ...pane.rect, x: paneX }, viewport, from, to);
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
      if (moved) scheduleBackdrop?.();
      return moved;
    },
    showBackdrop(entry) { forceBackdrop?.(entry); },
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
    retractShortcutToInline(entry, label, finish) {
      const button = slots.get(entry)?.querySelector('.dwe-float-dock-button');
      if (!shortcutMotion.returnToInline(entry, button, label, finish)) finish();
    },
    retractPreviewToShortcut(entry) {
      const label = dockedLabel(entry);
      shortcutMotion.cancel(entry);
      shortcutMotion.start(entry, label, 'shortcut', { holdSource: true });
    },
    shortcutFlightState: shortcutMotion.state,
    cancelShortcutFlight: shortcutMotion.cancel,
    clearShortcutFlights() {
      cancelShortcutRelease();
      shortcutMotion.clear();
    },
    stopMotion() {
      cancelShortcutRelease();
      shortcutMotion.clear();
      for (const window of windows.values()) cancelMotion(window);
    },
    installQuickMinimize(getMode) {
      const lifetime = new AbortController();
      const options = { capture: true, signal: lifetime.signal };
      const outside = event => event.isTrusted && event.button === 0 && event.target instanceof Element
        && !event.target.closest('[data-dwe-file-preview-float]');
      document.addEventListener('mousedown', event => {
        if (event.detail > 1 && getMode() === 'anywhere' && outside(event)
            && [...windows.values()].some(canMinimize)) event.preventDefault();
      }, options);
      document.addEventListener('click', event => {
        if (event.detail < 2 || !outside(event)) return;
        const mode = getMode();
        const trigger = mode === 'anywhere' && event.detail === 3
          || mode === 'composer' && event.detail === 2 && event.target.closest('[data-composer-card]');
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
    connect(entry, element) {
      const window = { entry, element, slot: slots.get(entry) };
      windows.set(entry, window);
      const shortcutOrder = entry.window?.shortcutOrder ?? entry.window?.dockOrder ?? ++order;
      order = Math.max(order, shortcutOrder);
      element.setAttribute('data-dwe-file-preview-float', '');
      const disconnectInput = connectInput(window);
      setState(window, { ...entry.window, shortcutOrder });
      if (!element.inert && !entry.window?.maximized) resumeBackdrop?.();
      publish();
      return () => {
        disconnectInput();
        if (windows.get(entry) !== window) return;
        cancelMotion(window);
        delete entry.floatControls;
        windows.delete(entry);
        scheduleBackdrop?.();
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
        apply(window);
        scheduleBackdrop?.();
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
      const state = { ...entry.window, maximized, restoreToSidebar: maximized && entry.window?.restoreToSidebar,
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
      resumeBackdrop?.();
      if (entry.window?.dockOrder === undefined) {
        focus(entry);
        return;
      }
      const animateRestore = playMotion && playFullMotion();
      const source = animateRestore && (window.element.hasAttribute(motionAttribute) ? window.element.getBoundingClientRect()
        : window.slot?.getBoundingClientRect());
      cancelMotion(window);
      window.sidebarShift = undefined;
      const moved = onRestore?.(entry, positionProvided);
      if (animateRestore) window.element.setAttribute(motionAttribute, '');
      setState(window, { ...entry.window, ...state, dockOrder: undefined });
      focus(entry);
      if (animateRestore && moved) {
        window.frame = requestAnimationFrame(() => animate(window, source, window.element.getBoundingClientRect()));
      } else if (animateRestore) {
        animate(window, source, window.element.getBoundingClientRect());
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
