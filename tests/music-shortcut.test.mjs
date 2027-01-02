import assert from 'node:assert/strict';
import test from 'node:test';
import { disks } from '../src/ui/workspace.js';
import {
  leaveMusicPreview, musicProgress, musicSnapshot, primeMusic, releaseTrack, retainTrack,
  seekMusic, stopMusic, subscribeMusicProgress, toggleMusic, toggleShortcutMusic, trackKey, watchMusicShortcut,
} from '../src/ui/music-player.js';

const root = '/songs';
const mime = 'audio/wav';
const a = { name: 'first.wav', absolute: '/songs/first.wav' };
const b = { name: 'second.wav', absolute: '/songs/second.wav' };
const toggle = file => toggleShortcutMusic(file, root, mime);
const watch = file => watchMusicShortcut(trackKey(file));
let player;
globalThis.Audio = class extends EventTarget {
  constructor() { super(); player = this; }
  currentTime = 0;
  duration = 100;
  paused = true;
  ended = false;
  async play() { this.paused = false; this.ended = false; this.dispatchEvent(new Event('play')); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  removeAttribute() { this.src = ''; }
  load() { this.currentTime = 0; this.ended = false; }
};
test.afterEach(stopMusic);

test('shortcut is lazy, shares reader progress and keeps playback after reader disposal', async () => {
  const reads = [];
  disks.readBytes = async (path, signal, base) => { reads.push([path, base]); return new Uint8Array(44); };
  const close = watch(a);
  assert.equal(reads.length, 0);
  await toggle(a);
  const reader = retainTrack(a, root, mime);
  await reader.load;
  primeMusic(reader);
  assert.equal(musicSnapshot().track, reader);
  assert.equal(musicSnapshot().playing, true);
  seekMusic(reader, 46);
  await toggle(a);
  assert.equal(musicSnapshot().playing, false);
  assert.equal(musicProgress().current, 46);
  toggleMusic(reader);
  releaseTrack(reader);
  leaveMusicPreview(reader);
  await Promise.resolve();
  assert.equal(musicSnapshot().playing, true);
  assert.deepEqual(reads, [[a.absolute, root]]);
  player.ended = true;
  player.dispatchEvent(new Event('ended'));
  assert.equal(musicSnapshot().ended, true);
  assert.equal(musicSnapshot().playing, false);
  close();
  await Promise.resolve();
  assert.equal(musicSnapshot().track, null);
  assert.equal(reader.controller.signal.aborted, true);
});

test('a superseded or cancelled read cannot start after a later song', async () => {
  let finish, signal;
  disks.readBytes = (path, abort) => path === a.absolute
    ? new Promise(resolve => { finish = resolve; signal = abort; }) : new Uint8Array(44);
  const closeA = watch(a), closeB = watch(b);
  for (const cancel of [() => toggle(a), () => toggle(b), () => closeA()]) {
    const pending = toggle(a);
    assert.equal(musicSnapshot().loadingKey, trackKey(a));
    await cancel();
    assert.ok(signal.aborted);
    finish(new Uint8Array(44));
    await pending;
    assert.equal(musicSnapshot().loadingKey, null);
    assert.notEqual(musicSnapshot().track?.key, trackKey(a));
  }
  assert.equal(musicSnapshot().track.key, trackKey(b));
  assert.ok(musicSnapshot().playing);
  closeB();
  await Promise.resolve();
  assert.equal(musicSnapshot().track, null);
});

test('shortcut retries a failed reader in place and closing it respects an open preview', async () => {
  disks.readBytes = disks.playback = async () => { throw Error('offline'); };
  const close = watch(a);
  const reader = retainTrack(a, root, mime);
  await reader.load;
  assert.ok(reader.failed);
  disks.readBytes = async () => new Uint8Array(44);
  await toggle(a);
  close();
  await Promise.resolve();
  assert.equal(musicSnapshot().track, reader);
  assert.ok(musicSnapshot().playing);
  releaseTrack(reader);
  leaveMusicPreview(reader);
  await Promise.resolve();
  assert.equal(musicSnapshot().track, null);
});

test('a stream with unknown duration still reports elapsed time and seeks within available data', async () => {
  disks.readBytes = async () => new Uint8Array(44);
  await toggle(a);
  const track = musicSnapshot().track;
  player.duration = Infinity;
  player.currentTime = 8;
  player.dispatchEvent(new Event('durationchange'));
  assert.deepEqual(musicProgress(), { current: 8, duration: 0 });
  player.buffered = { length: 1, end: () => 65 };
  player.dispatchEvent(new Event('progress'));
  assert.equal(musicProgress().duration, 65);
  seekMusic(track, 43);
  assert.equal(player.currentTime, 43);
  player.seekable = { length: 1, end: () => 93 };
  player.dispatchEvent(new Event('canplay'));
  assert.equal(musicProgress().duration, 93);
  player.duration = 100;
  player.dispatchEvent(new Event('durationchange'));
  assert.deepEqual(musicProgress(), { current: 43, duration: 100 });
  player.seekable = player.buffered = undefined;
});

test('a subscribed preview tracks playback even without timeupdate', async () => {
  disks.readBytes = async () => new Uint8Array(44);
  await toggle(a);
  const unsubscribe = subscribeMusicProgress(() => {});
  try {
    player.currentTime = 12;
    await new Promise(resolve => setTimeout(resolve, 550));
    assert.equal(musicProgress().current, 12);
  } finally { unsubscribe(); }
});
