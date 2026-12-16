import { movePreview } from '../ui/preview-surface.js';
import { animatePreviewBounds, boundsFrame, animateSidebarDrop } from '../ui/preview-shortcut-release.js';
import { cloneTabIcon } from '../ui/drag-icon.js';

const animationOptions = { duration: 320, easing: 'cubic-bezier(.18, .75, .28, 1)', fill: 'both' };

function geometry(rect, x = rect.left, y = rect.top) {
  return {
    transform: `translate3d(${x}px, ${y}px, 0)`,
    width: rect.width + 'px', height: rect.height + 'px',
  };
}

function measureButton(button) {
  if (!button?.isConnected) return;
  // Hover scales the button. Both window types use the unscaled rail slot.
  const bounds = (button.closest?.('.dwe-float-dock-slot') ?? button).getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  return { bounds };
}

function measure(element) {
  if (!element?.isConnected) return;
  const row = element.matches('.dwe-row');
  const elementBox = element.getBoundingClientRect();
  if (!elementBox.width || !elementBox.height) return;
  const icon = element.querySelector(row
    ? '.dwe-thumbnail-frame > img, .dwe-thumbnail > svg, .dwe-name > svg, :scope > svg'
    : ':is(.dwe-preview-icon, .dwe-float-dock-file-icon) > :is(svg, img)');
  const iconBox = icon?.getBoundingClientRect();
  if (!iconBox?.width || !iconBox.height) return;
  const name = element.querySelector(row ? '[data-dwe-shortcut-file-name]' : '.dwe-preview-filename');
  const nameBox = name?.getBoundingClientRect();
  const style = getComputedStyle(element);
  let box = elementBox;
  if (row && !element.classList.contains('dwe-tile')) {
    const left = Math.max(elementBox.left, iconBox.left - 6);
    const right = Math.min(elementBox.right, Math.max(iconBox.right, nameBox?.right ?? 0) + 6);
    box = { left, top: elementBox.top, width: right - left, height: elementBox.height };
  }
  const labelStyle = row && name ? getComputedStyle(name) : style;
  return {
    icon, row, bounds: box, iconBounds: iconBox,
    box: {
      ...geometry(box), borderRadius: style.borderRadius,
      backgroundColor: name && !row ? style.getPropertyValue('--dwe-preview-tab-active').trim() : style.backgroundColor,
      outlineColor: name && !row ? 'transparent' : style.borderTopColor, boxShadow: style.boxShadow,
    },
    iconBox: geometry(iconBox, iconBox.left - box.left, iconBox.top - box.top),
    name: nameBox?.width && nameBox.height ? {
      text: name.textContent, bounds: nameBox,
      box: geometry(nameBox, nameBox.left - box.left, nameBox.top - box.top),
      color: labelStyle.color, font: labelStyle.font, letterSpacing: labelStyle.letterSpacing,
      whiteSpace: labelStyle.whiteSpace, textAlign: labelStyle.textAlign,
    } : undefined,
  };
}

function mountOverlay({ source, icon }, caption) {
  const overlay = document.createElement('div');
  overlay.className = 'dwe-preview-shortcut-flight';
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, source.box);
  Object.assign(icon.style, source.iconBox);
  overlay.append(icon);

  let label;
  if (caption) {
    label = document.createElement('span');
    label.textContent = caption.text;
    Object.assign(label.style, caption.box, {
      color: caption.color, font: caption.font, letterSpacing: caption.letterSpacing,
      opacity: Number(Boolean(source.name)),
    });
    overlay.append(label);
  }
  document.body.append(overlay);
  return { overlay, label };
}

function draw(flight, destination) {
  const { source, icon } = flight;
  const { overlay, label } = flight.visual ??= mountOverlay(flight, source.name ?? destination.name);
  const animations = [
    overlay.animate([source.box, destination.box], animationOptions),
    icon.animate([source.iconBox, destination.iconBox], animationOptions),
  ];
  if (label) animations.push(label.animate([
    { opacity: Number(Boolean(source.name)) }, { opacity: Number(Boolean(destination.name)) },
  ], animationOptions));
  return animations;
}

function scaledTransform(base, target) {
  return geometry(target).transform + ' scale(' + target.width / base.width + ', ' + target.height / base.height + ')';
}

function drawCompositedFlight(flight, target) {
  const { source, icon } = flight;
  const overlay = document.createElement('div');
  overlay.className = 'dwe-preview-shortcut-flight dwe-preview-file-shortcut-flight';
  overlay.setAttribute('aria-hidden', 'true');
  flight.visual = { overlay };
  const sourcePlate = document.createElement('div');
  const targetPlate = document.createElement('div');
  Object.assign(sourcePlate.style, source.box);
  Object.assign(targetPlate.style, target.box);
  Object.assign(icon.style, geometry(source.iconBounds));
  overlay.append(sourcePlate, targetPlate, icon);

  const caption = source.name ?? target.name;
  const label = caption && document.createElement('span');
  if (label) {
    label.textContent = caption.text;
    const { color, font, letterSpacing, textAlign, whiteSpace } = caption;
    Object.assign(label.style, geometry(caption.bounds), { color, font, letterSpacing, textAlign, whiteSpace });
    overlay.append(label);
  }
  const fileGlyph = icon.localName === 'img' ? cloneTabIcon(target.icon) : undefined;
  if (fileGlyph) {
    Object.assign(fileGlyph.style, geometry(target.iconBounds));
    icon.style.objectFit = getComputedStyle(source.icon).objectFit;
    overlay.append(fileGlyph);
  }
  document.body.append(overlay);

  const move = (element, base, start, end, from, to) => element.animate([
    { transform: scaledTransform(base, start), opacity: from },
    { transform: scaledTransform(base, end), opacity: to },
  ], animationOptions);
  const animations = [
    move(sourcePlate, source.bounds, source.bounds, target.bounds, 1, 0),
    move(targetPlate, target.bounds, source.bounds, target.bounds, 0, 1),
    move(icon, source.iconBounds, source.iconBounds, target.iconBounds, 1, fileGlyph ? 0 : 1),
  ];
  if (fileGlyph) animations.push(move(fileGlyph, target.iconBounds, source.iconBounds, target.iconBounds, 0, 1));
  if (label) {
    const { width, height, left, top } = caption.bounds;
    const dx = target.bounds.left - source.bounds.left;
    const dy = target.bounds.top - source.bounds.top;
    const start = source.name?.bounds ?? { width, height, left: left - dx, top: top - dy };
    const end = target.name?.bounds ?? { width, height, left: left + dx, top: top + dy };
    animations.push(move(label, caption.bounds, start, end, Number(Boolean(source.name)), Number(Boolean(target.name))));
  }
  return animations;
}

// The beta.3 shortcut overlay carries the icon and caption. Its destination
// is now the entire pane. The live document stays at its final layout size.
const sidebarDuration = 200;

function stripOf(page) {
  return page?.closest?.('[data-dockkit-pane]')?.querySelector('[data-dockkit-strip]');
}

// During a shortcut flight the pseudo-element has one opacity timeline.
// Release CSS transitions only after the final native tab state has painted.
const tintOwners = new WeakMap();
function releaseTint(flight) {
  const { strip, tint } = flight;
  if (!tint) return;
  tint.cancel();
  flight.tint = undefined;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (tintOwners.get(strip) !== tint) return;
    tintOwners.delete(strip);
    strip.removeAttribute('data-dwe-tint-motion');
  }));
}

function animateStrip(flight, page, from, to, duration) {
  const strip = stripOf(page) ?? flight.strip;
  if (!strip?.animate) return;
  flight.strip = strip;
  strip.setAttribute('data-dwe-tint-motion', '');
  flight.tintFrom = from;
  flight.tintTo = to;
  flight.tint = strip.animate([{ opacity: from }, { opacity: to }], {
    pseudoElement: '::after', duration, easing: 'linear', fill: 'both',
  });
  tintOwners.set(strip, flight.tint);
}

function setWindowBounds(host, bounds) {
  for (const key of ['left', 'top', 'width', 'height']) host.style[key] = bounds[key] + 'px';
}

// The portal host *is* the window. Lift it above the clipping pane while
// keeping the same header, loading cover and connected document throughout.
function drawSidebarWindow(entry, flight, bounds, closing) {
  const host = entry.host ??= document.createElement('div');
  const slot = entry.previewSlot;
  const strip = flight.strip ?? stripOf(slot ?? host);
  flight.window = host;
  flight.bounds = bounds;
  flight.from = closing ? bounds : flight.source.bounds;
  flight.to = closing ? flight.source.bounds : bounds;
  flight.alpha = 1;
  flight.goal = closing ? 0 : 1;
  flight.duration = sidebarDuration;
  host.className = 'dwe-host dwe-sidebar-window-flight';
  host.setAttribute('data-dwe-window-flight', '');
  host.toggleAttribute('data-dwe-preview-split', Boolean(strip?.closest?.('[data-dwe-preview-split]')));
  setWindowBounds(host, bounds);
  movePreview(host, document.body);
  flight.animations = [animatePreviewBounds(host, flight.from, flight.to, bounds,
    sidebarDuration, closing ? [1, 0] : undefined)];
  flight.strip = strip;
  animateStrip(flight, slot, closing ? 1 : 0, flight.goal, sidebarDuration);
}

function dockWindow(entry, flight, parking, parked) {
  const host = flight.window;
  const slot = !parked && entry.previewSlot;
  const dest = slot?.isConnected ? slot : parking;
  if (dest?.isConnected) movePreview(host, dest);
  else host.remove();
  host.className = 'dwe-host';
  host.removeAttribute('data-dwe-window-flight');
  host.removeAttribute('data-dwe-preview-split');
  for (const key of ['left', 'top', 'width', 'height']) host.style.removeProperty(key);
  if (parking && dest === parking) {
    host.style.setProperty('--dwe-parked-width', flight.bounds.width + 'px');
    host.style.setProperty('--dwe-parked-height', flight.bounds.height + 'px');
  }
}

function changedBounds(a, b) {
  return b?.width && b.height && ['left', 'top', 'width', 'height'].some(key => Math.abs(a[key] - b[key]) > .5);
}

function interpolateRect(a, b, fraction) {
  const rect = {};
  for (const key of ['left', 'top', 'width', 'height']) rect[key] = a[key] + (b[key] - a[key]) * fraction;
  return rect;
}

function windowSample(flight, progress) {
  const start = flight.offset ?? 0;
  const part = Math.max(0, Math.min(1, (progress - start) / (1 - start)));
  return {
    rect: interpolateRect(flight.from, flight.to, part),
    alpha: flight.alpha + (flight.goal - flight.alpha) * part,
  };
}

// Native layout may arrive after a slow reader has exhausted the 200ms
// timeline. Only replace the unfinished segment. Never seek or play on a
// layout notification, even if the native slot changed size several times.
function fitSidebarWindow(flight, bounds) {
  const master = flight.animations[0];
  if (!changedBounds(flight.bounds, bounds) || flight.arrived || master.playState === 'finished') return;
  const progress = master.effect?.getComputedTiming?.().progress ?? 0;
  if (progress >= 1 || !master.effect?.setKeyframes) return;
  const { rect, alpha } = windowSample(flight, progress);
  flight.bounds = bounds;
  flight.from = rect;
  flight.alpha = alpha;
  flight.offset = progress;
  flight.to = flight.destination === 'retracting' ? flight.source.bounds : bounds;
  setWindowBounds(flight.window, bounds);
  const current = boundsFrame(rect, bounds, alpha);
  master.effect.setKeyframes([
    current,
    ...(progress > 0 ? [{ ...current, offset: progress }] : []),
    boundsFrame(flight.to, bounds, flight.goal),
  ]);
}

// Only an explicit change of direction gets a new duration.
function turnSidebarWindow(flight, closing) {
  const animation = flight.animations[0];
  const progress = animation.effect?.getComputedTiming?.().progress;
  if (progress == null || !animation.effect?.setKeyframes || !animation.effect?.updateTiming || !animation.play) {
    animation.reverse();
    flight.tint?.reverse();
    return;
  }
  const { rect: from, alpha } = windowSample(flight, progress);
  flight.offset = 0;
  const goal = closing ? 0 : 1;
  const to = closing ? flight.source.bounds : flight.bounds;
  const distance = (a, b) => Math.hypot(a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height);
  const remaining = Math.min(1, distance(from, to) / Math.max(1, distance(flight.source.bounds, flight.bounds)));
  const duration = Math.max(85, Math.round(sidebarDuration * Math.sqrt(remaining)));
  flight.alpha = alpha;
  flight.from = from;
  flight.to = to;
  flight.goal = goal;
  flight.duration = duration;
  if (flight.tint) {
    const tint = flight.tint;
    const elapsed = tint.effect.getComputedTiming?.().progress ?? progress;
    flight.tintFrom += (flight.tintTo - flight.tintFrom) * elapsed;
    flight.tintTo = goal;
    tint.effect.setKeyframes([{ opacity: flight.tintFrom }, { opacity: goal }]);
    tint.effect.updateTiming({ duration });
    tint.currentTime = 0;
    tint.play();
  }
  animation.effect.setKeyframes([boundsFrame(from, flight.bounds, flight.alpha), boundsFrame(to, flight.bounds, goal)]);
  animation.effect.updateTiming({ duration });
  animation.currentTime = 0;
  animation.play();
}

export function createPreviewShortcutMotion(getTarget, publish, playMotion, showFolder, parking) {
  const flights = new Map();

  function releaseLoad(flight) {
    const load = flight.load;
    flight.load = undefined;
    load?.finish();
  }

  function remove(entry, parked = false) {
    const flight = flights.get(entry);
    if (!flight) return false;
    flights.delete(entry);
    flight.slotObserver?.disconnect();
    cancelAnimationFrame(flight.frame);
    clearTimeout(flight.timeout);
    clearTimeout(flight.openTimer);
    releaseTint(flight);
    releaseLoad(flight);
    flight.visual?.overlay.remove();
    if (flight.window) dockWindow(entry, flight, parking, parked);
    flight.hideFolder?.();
    flight.page?.toggleAttribute('data-dwe-click-motion', false);
    flight.page?.toggleAttribute('data-dwe-retracting', false);
    flight.page?.toggleAttribute('data-dwe-exit-empty', false);
    for (const animation of flight.animations ?? []) animation.cancel();
    return true;
  }

  function cancel(entry) {
    if (remove(entry)) publish();
  }

  function claimPane(entry, flight, paneId) {
    for (const [other, active] of flights) {
      if (other !== entry && active.sidebar && active.paneId === paneId) remove(other);
    }
    flight.paneId = paneId;
  }

  function track(entry, flight, paneId = entry.target?.paneId) {
    remove(entry);
    flight.sidebar = true;
    claimPane(entry, flight, paneId);
    flights.set(entry, flight);
    return flight;
  }

  function finish(entry, flight) {
    if (flights.get(entry) !== flight) return;
    remove(entry, Boolean(flight.commit && !flight.open && parking));
    try { if (!flight.open) flight.commit?.(); } finally { publish(); }
  }

  // A suspended or detached host may never deliver the animation event.
  function guardFinish(entry, flight, delay = flight.velocity ? 950 : 480) {
    clearTimeout(flight.timeout);
    const timer = setTimeout(() => {
      if (flight.timeout === timer) finish(entry, flight);
    }, delay);
    flight.timeout = timer;
  }

  function markDirection(page, closing) {
    // Content that finishes loading mid-close must not flash into view.
    page.toggleAttribute('data-dwe-exit-empty', closing && !page.hasAttribute('data-dwe-reader-ready'));
    page.toggleAttribute('data-dwe-retracting', closing);
  }

  function watchWindow(entry, flight) {
    const animation = flight.animations[0];
    guardFinish(entry, flight);
    animation.onfinish = () => {
      if (flights.get(entry) !== flight || (animation.playState && animation.playState !== 'finished')) return;
      if (flight.pending && flight.destination === 'opening') {
        // The independent window has arrived. Keep it in place only until
        // the native host exists. Never wait for document readiness here.
        flight.arrived = true;
        releaseLoad(flight);
        guardFinish(entry, flight, 650);
        return;
      }
      // Hand off immediately. A completed animation must never be replayed
      // to correct the last few pixels of a split pane.
      finish(entry, flight);
    };
    animation.oncancel = () => { if (flights.get(entry) === flight) finish(entry, flight); };
  }

  function play(entry, flight, page, target, bounds) {
    const closing = flight.destination === 'retracting';
    if (flight.velocity) {
      const drop = animateSidebarDrop(page, flight.source, target, flight.velocity, bounds);
      flight.animations = [drop];
      animateStrip(flight, page, 0, 1, drop.effect?.getTiming?.().duration ?? 200);
    } else {
      flight.page = page;
      flight.strip = stripOf(page);
      drawSidebarWindow(entry, flight, bounds, closing);
      page.toggleAttribute('data-dwe-click-motion', true);
      markDirection(page, closing);
      flight.hideFolder = showFolder?.(entry);
    }
    watchWindow(entry, flight);
  }

  // A native slot appearing midway through a flight provides geometry only.
  // It must not acquire the reader, start a new animation or reveal a copy.
  function joinWindow(entry, flight, page, bounds) {
    const closing = flight.destination === 'retracting';
    flight.page = page;
    page.toggleAttribute('data-dwe-click-motion', true);
    markDirection(page, closing);
    flight.hideFolder = showFolder?.(entry);
    const master = flight.animations[0];
    const strip = stripOf(entry.previewSlot);
    if (strip && strip !== flight.strip) {
      releaseTint(flight);
      animateStrip(flight, entry.previewSlot, flight.tintFrom ?? 0, flight.goal, flight.duration);
      if (flight.tint) {
        if (master.startTime != null) flight.tint.startTime = master.startTime;
        else if (master.currentTime != null) flight.tint.currentTime = master.currentTime;
      }
    }
    if (flight.arrived || master.playState === 'finished') return finish(entry, flight);
    fitSidebarWindow(flight, bounds);
    const slot = entry.previewSlot;
    if (slot && typeof ResizeObserver === 'function') {
      flight.slotObserver = new ResizeObserver(() => {
        if (flights.get(entry) !== flight || entry.previewSlot !== slot || !slot.isConnected) return;
        fitSidebarWindow(flight, slot.getBoundingClientRect());
      });
      flight.slotObserver.observe(slot);
    }
  }

  function sidebarMounted(entry) {
    const flight = flights.get(entry);
    if (!flight?.pending || flight.open) return;
    const page = getTarget(entry, 'sidebar');
    const visible = page?.isConnected && page.animate && !entry.host?.closest?.('.dwe-parked-hosts');
    const slot = flight.window ? entry.previewSlot : page;
    const bounds = visible && slot?.isConnected ? slot.getBoundingClientRect() : undefined;
    if (!bounds?.width || !bounds.height) {
      // A split can finish sizing after React's last layout effect.
      flight.frame ??= requestAnimationFrame(() => {
        flight.frame = undefined;
        if (flights.get(entry) === flight) sidebarMounted(entry);
      });
      return;
    }
    cancelAnimationFrame(flight.frame);
    flight.pending = false;
    claimPane(entry, flight, entry.target?.paneId ?? flight.paneId);
    if (flight.animations) return joinWindow(entry, flight, page, bounds);
    if (flight.destination === 'retracting') return finish(entry, flight);
    play(entry, flight, page, flight.target ?? bounds, bounds);
  }

  function expand(entry, source, target, open, velocity, paneId, estimate, prepare) {
    const flight = track(entry, { destination: velocity ? 'sidebar' : 'opening', source, target, velocity, pending: true }, paneId);
    function activate() {
      if (flights.get(entry) !== flight || flight.destination === 'retracting' || flight.activated) return;
      flight.activated = true;
      delete flight.open;
      cancelAnimationFrame(flight.frame);
      flight.frame = undefined;
      clearTimeout(flight.openTimer);
      if (!flight.animations) guardFinish(entry, flight, 650);
      try {
        flight.load = prepare?.();
        if (open() === false) cancel(entry);
        else if (flights.get(entry) === flight) {
          sidebarMounted(entry);
          publish();
        }
      } catch (error) {
        cancel(entry);
        throw error;
      }
    }
    if (estimate?.bounds?.width && estimate.bounds.height) {
      flight.open = open;
      flight.activate = activate;
      flight.strip = estimate.strip;
      drawSidebarWindow(entry, flight, estimate.bounds, false);
      watchWindow(entry, flight);
      publish();
      // Let the compositor present the first frame before doing native work.
      // The timer also handles a background document with a suspended rAF.
      flight.openTimer = setTimeout(activate, 80);
      flight.frame = requestAnimationFrame(() => {
        if (!flight.open || flights.get(entry) !== flight) return;
        clearTimeout(flight.openTimer);
        flight.openTimer = setTimeout(activate, 0);
      });
    } else activate();
    return true;
  }

  // Keep the same native tab, folder backdrop and iframe throughout a burst.
  // Only the final close may change selection or park a live reader.
  function turn(entry, flight, park) {
    const closing = Boolean(park);
    flight.destination = closing ? 'retracting' : 'opening';
    flight.commit = park;
    if (flight.pending && !flight.animations) {
      publish();
      return true;
    }
    if (!flight.animations?.length) {
      // Reopened before the shortcut button was attached.
      finish(entry, flight);
      return true;
    }
    try {
      turnSidebarWindow(flight, closing);
      flight.arrived = false;
      if (flight.page) markDirection(flight.page, closing);
      if (flight.open && !closing) {
        clearTimeout(flight.openTimer);
        flight.openTimer = setTimeout(flight.activate, 0);
      }
      guardFinish(entry, flight);
      publish();
    } catch (error) {
      finish(entry, flight);
      throw error;
    }
    return true;
  }

  function retractOpening(entry, park) {
    const flight = flights.get(entry);
    return flight?.destination === 'opening' && turn(entry, flight, park);
  }

  return {
    sidebarMounted,
    retractOpening,
    readerState(entry) {
      const flight = flights.get(entry);
      return flight?.sidebar ? flight.destination : undefined;
    },
    toggleReader(entry, park) {
      const flight = flights.get(entry);
      if (flight?.destination === 'opening') return turn(entry, flight, park);
      if (flight?.destination === 'retracting') return turn(entry, flight);
      return false;
    },
    expandSidebar(entry, button, paneId, open, estimate, prepare) {
      if (!button || !playMotion()) return false;
      const source = measureButton(button);
      return source ? expand(entry, source, undefined, open, undefined, paneId, estimate?.(), prepare) : false;
    },
    dropSidebar(entry, face, target, velocity, open, paneId) {
      const source = face.getBoundingClientRect();
      if (!source.width || !source.height || matchMedia('(prefers-reduced-motion: reduce)').matches) return open();
      return expand(entry, source, target, open, velocity, paneId);
    },
    retractSidebar(entry, page, park) {
      if (!page?.isConnected || !page.animate || !playMotion()) return park();
      const bounds = page.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return park();
      const flight = track(entry, { destination: 'retracting', page, commit: park });
      function start() {
        if (flights.get(entry) !== flight) return;
        const source = measureButton(getTarget(entry, 'shortcut'));
        if (!page.isConnected) return finish(entry, flight);
        if (!source) {
          // A pin may insert or resize the slot one commit after the click.
          if (flight.timeout === undefined) {
            markDirection(page, true);
            guardFinish(entry, flight, 120);
          }
          flight.frame = requestAnimationFrame(start);
          return;
        }
        flight.source = source;
        try {
          play(entry, flight, page, bounds, bounds);
        } catch (error) {
          finish(entry, flight);
          throw error;
        }
      }
      start();
      publish();
    },
    state(entry) {
      const flight = flights.get(entry);
      return flight?.destination;
    },
    cancel,
    returnToInline(entry, button, label, finish) {
      if (!button?.animate || !playMotion()) return false;
      const source = measure(button);
      const target = measure(label);
      if (!source || !target) return false;
      remove(entry);
      const flight = { destination: 'inline', source, icon: cloneTabIcon(source.icon), finish };
      flights.set(entry, flight);
      flight.animations = drawCompositedFlight(flight, target);
      flight.animations[0].onfinish = () => {
        if (flights.get(entry) !== flight) return;
        remove(entry);
        try { finish(); } finally { publish(); }
      };
      publish();
      return true;
    },
    targetMounted(entry) {
      const flight = flights.get(entry);
      if (!flight?.source?.row || flight.frame !== undefined) return;
      // The shortcut ref fires in the commit. Measure once after the rail has been laid out.
      flight.frame = requestAnimationFrame(() => {
        const target = measure(getTarget(entry, flight.destination));
        if (!target) {
          cancel(entry);
          return;
        }
        clearTimeout(flight.timeout);
        flight.animations = drawCompositedFlight(flight, target);
        flight.animations[0].onfinish = () => cancel(entry);
      });
    },
    clear(complete = false) {
      if (!flights.size) return;
      for (const [entry, flight] of flights) {
        if (flight.velocity && complete) continue;
        remove(entry);
        flight.finish?.();
        if (complete) {
          if (flight.open && !flight.commit) flight.open();
          else if (!flight.open) flight.commit?.();
        }
      }
      publish();
    },
    start(entry, element, destination) {
      if (!element?.animate || !playMotion()) return;
      const source = measure(element);
      if (!source) return;
      remove(entry);
      const flight = { destination, source, icon: cloneTabIcon(source.icon) };
      flights.set(entry, flight);
      if (source.row) {
        flight.timeout = setTimeout(() => cancel(entry), 450);
        publish();
        return;
      }
      const deadline = performance.now() + 450;
      let previous;
      function locate(now) {
        const target = measure(getTarget(entry, destination));
        // The sidebar and shortcut column can each move when the host lays out the new target.
        if (now < deadline && (!target || !previous || target.box.transform !== previous.box.transform
            || target.box.width !== previous.box.width || target.box.height !== previous.box.height)) {
          previous = target;
          flight.frame = requestAnimationFrame(locate);
          return;
        }
        if (!target) {
          cancel(entry);
          return;
        }
        flight.animations = draw(flight, target);
        flight.animations[0].onfinish = () => cancel(entry);
      }
      flight.frame = requestAnimationFrame(locate);
      publish();
    },
  };
}
