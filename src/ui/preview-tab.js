import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { usePreviewFileMenu } from './preview-file-menu.js';
import { localPath, pathName, underPath } from './navigation.js';
import { icon } from './interface-icon.js';
import { fileIcon } from './file-icon.js';
import { audioType } from '../audio-types.js';
import { attachReader } from './reading-state.js';
import { PreviewExtensionButtons } from './extension-controls.js';

const prefix = 'dsh-resource://workspace-explorer/preview/';
const h = react.createElement;

export function readLegacyPreviewAddress(address) {
  if (!address?.startsWith(prefix)) return;
  const segments = address.slice(prefix.length).split('/');
  if (segments.length !== 2) return;
  try {
    const absolute = localPath(decodeURIComponent(segments[0]));
    const root = segments[1] ? localPath(decodeURIComponent(segments[1])) : null;
    const name = pathName(absolute);
    if (!name || (segments[1] && !underPath(absolute, root))) return;
    return { root, absolute, name };
  } catch { return; }
}

// Mount a cover only for readers that actually had to load in this presentation.
// A parked reader returning ready must never paint even a single placeholder frame.
function PreviewLoadingCover({ file, ready }) {
  const [pending, setPending] = react.useState(!ready);
  react.useLayoutEffect(() => {
    if (!ready) {
      setPending(true);
      return;
    }
    // Reduced motion and a disconnected pane need not fire transitionend.
    if (!pending) return;
    const timer = setTimeout(() => setPending(false), 230);
    return () => clearTimeout(timer);
  }, [ready, pending]);
  if (ready && !pending) return null;
  return h('div', { className: 'dwe-preview-loading-cover',
    'data-ready': ready || undefined,
    role: 'status', 'aria-hidden': ready || undefined, 'aria-label': trExplorer('ui.loadingPreview'),
    onTransitionEnd: event => {
      if (ready && event.target === event.currentTarget && event.propertyName === 'opacity') setPending(false);
    } }, fileIcon(file.name, 'file', 40));
}

export function FilePreviewTab({
  sessionId, address, paneId, stack, ready, visible, reading = visible, floatTitle,
  surfaceFor, parkSurface, openLocal, openNative, send, renamed, preferences,
}) {
    useExplorerLocale();
  const item = stack.suspended ? undefined : stack.tabs.find(tab => tab.id === stack.active);
  const file = item?.file;
  const surface = item && surfaceFor(item);
  const anchor = react.useRef(null);
  react.useLayoutEffect(() => {
    if (!surface || !reading) return;
    return attachReader(surface, anchor.current, true, parkSurface);
  }, [surface, reading, parkSurface]);
  const menu = usePreviewFileMenu(sessionId, { openLocal, openNative, send, renamed });
  react.useEffect(() => {
    if (!floatTitle || !item) return;
    const contextMenu = event => menu.show(event, item);
    floatTitle.addEventListener('contextmenu', contextMenu);
    return () => floatTitle.removeEventListener('contextmenu', contextMenu);
  }, [floatTitle, item, menu.show]);
  return h('section', {
    className: 'dwe dwe-preview dwe-preview-collection dwe-floating-preview',
    'aria-label': trExplorer('ui.filePreview'), 'data-dwe-preview-page': address,
    'data-dwe-preview-session': sessionId, 'data-dwe-preview-pane': paneId,
    'data-dwe-reader-ready': ready || undefined,
  },
  h('div', { className: 'dwe-preview-body' },
    h('div', { className: 'dwe-preview-anchor', ref: anchor, hidden: !file }),
    !file && h('p', { className: 'dwe-preview-hint dwe-preview-placeholder' }, trExplorer('ui.dropFilesToPreview')),
    menu.render,
    visible && h(PreviewExtensionButtons, { preferences, sessionId, file, mode: 'standalone' })),
  file && reading && h(PreviewLoadingCover, {
    key: item.id, file, ready,
  }));
}

export function FilePreviewTitle({ file }) {
    useExplorerLocale();
  return h('span', { 'data-dwe-preview-window-title': '', 'data-dwe-audio-title': audioType(file?.name) || undefined,
    title: file?.name },
    file ? fileIcon(file.name) : icon('preview', 16), h('span', null, file?.name ?? trExplorer('ui.filePreview')));
}
