import { t as trExplorer, useExplorerLocale } from '../locales/index.js';
import { isOfficeSheet } from '../document-types.js';
import { usePreviewFileMenu } from './preview-file-menu.js';
import { localPath, pathName, underPath } from './navigation.js';
import { icon } from './interface-icon.js';
import { fileIcon } from './file-icon.js';
import { headerBackdrop, PreviewFileLabel } from './preview-tabs.js';
import { audioType } from '../audio-types.js';
import { thumbnailType } from '../thumbnail-types.js';
import { attachReader, retainReaderHome, observeReaderReady } from './reading-state.js';
import { PreviewExtensionButtons } from './extension-controls.js';
import { PreviewWindowButtons } from './preview-float-dock.js';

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

function useReaderReady(surface) {
  const subscribe = react.useCallback(listener => observeReaderReady(surface, listener), [surface]);
  return react.useSyncExternalStore(subscribe, () => Boolean(surface?.ready));
}

export function InlinePreviewLoadingCover({ file, surface }) {
  return h(PreviewLoadingCover, { file, ready: useReaderReady(surface) });
}

// Mount a cover only for readers that actually had to load in this presentation.
// A parked reader returning ready must never paint even a single placeholder frame.
function PreviewLoadingCover({ file, ready, sidebar }) {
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
  return h('div', { className: sidebar ? 'dwe-preview-loading-cover dwe-sidebar-loading-cover' : 'dwe-preview-loading-cover',
    'data-ready': ready || undefined,
    role: 'status', 'aria-hidden': ready || undefined, 'aria-label': trExplorer('ui.loadingPreview'),
    onTransitionEnd: event => {
      if (ready && event.target === event.currentTarget && event.propertyName === 'opacity') setPending(false);
    } }, fileIcon(file.name, 'file', 40));
}

export function FilePreviewTab({
  sessionId, address, paneId, stack, visible, reading = visible, floating, floatTitle, startPreviewDrag,
  surfaceFor, parkSurface, openFloat, returnInline, openLocal, send, renamed, preferences,
  minimizeSidebar, maximizeSidebar, closeSidebar, pinSidebar,
}) {
    useExplorerLocale();
  const item = stack.suspended ? undefined : stack.tabs.find(tab => tab.id === stack.active);
  const file = item?.file;
  const media = file && (audioType(file.name) || thumbnailType(file.name)?.startsWith('video/'));
  const surface = item && surfaceFor(item);
  const ready = useReaderReady(surface);
  const anchor = react.useRef(null);
  react.useLayoutEffect(() => {
    if (surface && floating && visible) return retainReaderHome(surface, anchor.current, parkSurface, true);
  }, [surface, floating, visible, parkSurface]);
  react.useLayoutEffect(() => {
    if (!surface || !reading) return;
    return attachReader(surface, anchor.current, true, parkSurface);
  }, [surface, reading, parkSurface]);
  const menu = usePreviewFileMenu(sessionId, { openLocal, send, renamed });
  function openPreferred(_file, _source, doubleClick = false) {
    switch (preferences.get().fileDoubleClick) {
      case 'native': return menu.openSystem(item);
      case 'reveal': return menu.reveal(item);
      case 'preview': return openFloat(doubleClick);
      case 'fullscreen': return maximizeSidebar(doubleClick);
      case 'shortcut': return pinSidebar();
    }
  }
  react.useEffect(() => {
    if (!floating || !floatTitle || !item) return;
    const contextMenu = event => menu.show(event, item);
    floatTitle.addEventListener('contextmenu', contextMenu);
    return () => floatTitle.removeEventListener('contextmenu', contextMenu);
  }, [floating, floatTitle, item, menu.show]);
  return h('section', {
    className: floating ? 'dwe dwe-preview dwe-preview-collection dwe-floating-preview' : 'dwe dwe-preview dwe-preview-collection',
    'aria-label': trExplorer('ui.filePreview'), 'data-dwe-preview-page': address,
    'data-dwe-preview-session': sessionId, 'data-dwe-preview-pane': paneId,
    'data-dwe-reader-ready': ready || undefined,
    'data-dwe-docked-preview': (!floating && visible) || undefined,
  },
  !floating && h('header', { className: 'dwe-preview-bar', 'data-dwe-sheet-header': isOfficeSheet(file?.name) || undefined,
    'data-dwe-media-header': Boolean(media) || undefined },
    headerBackdrop(),
    item && h(PreviewFileLabel, { key: item.id, item, canDragOut: Boolean(sessionId),
      onOpen: visible && sessionId ? openPreferred : undefined, startPreviewDrag, contextMenu: menu.show }),
    visible && stack.tabs.length > 0 && h('div', { className: 'dwe-preview-float-controls', role: 'group', 'aria-label': trExplorer('ui.previewWindowActions') },
      h(PreviewWindowButtons, { openSystem: item && (() => menu.openSystem(item)), minimize: minimizeSidebar, openFloat, returnInline, maximize: maximizeSidebar, close: closeSidebar }))),
  h('div', { className: 'dwe-preview-body' },
    h('div', { className: 'dwe-preview-anchor', ref: anchor, hidden: !file }),
    !file && h('p', { className: 'dwe-preview-hint dwe-preview-placeholder' }, trExplorer('ui.dropFilesToPreview')),
    menu.render,
    visible && h(PreviewExtensionButtons, { preferences, sessionId, file, mode: 'standalone' })),
  file && reading && h(PreviewLoadingCover, {
    key: item.id, file, sidebar: !floating, ready,
  }));
}

export function FilePreviewTitle({ file }) {
    useExplorerLocale();
  return h('span', { 'data-dwe-preview-window-title': '', 'data-dwe-audio-title': audioType(file?.name) || undefined,
    title: file?.name },
    file ? fileIcon(file.name) : icon('preview', 16), h('span', null, file?.name ?? trExplorer('ui.filePreview')));
}
