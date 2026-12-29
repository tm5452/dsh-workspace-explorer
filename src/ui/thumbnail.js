import { t as trExplorer } from '../locales/index.js';
import { thumbnailType } from '../thumbnail-types.js';
import { disks } from './workspace.js';
import { mediaIcon } from './media-controls.js';

const { createElement: h, useEffect, useRef, useState } = react;
const pending = new Set();
const shortcuts = new Set();
let running = 0;
let warming = false;

// Visible shortcuts warm a single small still at a time, behind the file grid.
// Hover never starts a decoder or waits for a new seek.
function startNext() {
  while (running < 3) {
    const queue = pending.size ? pending : shortcuts;
    if (!queue.size || (queue === shortcuts && warming)) return;
    const next = queue.values().next().value;
    queue.delete(next);
    if (queue === shortcuts) warming = true;
    running++;
    void next().finally(() => {
      if (queue === shortcuts) warming = false;
      running--;
      startNext();
    });
  }
}

function waitForFrame(media, event, signal) {
  return new Promise((resolve, reject) => {
    const handlers = new AbortController();
    function settle(error) {
      handlers.abort();
      signal.removeEventListener('abort', cancel);
      if (error) reject(error);
      else resolve();
    }
    function cancel() { settle(signal.reason); }
    if (signal.aborted) { cancel(); return; }
    const options = { once: true, signal: handlers.signal };
    signal.addEventListener('abort', cancel, { once: true });
    media.addEventListener(event, () => settle(), options);
    media.addEventListener('error', () => settle(new Error(trExplorer('ui.cannotDecodeThumbnail'))), options);
  });
}

export async function makeThumbnail(path, type, signal, root, poster = false, beforeDraw, onSourceSize) {
  const { url } = await disks.thumbnail(path, signal, root);
  signal.throwIfAborted();
  const video = type.startsWith('video/');
  const media = document.createElement(video ? 'video' : 'img');
  if (video) { media.preload = 'auto'; media.muted = true; }
  try {
    const firstFrame = waitForFrame(media, video ? 'loadeddata' : 'load', signal);
    media.src = url;
    await firstFrame;
    if (video && !poster && Number.isFinite(media.duration) && media.duration > 0.2) {
      const seeked = waitForFrame(media, 'seeked', signal);
      media.currentTime = Math.min(0.7, media.duration * 0.12);
      await seeked;
    }
    await beforeDraw?.();
    signal.throwIfAborted();
    const width = video ? media.videoWidth : media.naturalWidth;
    const height = video ? media.videoHeight : media.naturalHeight;
    if (!width || !height) throw new Error(trExplorer('ui.emptyThumbnail'));
    onSourceSize?.(width, height);
    const [maxWidth, maxHeight] = poster ? [640, 360] : [192, 136];
    const scale = Math.min(maxWidth / width, maxHeight / height, poster ? 1 : Infinity);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(media, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.85);
  } finally {
    media.removeAttribute('src');
    if (video) media.load();
  }
}

export function Thumbnail({ path, active, fallback, root, shortcut = false }) {
  const slot = useRef(null);
  const [result, setResult] = useState(null);
  const type = thumbnailType(path);
  const image = result?.path === path && result?.root === root ? result.image : null;
  useEffect(() => {
    const element = slot.current;
    if (!element || !active || !type || image) return;
    const queue = shortcut ? shortcuts : pending;
    let job;
    let failed = false;
    function cancel() {
      if (!job) return;
      queue.delete(job.run);
      job.controller.abort();
      job = undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { cancel(); return; }
      if (job || failed) return;
      const controller = new AbortController();
      const run = async () => {
        try {
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
          const image = await makeThumbnail(path, type, signal, root);
          if (!signal.aborted) setResult({ path, root, image });
        } catch {
          if (!controller.signal.aborted) failed = true;
        }
      };
      job = { controller, run };
      queue.add(run);
      startNext();
    }, { root: element.closest('.dwe-list'), rootMargin: '72px 0px' });
    // A closed sidebar removes the tile from layout, so it does not start
    // decoding hidden shortcuts. An already decoded still survives reopening.
    observer.observe(element);
    return () => { observer.disconnect(); cancel(); };
  }, [active, path, type, image, root, shortcut]);

  const video = type?.startsWith('video/');
  if (shortcut) return h('span', { ref: slot, className: 'dwe-shortcut-thumbnail', 'aria-hidden': true },
    image && h('span', { className: 'dwe-shortcut-tile' },
      h('img', { src: image, alt: '', draggable: false, decoding: 'async',
        onLoad: event => event.currentTarget.setAttribute('data-ready', '') }),
      video && h('span', { className: 'dwe-shortcut-video-mark' }, mediaIcon('thumbnailPlay', 10))));
  return h('span', { ref: slot, className: 'dwe-thumbnail', 'aria-hidden': true },
    image ? h('span', { className: 'dwe-thumbnail-frame', 'data-video': video || undefined },
      h('img', { src: image, alt: '', draggable: false }),
      video && h('span', { className: 'dwe-video-mark' }, mediaIcon('thumbnailPlay', 12))) : fallback);
}
