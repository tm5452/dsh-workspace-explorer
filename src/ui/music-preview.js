import { t as trExplorer } from '../locales/index.js';
import { MediaProgress, mediaButton } from './media-controls.js';
import { icon } from './interface-icon.js';
import {
  emptyMusicProgress, leaveMusicPreview, musicProgress, musicSnapshot, releaseTrack,
  primeMusic, retainTrack, seekMusic, subscribeMusic, subscribeMusicProgress, toggleMusic, trackKey,
} from './music-player.js';

const { createElement: h, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } = react;

function useMusicMotion(target, active) {
  useEffect(() => {
    if (!active) return;
    const element = target.current;
    let inView = false;

    function update() {
      element.toggleAttribute('data-dwe-motion', inView && !document.hidden);
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(element.parentElement);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      element.removeAttribute('data-dwe-motion');
    };
  }, [target, active]);
}

function Cover({ track, playing, children }) {
  const artwork = useRef(null);
  useMusicMotion(artwork, playing);
  return h('div', { className: 'dwe-music-cover', 'data-playing': playing || undefined },
    h('span', { ref: artwork, className: 'dwe-music-artwork', 'aria-hidden': true },
      track?.cover ? h('img', { src: track.cover, alt: '', draggable: false }) : icon('music-default-cover', 85)),
    children);
}

function MusicTitle({ title, playing }) {
  const container = useRef(null);
  const text = useRef(null);
  const track = useRef(null);
  const [scrollDuration, setScrollDuration] = useState(0);
  useLayoutEffect(() => {
    const element = container.current;
    function measure() {
      const width = Math.ceil(text.current.getBoundingClientRect().width);
      const gap = Number.parseFloat(getComputedStyle(text.current).fontSize) * 1.25;
      setScrollDuration(width > element.clientWidth + 1 ? (width + gap) / 34 : 0);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [title]);
  const scrolling = playing && scrollDuration > 0;
  useMusicMotion(track, scrolling);
  return h('div', { ref: container, className: 'dwe-music-title', title, 'data-scrolling': scrolling || undefined },
    h('span', { ref: track, className: 'dwe-music-title-track', style: { '--dwe-marquee-duration': scrollDuration + 's' } },
      h('span', { ref: text }, title),
      scrolling && h('span', { 'aria-hidden': true }, title)));
}

const subscribeInactive = () => () => {};
const inactiveProgress = () => emptyMusicProgress;

function MusicProgress({ track, active }) {
  const progress = useSyncExternalStore(
    active ? subscribeMusicProgress : subscribeInactive,
    active ? musicProgress : inactiveProgress,
  );
  return h(MediaProgress, { ...progress, seek: time => seekMusic(track, time) });
}

function MusicDetails({ track, file, active, playing }) {
  return h('div', { className: 'dwe-music-details' },
    h(MusicTitle, { title: track?.title ?? file.name, playing }),
    h('div', { className: 'dwe-music-artist', title: track?.artist },
      track?.artist ? 'By ' + track.artist : trExplorer('ui.unknownArtist')),
    h(MusicProgress, { track, active }));
}

function playButton(track, playing) {
  return mediaButton(playing ? 'musicPause' : 'musicPlay', playing ? trExplorer('ui.pause') : trExplorer('ui.play'),
    () => toggleMusic(track), playing ? 'dwe-music-play dwe-music-pause' : 'dwe-music-play', !track?.url || track.failed);
}

function MusicCard({ track, file, active, playing }) {
  const cardRef = useRef(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    const viewport = card.parentElement;
    const cover = card.querySelector('.dwe-music-cover');
    const details = card.querySelector('.dwe-music-details');
    const parts = [cover, details];
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    let animations = [];

    function fit(animate) {
      const coverSize = card.clientWidth * .3003;
      const needed = coverSize + details.offsetHeight + parseFloat(getComputedStyle(card).gap);
      const style = getComputedStyle(viewport);
      const available = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const horizontal = available <= needed;
      if (horizontal === card.hasAttribute('data-horizontal')) return;
      const first = animate && motion.matches && !document.documentElement.hasAttribute('data-dwe-motion-off')
        ? parts.map(part => part.getBoundingClientRect()) : null;
      for (const animation of animations) animation.cancel();
      card.toggleAttribute('data-horizontal', horizontal);
      animations = first ? parts.map((part, index) => {
        const end = part.getBoundingClientRect();
        const dx = first[index].left - end.left;
        const dy = first[index].top - end.top;
        return part.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' },
          { transform: 'translate(0px, 0px)' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.3,1)' });
      }) : [];
    }

    const observer = new ResizeObserver(() => fit(true));
    observer.observe(viewport);
    observer.observe(details);
    fit(false);
    return () => {
      observer.disconnect();
      for (const animation of animations) animation.cancel();
    };
  }, []);

  return h('div', { ref: cardRef, className: 'dwe-music-card' },
    h(Cover, { track, playing }, playButton(track, playing)),
    h(MusicDetails, { track, file, active, playing }),
    track?.failed && h('span', { className: 'dwe-music-error', role: 'status' }, trExplorer('ui.cannotPreviewAudio')));
}

export function MusicPreview({ file, root, mime, beforePresent, onReady }) {
  const [loaded, setLoaded] = useState(null);
  const state = useSyncExternalStore(subscribeMusic, musicSnapshot);
  const key = trackKey(file);
  const track = loaded?.key === key ? loaded : null;
  const playback = state.track?.key === key ? state : null;

  useEffect(() => {
    const entry = retainTrack(file, root, mime);
    let active = true;
    void entry.load.then(async () => {
      await beforePresent?.();
      if (!active) return;
      setLoaded(entry);
      primeMusic(entry);
    });
    return () => {
      active = false;
      releaseTrack(entry);
      leaveMusicPreview(entry);
    };
  }, [key, mime, root, beforePresent]);

  useEffect(() => {
    if (track) onReady?.();
  }, [track, onReady]);

  return h('div', { className: 'dwe-music-viewport' },
    h(MusicCard, { track, file, active: Boolean(playback), playing: playback?.playing }));
}
