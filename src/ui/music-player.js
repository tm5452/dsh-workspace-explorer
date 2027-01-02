import { bufferMediaSource, mediaCanSeek, openMediaSource, releaseMediaSource } from './media-source.js';
import { readAudioTags } from './audio-tags.js';
import { pathKey } from './navigation.js';

const tracks = new Map();
const listeners = new Set();
const progressListeners = new Set();
const bufferedAudioLimit = 32 * 1024 ** 2;
export const emptyMusicProgress = { current: 0, duration: 0 };
let audio;
const shortcuts = new Map();
let pending;
let snapshot = { track: null, playing: false, failed: false, ended: false, loadingKey: null, errorKey: null };
let progress = emptyMusicProgress;
let lastProgressAt = -Infinity;
let progressTimer;

// Some desktop hosts stop sending timeupdate for detached audio elements.
// Poll only while playback has a visible progress consumer.
function watchProgress() {
  if (!snapshot.playing || !progressListeners.size) {
    clearInterval(progressTimer);
    progressTimer = undefined;
  } else if (progressTimer === undefined) {
    progressTimer = setInterval(() => syncProgress(false), 250);
  }
}

function publish(update) {
  if (Object.keys(update).every(key => snapshot[key] === update[key])) return;
  snapshot = { ...snapshot, ...update };
  watchProgress();
  for (const listener of listeners) listener();
}

export function subscribeMusic(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function musicSnapshot() { return snapshot; }

export function subscribeMusicProgress(listener) {
  progressListeners.add(listener);
  watchProgress();
  return () => {
    progressListeners.delete(listener);
    watchProgress();
  };
}

export function musicProgress() { return progress; }

function publishProgress(current, duration) {
  if (progress.current === current && progress.duration === duration) return;
  progress = { current, duration };
  for (const listener of progressListeners) listener();
}

async function previewArtwork(cover) {
  if (!cover) return;
  try {
    const image = await createImageBitmap(cover);
    try {
      const side = Math.min(image.width, image.height);
      const size = Math.min(256, side);
      if (image.width === size && image.height === size) return cover;
      const canvas = new OffscreenCanvas(size, size);
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2,
        side, side, 0, 0, size, size);
      return await canvas.convertToBlob({ type: 'image/webp', quality: .9 });
    } finally { image.close(); }
  } catch { return cover; }
}

export function trackKey(file) {
  return pathKey(file.absolute);
}

async function openAudioSource(file, mime, signal, root) {
  // Typical local tracks can use a single bounded read and a browser-local source.
  if (file.size === undefined || file.size <= bufferedAudioLimit) {
    try {
      return await openMediaSource(file.absolute, mime, signal, root, true);
    } catch { signal.throwIfAborted(); }
  }
  return openMediaSource(file.absolute, mime, signal, root);
}

export function retainTrack(file, root, mime) {
  const key = trackKey(file);
  const existing = tracks.get(key);
  if (existing) { existing.refs++; return existing; }
  const controller = new AbortController();
  const track = { key, file, controller, refs: 1, root, mime };
  tracks.set(key, track);
  loadTrack(track);
  return track;
}

function loadTrack(track) {
  const { file, root, mime, controller } = track;
  track.failed = false;
  track.load = openAudioSource(file, mime, controller.signal, root).then(async source => {
    const tags = await readAudioTags(source, mime, controller.signal).catch(() => ({}));
    if (controller.signal.aborted) { releaseMediaSource(source); return; }
    const cover = await previewArtwork(tags.cover);
    if (controller.signal.aborted) { releaseMediaSource(source); return; }
    Object.assign(track, {
      title: tags.title || file.name.replace(/\.[^.]+$/, ''), artist: tags.artist,
      cover: cover && URL.createObjectURL(cover),
      url: source.url,
    });
  }).catch(() => { if (!controller.signal.aborted) track.failed = true; });
}

export function releaseTrack(track) {
  if (--track.refs) return;
  tracks.delete(track.key);
  track.controller.abort();
  if (track.cover) URL.revokeObjectURL(track.cover);
  if (track.url) releaseMediaSource(track);
}

function audioLength() {
  if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
  // Local streams may report Infinity before metadata is available.
  // Expose only the portion we can actually reach until the duration settles.
  for (const ranges of [audio.seekable, audio.buffered]) {
    if (!ranges?.length) continue;
    const end = ranges.end(ranges.length - 1);
    if (Number.isFinite(end) && end > 0) return end;
  }
  return 0;
}

function syncProgress(force) {
  if (!snapshot.track || snapshot.track.pendingSeek !== undefined) return;
  const now = performance.now();
  if (!force && now - lastProgressAt < 200) return;
  lastProgressAt = now;
  publishProgress(audio.currentTime, audioLength());
}

function syncPlayback() {
  if (!snapshot.track) return;
  publish({ playing: !audio.paused && !audio.ended, ended: audio.ended, failed: Boolean(snapshot.track.failed) });
  syncProgress(true);
}

async function recoverPlayback() {
  const { track } = snapshot;
  if (!track || track.recovering) return;
  if (!track.url.startsWith('blob:')) {
    track.recovering = true;
    track.pendingSeek ??= progress.current;
    audio.pause();
    try {
      const source = await bufferMediaSource(track.url, track.file.absolute, track.mime, track.controller.signal, track.root);
      if (track.controller.signal.aborted) { releaseMediaSource(source); return; }
      track.url = source.url;
      if (snapshot.track === track) audio.src = track.url;
      else track.pendingSeek = undefined;
      return;
    } catch { if (track.controller.signal.aborted) return; }
    finally { track.recovering = false; }
  }
  track.pendingSeek = undefined;
  track.failed = true;
  if (snapshot.track === track) syncPlayback();
}

function player() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'metadata';
    for (const event of ['play', 'pause', 'ended']) {
      audio.addEventListener(event, syncPlayback);
    }
    audio.addEventListener('timeupdate', () => syncProgress(false));
    audio.addEventListener('loadedmetadata', () => {
      const { track } = snapshot;
      if (!track?.url.startsWith('blob:') || track.pendingSeek === undefined || audio.currentSrc !== track.url) return;
      const time = track.pendingSeek;
      track.pendingSeek = undefined;
      audio.currentTime = Math.min(audioLength() || time, time);
      if (track.playRequested) void audio.play().catch(() => {});
      syncPlayback();
    });
    for (const event of ['loadedmetadata', 'durationchange', 'canplay', 'progress']) {
      audio.addEventListener(event, () => syncProgress(true));
    }
    audio.addEventListener('seeked', syncPlayback);
    audio.addEventListener('error', recoverPlayback);
    audio.addEventListener('ended', () => { if (snapshot.track) snapshot.track.playRequested = false; });
  }
  return audio;
}

function cancelPending() {
  if (!pending) return;
  const { track } = pending;
  pending = undefined;
  releaseTrack(track);
  publish({ loadingKey: null });
}

export function stopMusic() {
  cancelPending();
  const { track } = snapshot;
  if (!track) { publish({ errorKey: null }); return; }
  track.playRequested = false;
  publish({ track: null, playing: false, failed: false, ended: false, errorKey: null });
  publishProgress(0, 0);
  lastProgressAt = -Infinity;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  releaseTrack(track);
}

function selectTrack(track) {
  if (snapshot.track === track) return;
  stopMusic();
  track.refs++;
  player().src = track.url;
  publish({ track });
}

export function primeMusic(track) {
  if (!pending && !snapshot.track && track.url && !track.failed) selectTrack(track);
}

export function toggleMusic(track) {
  if (!track?.url || track.failed) return;
  cancelPending();
  selectTrack(track);
  track.playRequested = track.recovering ? !track.playRequested : audio.paused;
  if (track.playRequested) {
    publish({ errorKey: null });
    void audio.play().catch(error => {
      if (snapshot.track === track && error?.name !== 'AbortError') {
        track.playRequested = false;
        publish({ playing: false, errorKey: track.key });
      }
    });
  } else audio.pause();
}

export function seekMusic(track, time) {
  if (track !== snapshot.track || !Number.isFinite(time)) return;
  const duration = track.pendingSeek !== undefined ? progress.duration : audioLength();
  if (!Number.isFinite(duration) || duration <= 0) return;
  const current = Math.min(duration, Math.max(0, time));
  if (track.pendingSeek !== undefined || (!track.url.startsWith('blob:') && !mediaCanSeek(audio, current))) {
    track.pendingSeek = current;
    publishProgress(current, duration);
    if (!track.url.startsWith('blob:')) void recoverPlayback();
    return;
  }
  audio.currentTime = current;
  syncProgress(true);
}

// A shortcut owns no media until it is used. Keep the current track alive
// while the last reader is parked, including after its idle timeout.
export function watchMusicShortcut(key) {
  shortcuts.set(key, (shortcuts.get(key) ?? 0) + 1);
  return () => {
    const remaining = shortcuts.get(key) - 1;
    if (remaining) { shortcuts.set(key, remaining); return; }
    shortcuts.delete(key);
    queueMicrotask(() => {
      if (shortcuts.has(key)) return;
      if (pending?.track.key === key) cancelPending();
      if (snapshot.errorKey === key) publish({ errorKey: null });
      if (snapshot.track?.key === key && snapshot.track.refs === 1) stopMusic();
    });
  };
}

export async function toggleShortcutMusic(file, root, mime) {
  const key = trackKey(file);
  const cancel = pending?.track.key === key;
  cancelPending();
  if (cancel) return;
  const track = retainTrack(file, root, mime);
  // A failed read may still be retained by a preview. Retry in place
  // so the reader and the shortcut keep the same track and reference count.
  if (track.failed && !track.url) loadTrack(track);
  if (track.failed && track.url) {
    track.failed = false;
    if (snapshot.track === track) {
      audio.src = track.url;
      publish({ failed: false });
    }
  }
  const request = { track };
  pending = request;
  if (!track.url) {
    publish({ loadingKey: key, errorKey: null });
    await track.load;
    // Another play, a second click or closing the shortcut supersedes this read.
    if (pending !== request) return;
  }
  pending = undefined;
  publish({ loadingKey: null });
  try {
    if (track.failed || !track.url) publish({ errorKey: key });
    else toggleMusic(track);
  } finally {
    releaseTrack(track);
  }
}

export function leaveMusicPreview(track) {
  // React may replace a view with another view of the same file in the same commit.
  queueMicrotask(() => {
    if (snapshot.track === track && !shortcuts.has(track.key) && track.refs === 1) stopMusic();
  });
}
