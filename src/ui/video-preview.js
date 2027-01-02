import { t as trExplorer } from '../locales/index.js';
import { makeThumbnail } from './thumbnail.js';
import { mediaButton, timeLabel } from './media-controls.js';
import { bufferMediaSource, mediaCanSeek, openMediaSource, releaseMediaSource } from './media-source.js';

const { createElement: h, useCallback, useEffect, useRef, useState } = react;

function clock(seconds) {
  return timeLabel(seconds).padStart(5, '0');
}

function VideoPlaybackBar({ playback, seek, play, muted, toggleMute }) {
  const [tip, setTip] = useState(null);
  const { current, duration, playing, ended, buffered } = playback;
  const length = Number.isFinite(duration) ? duration : 0;
  const ratio = length ? current / length : 0;
  const toggle = playing ? 'pause' : ended ? 'replay' : 'play';
  const label = playing ? trExplorer('ui.pause') : ended ? trExplorer('ui.replay') : trExplorer('ui.play');
  const time = clock(current) + ' / ' + clock(length);
  function point(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setTip(Math.max(0, Math.min(1, (event.clientX - rect.left - 5.5) / Math.max(1, rect.width - 11))));
  }
  return h(react.Fragment, null,
    mediaButton(toggle, label, play, 'dwe-video-start'),
    h('div', { className: 'dwe-video-dock' },
      h('div', { className: 'dwe-video-track' },
        h('input', {
          type: 'range', min: 0, max: length, step: 'any', value: current, disabled: !length,
          'aria-label': trExplorer('ui.playbackPosition'), 'aria-valuetext': time,
          style: { '--played': ratio * 100 + '%', '--buffered': (length ? buffered / length * 100 : 0) + '%' },
          onPointerDown: point, onPointerMove: point, onPointerLeave: () => setTip(null),
          onPointerUp: () => setTip(null), onPointerCancel: () => setTip(null),
          onChange: event => seek(Number(event.currentTarget.value)),
        }),
        tip !== null && length > 0 && h('span', { style: { left: 'clamp(3em,' + tip * 100 + '%,100% - 3em)' } }, clock(tip * length))),
      h('div', { className: 'dwe-video-control-row' },
        mediaButton(toggle, label, play, 'dwe-video-toggle'),
        h('span', null, time),
        mediaButton(muted ? 'muted' : 'sound', muted ? trExplorer('ui.unmute') : trExplorer('ui.mute'), toggleMute, 'dwe-video-toggle'))));
}

export function VideoPreview({ file, root, mime, onConfirm, beforePresent, onReady, onMediaSize }) {
  const player = useRef(null);
  const restorePlayback = useRef(null);
  const pendingSeek = useRef(null);
  const [started, setStarted] = useState(false);
  const [poster, setPoster] = useState(null);
  const [source, setSource] = useState(null);
  const [useBuffer, setUseBuffer] = useState(false);
  const [muted, setMuted] = useState(false);
  const [aspect, setAspect] = useState(16 / 9);
  const [playback, setPlayback] = useState({ current: 0, buffered: 0, duration: 0, playing: false, ended: false });
  const idleTimer = useRef(null);
  const [idle, setIdle] = useState(false);
  const showControls = useCallback(event => {
    clearTimeout(idleTimer.current);
    setIdle(false);
    if (playback.playing && !event?.buttons) idleTimer.current = setTimeout(() => setIdle(true), 1000);
  }, [playback.playing]);
  useEffect(() => {
    showControls();
    return () => clearTimeout(idleTimer.current);
  }, [showControls]);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const fit = useCallback((width, height) => {
    if (!width || !height) return;
    setAspect(width / height);
    onMediaSize?.(width, height);
  }, [onMediaSize]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]);
    void makeThumbnail(file.absolute, mime, signal, root, true, beforePresent, (width, height, duration) => {
      if (!player.current?.videoWidth) {
        fit(width, height);
        setPlayback(previous => ({ ...previous, duration }));
      }
    }).then(image => {
      if (!signal.aborted) setPoster(image);
    }).catch(async () => {
      await beforePresent?.();
      if (!controller.signal.aborted) onReady?.();
    });
    return () => controller.abort();
  }, [file.absolute, root, mime, beforePresent, onReady, fit]);

  useEffect(() => {
    if (!started) return;
    const controller = new AbortController();
    let opened;
    const open = useBuffer
      ? bufferMediaSource(restorePlayback.current?.url, file.absolute, mime, controller.signal, root)
      : openMediaSource(file.absolute, mime, controller.signal, root);
    void open.then(result => {
      if (controller.signal.aborted) { releaseMediaSource(result); return; }
      opened = result;
      setSource(result);
    }, () => {
      if (controller.signal.aborted) return;
      restorePlayback.current = null;
      setFailed(true);
    });
    return () => { controller.abort(); releaseMediaSource(opened); };
  }, [file.absolute, mime, root, started, useBuffer]);

  function recover(video, current, playing) {
    restorePlayback.current = { current, playing, url: source?.url };
    video.pause();
    setUseBuffer(true);
  }

  function mediaError(event) {
    if (!useBuffer && !source?.url.startsWith('blob:')) {
      const video = event.currentTarget;
      recover(video, video.currentTime, !ready || playback.playing);
    } else if (source?.url.startsWith('blob:')) {
      restorePlayback.current = null;
      setFailed(true);
    }
  }

  function sync(event) {
    const video = event.currentTarget;
    if (restorePlayback.current) return;
    let buffered = 0;
    for (let i = 0; i < video.buffered.length; i++) {
      if (video.buffered.start(i) <= video.currentTime) buffered = video.buffered.end(i);
    }
    setPlayback({
      buffered, current: pendingSeek.current ?? video.currentTime, duration: video.duration,
      playing: !video.paused && !video.ended, ended: video.ended,
    });
  }

  function loadedMetadata(event) {
    const video = event.currentTarget;
    fit(video.videoWidth, video.videoHeight);
    const restore = restorePlayback.current;
    if (restore && useBuffer && source?.url.startsWith('blob:')) {
      restorePlayback.current = null;
      video.currentTime = Math.min(restore.current, video.duration);
      if (restore.playing) void video.play().catch(() => {});
    }
    if (pendingSeek.current !== null) {
      const time = pendingSeek.current;
      pendingSeek.current = null;
      seek(time);
    }
    sync(event);
  }

  function seek(time) {
    const video = player.current;
    if (!Number.isFinite(time)) return;
    if (!video || !Number.isFinite(video.duration)) {
      pendingSeek.current = time;
      setPlayback(previous => ({ ...previous, current: time }));
      if (!started) play();
      return;
    }
    const current = Math.max(0, Math.min(time, video.duration));
    const restore = restorePlayback.current;
    if (restore) restore.current = current;
    else if (!useBuffer && !source?.url.startsWith('blob:') && !mediaCanSeek(video, current)) {
      recover(video, current, !ready || (!video.paused && !video.ended));
    } else video.currentTime = current;
    setPlayback(previous => ({ ...previous, current, ended: current === video.duration && previous.ended }));
  }

  function play() {
    if (!started) {
      setStarted(true);
      onConfirm?.();
      return;
    }
    const video = player.current;
    if (!video) return;
    if (restorePlayback.current) {
      const restore = restorePlayback.current;
      restore.playing = !restore.playing;
      setPlayback(previous => ({ ...previous, playing: restore.playing }));
      return;
    }
    if (!video.paused && !video.ended) video.pause();
    else {
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => {});
    }
  }

  const message = failed ? trExplorer('ui.cannotPreviewThisVideo')
    : restorePlayback.current && ready ? trExplorer('ui.seeking') : started && !ready ? trExplorer('ui.loadingVideo') : null;
  return h('div', { className: 'dwe-video-viewport', 'aria-label': trExplorer('ui.videoPreview'), style: { '--dwe-video-aspect': aspect } },
    h('div', {
      className: 'dwe-video-stage', 'data-playing': playback.playing || undefined, 'data-idle': idle || undefined,
      onPointerEnter: showControls, onPointerMove: showControls, onPointerDown: showControls,
      onPointerUp: showControls, onPointerCancel: showControls, onKeyDown: showControls,
      onClick: event => {
        if (!failed && !event.target.closest('button, input')) play();
      },
    },
      poster && !ready && h('img', { className: 'dwe-video-frame', src: poster, alt: '', draggable: false,
        onLoad: onReady, onError: onReady }),
      source && h('video', {
        ref: player, className: 'dwe-video-frame', src: source.url, playsInline: true, muted, onProgress: sync, autoPlay: !useBuffer,
        'data-ready': ready || undefined,
        onResize: event => fit(event.currentTarget.videoWidth, event.currentTarget.videoHeight),
        onLoadedMetadata: loadedMetadata, onDurationChange: sync, onTimeUpdate: sync, onSeeked: sync,
        onPlay: sync, onPause: sync, onEnded: sync,
        onLoadedData: () => setReady(true), onError: mediaError,
      }),
      !failed && h(VideoPlaybackBar, { playback, seek, play, muted, toggleMute: () => setMuted(value => !value) }),
      message && h('span', { className: 'dwe-video-message', role: 'status' }, message)));
}
