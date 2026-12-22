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
  let active, frame, timer, drag, hover, lastMove = 0, lastDraw = 0, linked = false;
  const thumbs = [];
  const root = doc.scrollingElement;
  function hide() {
    if (drag) return;
    win.clearTimeout(timer);
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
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
      if (!drag) return defer();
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
    const z = embedded ? 2147483640 : floating ? 62 :
      active.closest('[data-sidebar-right-panel="fullscreen"]') ? 41 : 14;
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
      node.toggleAttribute('data-shown', true);
    }
  }
  function show(node) {
    if (!node || drag && node !== active) return;
    active = node;
    if (!frame) frame = win.requestAnimationFrame(draw);
    defer();
  }
  doc.addEventListener('scroll', e => {
    const node = e.target === doc ? root : e.target;
    if (active && active === node && linked && win.performance.now() - lastDraw < 160) return defer();
    if (node?.matches?.(targets) && !doc.documentElement.hasAttribute('data-dwe-stack-resizing')) show(node);
    else if (active) hide();
  }, options);
  // Scroll events cover keyboard, wheel and touch. Find a draggable thumb
  // on first entry, without installing a resize observer on every row.
  doc.addEventListener('pointerover', e => {
    if (drag || e.buttons || thumbs.includes(e.target)) return;
    let node = e.target.closest?.(targets);
    if (!node) { hover = null; return; }
    if (node === hover && active) return;
    const candidate = node.closest('.dwe-list, .dwe-pdf-scroll, .dwe-text, .dwe-markdown-scroll, .dwe-markdown-scroll pre, .dshpx-scroll, .de-scroll, .de-grid, .de-tabs, .de-outline, .dwe-favorites ul, .dwe-feedback');
    node = candidate || (embedded ? root : node.closest('.dwe-preview-body'));
    if (node && (hover !== node || !active)) {
      hover = node;
      show(node);
    }
  }, options);
  doc.addEventListener('pointermove', e => {
    if (drag || e.buttons || !hover || e.timeStamp - lastMove < 70) return;
    lastMove = e.timeStamp;
    if (active && active.contains(e.target)) defer();
    else if (!active && hover.contains(e.target)) show(hover);
  }, options);
  doc.addEventListener('pointerdown', e => { if (!thumbs.includes(e.target)) hide(); }, options);
  doc.addEventListener('keydown', hide, options);
  win.addEventListener('resize', hide, options);
  win.addEventListener('blur', hide, options);
  return () => {
    drag = null;
    hide();
    controller.abort();
    style.remove();
    for (const node of thumbs) if (node) { unlink(node); node.remove(); }
  };
}
