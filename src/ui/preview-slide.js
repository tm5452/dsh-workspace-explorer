// Animate only the boundary. The reader keeps its final dimensions and
// moves with the top edge of the bottom grid track, clipped by the explorer.
export function usePreviewSlide(open, reading, sessionId, enabled, root, mount, empty) {
  const previous = react.useRef();
  const motion = react.useRef();
  const [, refresh] = react.useState(0);
  const last = previous.current;
  const animate = enabled && reading && last?.reading && sessionId === last.sessionId &&
    !globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const leaving = !open && animate && (last.open || motion.current?.closing);
  const blank = leaving ? last.empty : empty;

  react.useLayoutEffect(() => {
    const node = root.current;
    const pane = mount.current;
    const prior = previous.current;
    previous.current = { open, reading, sessionId, empty: blank };
    const running = motion.current;
    if (running && animate && running.closing === !open) return;
    const start = running && pane ? Math.max(0, node.getBoundingClientRect().bottom - pane.getBoundingClientRect().top) : null;
    running?.stop();
    if (!animate || !pane?.animate || prior.open === open || !node.clientHeight) {
      if (leaving) refresh(n => n + 1);
      return;
    }
    const height = pane.offsetHeight;
    if (!height) {
      if (leaving) refresh(n => n + 1);
      return;
    }
    const from = start ?? (open ? 0 : height);
    const to = open ? height : 0;
    pane.style.height = height + 'px';
    pane.style.alignSelf = 'start';
    node.setAttribute('data-dwe-preview-slide', '');
    const rows = px => ({ gridTemplateRows: 'minmax(0px, 1fr) 0px ' + px + 'px' });
    const animation = node.animate([rows(from), rows(to)], {
      duration: Math.max(50, 180 * Math.min(1, Math.abs(to - from) / height)),
      easing: 'cubic-bezier(.22,.75,.28,1)', fill: 'both',
    });
    function stop() {
      animation.onfinish = null;
      animation.cancel();
      pane.style.height = '';
      pane.style.alignSelf = '';
      node.removeAttribute('data-dwe-preview-slide');
      motion.current = undefined;
    }
    motion.current = { closing: !open, stop };
    animation.onfinish = () => {
      if (open) stop();
      else {
        motion.current.closing = false;
        refresh(n => n + 1);
      }
    };
  });
  react.useLayoutEffect(() => () => motion.current?.stop(), []);
  return { visible: Boolean(open || leaving), blank };
}
