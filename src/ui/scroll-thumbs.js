// This function is self-contained so a sandboxed HTML preview can run it
// in its own document without any access to the host or its file APIs.
export function installScrollThumbs(doc, embedded = false) {
  const win = doc.defaultView;
  const controller = new win.AbortController();
  const options = { signal: controller.signal, capture: true, passive: true };
  const targets = embedded ? 'html, body, body *' :
    '.dwe-list, .dwe-preview-body, .dwe-preview-surface, .dwe-preview-surface *, .dwe-favorites ul, .dwe-feedback';
  const style = doc.createElement('style');
  style.textContent = `
    :is(${targets}) { scrollbar-width: none !important; scrollbar-gutter: auto !important; }
    :is(${targets})::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none !important; }
    .dwe-scroll-thumb {
      position: fixed; inset: 0 auto auto 0; margin: 0; padding: 0;
      border: none; border-radius: 999px; background: rgb(88 94 105 / 42%);
      opacity: 0; pointer-events: none; touch-action: none; user-select: none;
      transition: opacity 160ms ease-out, background-color 120ms;
      -webkit-app-region: no-drag;
    }
    :is(body[data-ds-dark-theme], html[data-theme="dark"], html[data-dwe-dark-scroll]) .dwe-scroll-thumb {
      background: rgb(205 211 224 / 46%);
    }
    .dwe-scroll-thumb[data-shown] { opacity: 1; pointer-events: auto; transition-duration: 80ms; }
    .dwe-scroll-thumb:is(:hover, [data-held]) { background: rgb(132 140 155 / 85%); }
    @media (prefers-reduced-motion: reduce) { .dwe-scroll-thumb { transition: none; } }
  `;
  doc.head.append(style);
  let active, frame, timer, drag, intent, lastDraw = 0, linked = false;
  const thumbs = [];
  const root = doc.scrollingElement;
  const geometry = new win.MutationObserver(invalidate);
  const resize = new win.ResizeObserver(entries => {
    if (active && entries.some(item => item.target === active &&
        (active.clientWidth !== viewWidth || active.clientHeight !== viewHeight))) invalidate();
  });
  let viewWidth, viewHeight;
  function invalidate() {
    intent = null;
    if (!active || drag) return;
    hide();
    for (const thumb of thumbs) if (thumb) thumb.hidden = true;
  }
  function hide() {
    if (drag) return;
    win.clearTimeout(timer);
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    geometry.disconnect();
    resize.disconnect();
    active = null;
    linked = false;
    for (const thumb of thumbs) {
      if (!thumb) continue;
      thumb.removeAttribute('data-shown');
      // Keep the last scroll-linked position through the fade. Never
      // force a style/layout flush in the capture phase of a click.
      if (thumb.motion && !thumb.detach) thumb.detach = win.setTimeout(() => unlink(thumb), 175);
    }
  }
  function unlink(node) {
    win.clearTimeout(node.detach);
    node.detach = undefined;
    if (!node.motion) return;
    node.motion.cancel();
    node.motion = node.source = null;
  }
  function defer() {
    win.clearTimeout(timer);
    if (!drag) timer = win.setTimeout(hide, 1000);
  }
  function makeThumb(axis) {
    const node = doc.createElement('div');
    node.className = 'dwe-scroll-thumb';
    node.dataset.axis = axis;
    node.setAttribute('aria-hidden', 'true');
    node.addEventListener('pointerdown', e => {
      if (e.button || !active || drag) return;
      e.preventDefault();
      e.stopPropagation();
      const vertical = axis === 'y';
      const key = vertical ? 'scrollTop' : 'scrollLeft';
      drag = { id: e.pointerId, key, start: active[key], pointer: vertical ? e.clientY : e.clientX, ratio: node.ratio };
      node.setPointerCapture(e.pointerId);
      node.setAttribute('data-held', '');
      defer();
    });
    node.addEventListener('pointermove', e => {
      if (!drag) return;
      if (e.pointerId !== drag.id) return;
      const delta = (axis === 'y' ? e.clientY : e.clientX) - drag.pointer;
      active[drag.key] = drag.start + delta * drag.ratio;
    });
    node.addEventListener('lostpointercapture', () => {
      drag = null;
      node.removeAttribute('data-held');
      defer();
    });
    node.addEventListener('wheel', e => {
      if (!active || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      arm(active);
      active.scrollBy(e.deltaX, e.deltaY);
    }, { passive: false });
    doc.body.append(node);
    thumbs[axis === 'y' ? 0 : 1] = node;
    return node;
  }
  function draw() {
    frame = 0;
    lastDraw = win.performance.now();
    linked = typeof win.ScrollTimeline === 'function';
    if (!active?.isConnected || active.closest('[hidden], [inert], [data-dwe-float-minimized], [data-sidebar-right-panel]:not([data-sidebar-right-open]) [data-dockkit-host="dock"]')) return hide();
    const box = active === root ? { left: 0, top: 0, width: win.innerWidth, height: win.innerHeight }
      : active.getBoundingClientRect();
    if (!box.width || !box.height) return hide();
    const floating = active.closest('[data-dockkit-float]');
    const favorites = active.closest('.dwe-favorites');
    const z = embedded ? 2147483640 : favorites?.closest('.dwe-file-menu') ? 100001 : floating ? 62 :
      active.closest('[data-sidebar-right-panel="fullscreen"]') ? 41 : 14;
    viewWidth = active.clientWidth;
    viewHeight = active.clientHeight;
    const data = [
      [box.height, active.clientHeight, active.scrollHeight, active.scrollTop],
      [box.width, active.clientWidth, active.scrollWidth, active.scrollLeft],
    ];
    for (const [i, [span, view, total, offset]] of data.entries()) {
      const range = total - view;
      const track = span - 24;
      if (range <= 1 || view < 1 || track < 12) {
        if (thumbs[i]) {
          thumbs[i].removeAttribute('data-shown');
          unlink(thumbs[i]);
        }
        continue;
      }
      const node = thumbs[i] ?? makeThumb(i ? 'x' : 'y');
      win.clearTimeout(node.detach);
      node.detach = undefined;
      const size = Math.min(track - 2, Math.max(24, track * view / total));
      const travel = track - size;
      const x = box.left + (i ? 12 : box.width - 10);
      const y = box.top + (i ? box.height - 10 : 12);
      const translate = n => 'translate3d(' + (i ? x + n : x) + 'px,' + (i ? y : y + n) + 'px,0)';
      node.ratio = range / travel;
      node.toggleAttribute('data-dwe-float-scroll', Boolean(floating));
      node.toggleAttribute('data-dwe-favorite-scroll', Boolean(favorites));
      Object.assign(node.style, { zIndex: z, width: (i ? size : 5) + 'px', height: (i ? 5 : size) + 'px' });
      // Let Chromium sample the scroll offset on the compositor. The JS
      // fallback also handles engines without scroll-driven animations.
      if (node.source !== active || node.track !== travel || node.origin !== translate(0)) {
        unlink(node);
        if (linked) {
          try {
            const timeline = new win.ScrollTimeline({ source: active, axis: i ? 'x' : 'y' });
            node.motion = node.animate([{ transform: translate(0) }, { transform: translate(travel) }],
              { timeline, fill: 'both', easing: 'linear' });
            node.source = active;
            node.track = travel;
            node.origin = translate(0);
          } catch { linked = false; }
        }
      }
      if (!node.motion) {
        linked = false;
        node.style.transform = translate(travel * Math.max(0, Math.min(1, offset / range)));
      }
      node.hidden = false;
      node.toggleAttribute('data-shown', true);
    }
  }
  function show(node) {
    if (!node || drag && node !== active) return;
    if (active !== node) {
      geometry.disconnect();
      resize.disconnect();
      active = node;
      resize.observe(node);
      // Only watch the current scrollport's ancestors while its thumb is visible.
      for (let parent = node; parent; parent = parent.parentElement) {
        geometry.observe(parent, { attributeFilter: ['hidden', 'inert', 'data-sidebar-right-panel',
          'data-sidebar-right-open', 'data-dwe-overlay', 'data-dwe-stack-resizing',
          'data-dwe-sidebar-fullscreen-enter', 'data-dwe-sidebar-fullscreen-exit',
          'data-dwe-float-maximized', 'data-dwe-float-minimized', 'data-dwe-snap-moving',
          'data-dwe-edge-sizing', 'data-dwe-float-sidebar-moving'] });
      }
    }
    if (!frame) frame = win.requestAnimationFrame(draw);
    defer();
  }
  // Restoring a document, resizing and reflow can all fire trusted scroll
  // events. Require a scroll gesture in the same ancestor chain as well.
  function arm(target) {
    intent = { target, until: win.performance.now() + 350 };
  }
  doc.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey && (e.deltaX || e.deltaY)) arm(e.target);
  }, options);
  doc.addEventListener('touchmove', e => {
    if (e.touches.length === 1) arm(e.target);
  }, options);
  doc.addEventListener('keydown', e => {
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) arm(e.target);
  }, options);
  doc.addEventListener('scroll', e => {
    const node = e.target === doc ? root : e.target;
    if (!node?.matches?.(targets) || doc.documentElement.hasAttribute('data-dwe-stack-resizing')) return;
    const now = win.performance.now();
    if (node.hasAttribute('data-dwe-panning')) arm(node);
    if (!drag) {
      if (!intent || now > intent.until || !node.contains(intent.target)) return;
      // Follow inertial scrolling, without transferring the gesture to a sibling.
      intent.target = node;
      intent.until = now + 180;
    }
    if (active === node && linked && now - lastDraw < 160) return defer();
    show(node);
  }, options);
  doc.addEventListener('scrollend', e => {
    if (intent?.target === (e.target === doc ? root : e.target)) intent = null;
  }, options);
  doc.addEventListener('pointerdown', e => {
    if (!thumbs.includes(e.target)) intent = null;
    if (e.target.closest?.('[data-dockkit-float-grip], [data-dockkit-float-resize], [data-dwe-float-resize]')) invalidate();
  }, options);
  win.addEventListener('resize', invalidate, options);
  win.addEventListener('blur', invalidate, options);
  return () => {
    drag = null;
    hide();
    controller.abort();
    style.remove();
    for (const node of thumbs) if (node) { unlink(node); node.remove(); }
  };
}
