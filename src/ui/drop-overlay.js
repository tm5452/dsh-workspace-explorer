import { t as trExplorer } from '../locales/index.js';
// Keep the hit rectangle stationary. Only the inner card scales on entry.
export function createDropHint(frame) {
  const area = document.createElement('div');
  area.className = 'dwe-drop-area';
  const card = document.createElement('div');
  card.className = 'dwe-drop-card';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 16 16');
  for (const [x, y, width, height, radius, fill] of [
    [0.75, 1.25, 14.5, 13.5, 3.25, 'none'],
    [3, 3.5, 10, 9, 1.6, 'currentColor'],
  ]) {
    const box = document.createElementNS(icon.namespaceURI, 'rect');
    for (const [name, value] of Object.entries({ x, y, width, height, rx: radius, fill })) box.setAttribute(name, value);
    if (fill === 'none') box.setAttribute('stroke', 'currentColor');
    icon.append(box);
  }
  const caption = document.createElement('span');
  card.append(icon, caption);
  area.append(card);
  frame.append(area);
  frame.setAttribute('aria-hidden', 'true');
  function hide() { frame.remove(); }
  return {
    show(label, active, container = document.body, covered = false) {
      if (caption.textContent !== label) caption.textContent = label;
      if (area.hidden !== covered) area.hidden = covered;
      area.toggleAttribute('data-dwe-drop-active', !covered && active);
      if (frame.parentNode !== container) container.append(frame);
    },
    hide,
    dispose: hide,
  };
}

const labels = {
  get conversation() { return trExplorer('ui.referenceInChat'); },
  get tabs() { return trExplorer('ui.openFolderInNewTab'); },
  get shortcut() { return trExplorer('ui.openInThisPane'); },
};

export function createDropFrame(kind) {
  const frame = document.createElement('div');
  frame.className = 'dwe-path-drop-frame';
  frame.dataset.dropFrame = kind;
  const overlay = createDropHint(frame);

  return {
    show({ left, top, right, bottom, container, chatGutter = 0 }, active) {
      if (kind === 'conversation') frame.style.setProperty?.('--dwe-chat-gutter', chatGutter + 'px');
      frame.style.inset = [top, innerWidth - right, innerHeight - bottom, left].map(edge => Math.max(0, edge) + 'px').join(' ');
      overlay.show(labels[kind], active, container);
    },
    hide: overlay.hide,
    dispose: overlay.dispose,
  };
}

export function createSidebarDropOverlay() {
  const frame = document.createElement('div');
  frame.className = 'dwe-conversation-drop';
  const visibility = createDropHint(frame);
  let bounds;

  function contains(x, y) {
    if (!frame.isConnected) return false;
    const { left, right, top, bottom } = bounds ??= frame.getBoundingClientRect();
    return x >= left && x < right && y >= top && y < bottom;
  }

  return {
    layout(fallback, lower) {
      const rightbar = document.querySelector('[data-rightbar-col]');
      const center = rightbar?.previousElementSibling ?? fallback;
      const centerBounds = center.getBoundingClientRect();
      const left = Math.max(0, centerBounds.left);
      const right = rightbar?.getBoundingClientRect();
      const panel = [...(rightbar?.querySelectorAll?.('[data-sidebar-right-panel][data-sidebar-right-open]') ?? [])]
        .find(node => !node.closest('[hidden], [inert], [aria-hidden="true"]'));
      const box = (lower ?? panel)?.getBoundingClientRect();
      const visible = box?.width && box.height;
      const inset = visible && !lower ? Number.parseFloat(getComputedStyle(panel).paddingLeft) || 0 : 0;
      const fallbackLeft = right?.width && right.left > left ? right.left : (left + innerWidth) / 2;
      frame.style.top = Math.max(0, visible ? box.top : centerBounds.top) + 'px';
      frame.style.left = (visible ? box.left + inset : fallbackLeft) + 'px';
      frame.style.right = (visible ? Math.max(0, innerWidth - box.right) : 0) + 'px';
      frame.style.bottom = (visible ? Math.max(0, innerHeight - box.bottom) : 0) + 'px';
      frame.style.padding = visible ? '6px' : '';
      bounds = undefined;
    },
    show(x, y, { label = trExplorer('ui.dropHereToOpen'), covered = false } = {}) {
      // The sidebar can be closed, so measure the original frame after attaching it.
      if (!frame.isConnected) document.body.append(frame);
      const active = !covered && contains(x, y);
      visibility.show(label, active, document.body, covered);
      return active;
    },
    contains,
    hide() {
      bounds = undefined;
      visibility.hide();
    },
    dispose: visibility.dispose,
  };
}
