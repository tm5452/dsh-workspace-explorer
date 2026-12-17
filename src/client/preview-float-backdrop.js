// The settings and initial window size use the nominal 40%. Allow a
// one-point margin for fitted bounds, titlebar insets and pixel rounding.
const coverageThresholdPercent = 39;

const visibleAttribute = 'data-dwe-float-backdrop-visible';
const fullscreenBlur = 'data-dwe-float-sidebar-backdrop';
const sidebarOnly = 'data-dwe-float-sidebar-only';
const backdropHost = 'data-dwe-float-backdrop-host';
const sidebarControls = '[data-rightbar-col], [data-sidebar-right-panel], [data-side="rightbar"]';
const sidebarBackdropContent = '[data-dockkit-host="dock"], [data-dockkit-empty]';
const floatGrip = '[data-dockkit-float-grip], [data-dockkit-float-resize]';
const visibleFloat = '[data-dwe-file-preview-float]:not([data-dwe-float-minimized])';
const backgroundEvents = [
  'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel',
  'touchstart', 'touchmove', 'touchend', 'dragenter', 'dragover', 'drop', 'keydown', 'keyup', 'beforeinput', 'focusin',
];

export function exceedsPreviewFloatCoverage({ width, height, top }, rects) {
  if (width <= 0 || top >= height) return false;

  // Area-based sizing can leave a result a few floating-point units above the boundary.
  const threshold = (width * height * coverageThresholdPercent / 100) * (1 + 8 * Number.EPSILON);
  const rectangles = [];
  let total = 0;
  for (const rect of rects) {
    // Match DockKit's settled viewport bounds even if a saved window was larger than the current screen.
    const windowWidth = Math.min(rect.width, width);
    const windowHeight = Math.min(rect.height, height - top);
    if (windowWidth <= 0 || windowHeight <= 0) continue;
    const left = Math.max(0, Math.min(rect.x, width - windowWidth));
    const upper = Math.max(top, Math.min(rect.y, height - windowHeight));
    const area = windowWidth * windowHeight;
    if (area > threshold) return true;
    total += area;
    rectangles.push({ left, right: left + windowWidth, top: upper, bottom: upper + windowHeight });
  }
  if (total <= threshold) return false;

  // Sweep between successive vertical edges and merge the covered vertical intervals in each strip.
  const edges = [...new Set(rectangles.flatMap(rect => [rect.left, rect.right]))].sort((a, b) => a - b);
  rectangles.sort((a, b) => a.top - b.top);
  let area = 0;
  for (let i = 1; i < edges.length; i++) {
    const left = edges[i - 1];
    const right = edges[i];
    let bottom = 0;
    let coveredHeight = 0;
    for (const rect of rectangles) {
      if (rect.left >= right || rect.right <= left || rect.bottom <= bottom) continue;
      coveredHeight += rect.bottom - Math.max(rect.top, bottom);
      bottom = rect.bottom;
    }
    area += (right - left) * coveredHeight;
    if (area > threshold) return true;
  }
  return false;
}

export function installPreviewFloatBackdrop(windows, readSurface) {
  const layer = document.createElement('div');
  layer.className = 'dwe-preview-float-backdrop';
  layer.tabIndex = -1;
  layer.setAttribute('role', 'button');
  layer.setAttribute('aria-label', '返回主界面');
  document.body.append(layer);

  const root = document.documentElement;
  const lifetime = new AbortController();
  const options = { signal: lifetime.signal };
  let frame = 0;
  let resizeTimer;
  let dismissed = false;
  let forcedEntry;
  let activeSession;
  let shield;
  let contentTop = 0;
  let fullscreenPanel;
  let conversationHost;
  let rightGap = 0;

  function inFloat(target) {
    return target instanceof Element && target.closest(visibleFloat + ', [data-dwe-float-menu]');
  }

  function inTitlebar(target) {
    if (!contentTop || !(target instanceof Element)) return false;
    const rect = target.getBoundingClientRect();
    return rect.height > 0 && rect.bottom <= contentTop;
  }

  function outsideBackdrop(target) {
    if (!(target instanceof Element) || target === layer) return false;
    if (target.closest('.dwe-sidebar-header-controls')) return true;
    if (fullscreenPanel) return !fullscreenPanel.contains(target) || !target.closest(sidebarBackdropContent);
    return Boolean(target.closest(sidebarControls));
  }

  function updateSidebar(gap, panel, conversation) {
    const host = panel ? undefined : conversation;
    if (host !== conversationHost) {
      const focused = document.activeElement === layer;
      conversationHost?.removeAttribute(backdropHost);
      conversationHost = host;
      conversationHost?.setAttribute(backdropHost, '');
      (conversationHost ?? document.body).append(layer);
      if (focused) layer.focus({ preventScroll: true });
    }
    if (!panel && gap !== rightGap) {
      rightGap = gap;
      layer.style.setProperty('--dwe-float-backdrop-right-gap', gap + 'px');
    }
    if (panel !== fullscreenPanel) {
      fullscreenPanel?.removeAttribute(fullscreenBlur);
      fullscreenPanel = panel;
      layer.toggleAttribute(sidebarOnly, Boolean(panel));
      fullscreenPanel?.toggleAttribute(fullscreenBlur, layer.hasAttribute(visibleAttribute));
    }
  }

  function setVisible(visible) {
    layer.toggleAttribute(visibleAttribute, visible);
    fullscreenPanel?.toggleAttribute(fullscreenBlur, visible);
    if (visible) {
      contentTop = layer.getBoundingClientRect().top;
      if (shield) return;
      shield = new AbortController();
      for (const type of backgroundEvents) {
        window.addEventListener(type, blockBackground, { capture: true, passive: false, signal: shield.signal });
      }
      const focused = document.activeElement;
      if (!inFloat(focused) && !inTitlebar(focused) && !outsideBackdrop(focused)) layer.focus({ preventScroll: true });
    } else if (shield) {
      shield.abort();
      shield = undefined;
      if (document.activeElement === layer) layer.blur();
    }
  }

  function blockBackground(event) {
    const { target } = event;
    if (inFloat(target) || outsideBackdrop(target)) return;
    // The live rail forwards its system buttons to their native sidebar controls.
    if (event.type === 'click' && !event.isTrusted && target instanceof Element && target.matches('button[data-dwe-header-proxied]')) return;
    const pointer = event instanceof MouseEvent && (event.type !== 'click' || event.detail > 0);
    if (pointer ? event.clientY < contentTop : inTitlebar(event.target)) return;
    if (pointer && !fullscreenPanel && rightGap > 0 && event.clientX >= document.documentElement.clientWidth - rightGap) return;
    if (event.type === 'focusin') {
      if (event.target !== layer) {
        event.stopImmediatePropagation();
        layer.focus({ preventScroll: true });
      }
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const activate = event.type === 'keydown' && event.target === layer
      && ['Enter', ' ', 'Escape'].includes(event.key);
    if ((event.type === 'click' && event.button === 0) || activate) {
      forcedEntry = undefined;
      dismissed = true;
      setVisible(false);
    }
  }

  function resume() {
    if (!dismissed) return;
    dismissed = false;
    schedule();
  }

  function sync() {
    frame = 0;
    const { sessionId, layout } = readSurface();
    if (sessionId !== activeSession) {
      activeSession = sessionId;
      dismissed = false;
    }
    if (forcedEntry && (forcedEntry.sessionId !== sessionId || forcedEntry.window?.dockOrder !== undefined
        || forcedEntry.window?.maximized
        || !layout?.floats?.some(id => layout.nodes[id]?.tabs.includes(forcedEntry.tabId)))) forcedEntry = undefined;
    const rects = [];
    let forcedVisible = false;
    if (layout) {
      for (const { entry, element } of windows.values()) {
        const target = entry.target;
        if (target?.sessionId !== sessionId || !target?.floating || entry.window?.maximized
            || entry.window?.dockOrder !== undefined || !element.isConnected
            || element.closest('[hidden], [aria-hidden="true"]')) continue;
        const pane = layout.nodes[target.paneId];
        if (pane?.host === 'float' && pane.rect) {
          rects.push(pane.rect);
          if (entry === forcedEntry) forcedVisible = true;
        }
      }
    }
    if (!rects.length) dismissed = false;
    let active = false;
    if (forcedVisible) active = true;
    else if (rects.length && !dismissed) {
      const windowsTitlebar = root.hasAttribute('data-windows-titlebar');
      const titlebar = windowsTitlebar && !root.hasAttribute('data-fullscreen')
        ? (Number.parseFloat(getComputedStyle(root).getPropertyValue('--dsh-windows-titlebar-height')) || 36) : 0;
      active = exceedsPreviewFloatCoverage({
        width: root.clientWidth, height: root.clientHeight, top: windowsTitlebar ? titlebar + 20 : 0,
      }, rects);
    }
    setVisible(active);
  }

  function schedule() {
    if (!frame && (windows.size || dismissed || shield || forcedEntry)) frame = requestAnimationFrame(sync);
  }

  function afterDrag(event) {
    if (event.target instanceof Element && event.target.closest(floatGrip)?.closest('[data-dwe-file-preview-float]')) {
      schedule();
    }
  }

  function afterResize() {
    if (!windows.size && !layer.hasAttribute(visibleAttribute)) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(schedule, 120);
  }

  window.addEventListener('pointerup', afterDrag, { ...options, capture: true });
  window.addEventListener('pointercancel', afterDrag, { ...options, capture: true });
  window.addEventListener('resize', afterResize, options);
  const chromeChanges = new MutationObserver(schedule);
  chromeChanges.observe(root, { attributeFilter: ['data-windows-titlebar', 'data-fullscreen'] });
  schedule();
  return {
    schedule,
    resume,
    updateSidebar,
    showFor(entry) {
      forcedEntry = entry;
      dismissed = false;
      schedule();
    },
    dispose() {
      setVisible(false);
      lifetime.abort();
      chromeChanges.disconnect();
      clearTimeout(resizeTimer);
      cancelAnimationFrame(frame);
      conversationHost?.removeAttribute(backdropHost);
      layer.remove();
    },
  };
}
