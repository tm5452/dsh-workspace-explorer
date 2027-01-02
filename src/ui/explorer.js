import { copyPathText } from '../browser-tools.js';
import { t as trExplorer, localText, useExplorerLocale, currentLanguage } from '../locales/index.js';
import { previewMotionMs } from './panel-styles.js';
import { previewActions } from './preview-actions.js';
import { isOfficeSheet } from '../document-types.js';
import { readPreviewRow, positionPreviewRow, watchPreviewRow, delayPreviewRow, retainPreviewClick } from './preview-row-position.js';
import { emptySelection, selectOne, selectEntries, pruneSelection, pasteDestination, affectedSearch, openSystemFile } from './file-commands.js';
import { usePreviewFileMenu } from './preview-file-menu.js';
import { joinPath, localPath, move, parentOf, pathKey, pathName, renamePath, resourceAddress, samePath, underPath, visit } from './navigation.js';
import { fileManagerLabel, isLinux, isMac, localHomeLabel, pathPlaceholder, selectionModifier, trashLabel } from './platform.js';
import { attachReader, observeStandalone, retainReaderHome } from './reading-state.js';
import { isPlaybackFile, movePreview } from './preview-surface.js';
import { formatSize } from './file-size.js';
import { disks } from './workspace.js';
import { useComposerDrop } from './composer-drop.js';
import { beginMarquee } from './marquee.js';
import { Thumbnail, setTileListActive } from './thumbnail.js';
import { DeleteDialog, FileMenu, RenameDialog } from './file-menu.js';
import { Favorites, toggleFavorite, useFavorites } from './favorites.js';
import { InlinePreviewLoadingCover } from './preview-tab.js';
import { headerBackdrop, PreviewFileLabel, watchPreviewLabel } from './preview-tabs.js';
import { icon } from './interface-icon.js';
import { fileIcon } from './file-icon.js';
import { audioType } from '../audio-types.js';
import { thumbnailType } from '../thumbnail-types.js';
import { releaseClosedPreview, confirmStackPreview, emptyPreviewStack, openInlinePreview, previewInScope, removeStackPreviews } from './preview-stack.js';
import { PreviewWindowButtons } from './preview-float-dock.js';
import { ExtensionButtons, folderExtensionContext, IconButton, PreviewExtensionButtons } from './extension-controls.js';
import { extensionAreas } from '../extensions/registry.js';

const { createElement: h, useEffect, useLayoutEffect, useRef, useState, useCallback, useSyncExternalStore } = react;
const modifiedTime = (() => {
  const cache = new Map();
  return () => {
    const lang = currentLanguage();
    if (!cache.has(lang)) cache.set(lang, new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' }));
    return cache.get(lang);
  };
})();
function formatModified(value) {
  if (!value) return trExplorer('preview.archive.mtimeUnknown');
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? trExplorer('preview.archive.mtimeUnknown') : modifiedTime().format(date);
}
const collator = (() => {
  const cache = new Map();
  return () => {
    const lang = currentLanguage();
    if (!cache.has(lang)) cache.set(lang, new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }));
    return cache.get(lang);
  };
})();

function tool(name, label, onClick, disabled = false, pressed, expanded) {
  return h(IconButton, { name: name === 'star' && pressed ? 'star-on' : name === 'preview' ? 'preview-pane' : name, label, onClick, disabled, pressed, expanded, toolId: name });
}

function compareEntries(a, b) {
  return Number(b.type === 'directory') - Number(a.type === 'directory') || collator().compare(a.name, b.name);
}

function compareModified(a, b) {
  const first = a.modifiedAt ?? -Infinity;
  const second = b.modifiedAt ?? -Infinity;
  return first === second ? 0 : second - first;
}

function canModify(entry) {
  return entry?.type === 'file' || entry?.type === 'directory';
}

function entryType(entry) {
  if (entry.type === 'drive') return trExplorer('ui.drive');
  if (entry.type === 'directory') return trExplorer('ui.folder');
  if (entry.type !== 'file') return trExplorer('ui.other');
  const dot = entry.name.lastIndexOf('.');
  return dot > 0 && dot < entry.name.length - 1 ? entry.name.slice(dot + 1).toUpperCase() + trExplorer('ui.file') : trExplorer('ui.file2');
}

function Breadcrumb({ path, navigate, dragFolder, showPathMenu, workspaceMode, root }) {
  const ref = useRef(null);
  const [expandedPath, expand] = useState(null);
  useLayoutEffect(() => {
    const node = ref.current;
    const end = () => Math.max(0, node.scrollWidth - node.clientWidth);
    let previousEnd = end();
    node.scrollLeft = previousEnd;
    const resize = new ResizeObserver(() => {
      const nextEnd = end();
      if (node.scrollLeft >= Math.min(previousEnd, nextEnd) - 1) node.scrollLeft = nextEnd;
      previousEnd = nextEnd;
    });
    resize.observe(node);
    return () => resize.disconnect();
  }, [path, root]);
  const crumbs = [];
  for (let item = path; item && !samePath(item, root); item = parentOf(item)) crumbs.unshift(item);
  const folded = crumbs.length > 3 && expandedPath !== path;
  const baseLabel = root ? pathName(root) : workspaceMode ? trExplorer('ui.workspaceUnavailable') : localText(localHomeLabel);
  return h('nav', {
    ref, className: 'dwe-path', 'aria-label': trExplorer('ui.currentFolderPath'), title: path ?? baseLabel,
  },
  h('button', {
    type: 'button', onClick: () => navigate(root), 'aria-current': crumbs.length === 0 ? 'location' : undefined,
    disabled: workspaceMode && !root,
    onContextMenu: root ? event => showPathMenu(event, root) : undefined,
    draggable: Boolean(root) && !isLinux, [isLinux ? 'onPointerDown' : 'onDragStart']: root ? event => dragFolder(event, root) : undefined,
  }, root ? fileIcon('', 'directory') : icon('drive'), baseLabel),
  folded && h('button', { type: 'button', 'aria-label': trExplorer('ui.expandPath'), title: crumbs.slice(0, -2).join('\n'),
    onClick: () => { expand(path); requestAnimationFrame(() => ref.current?.querySelector('.dwe-crumb button')?.focus()); } }, '…'),
  ...(folded ? crumbs.slice(-2) : crumbs).map(destination => h('span', { key: destination, className: 'dwe-crumb' },
    icon('chevron', 16),
    h('button', {
      type: 'button', onClick: () => navigate(destination), title: destination,
      onContextMenu: event => showPathMenu(event, destination),
      draggable: !isLinux, [isLinux ? 'onPointerDown' : 'onDragStart']: event => dragFolder(event, destination),
      'aria-current': destination === path ? 'location' : undefined,
    }, pathName(destination)))));
}

const firstPath = path => ({ paths: [path], index: 0 });

function readViewMode(key) {
  try { return localStorage.getItem(key) === 'grid' ? 'grid' : 'list'; } catch { return 'list'; }
}

const sortListeners = new Set();
const temporarySortModes = new Map();

function subscribeSortMode(listener) {
  sortListeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    sortListeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function readSortMode(key) {
  if (!key) return false;
  if (temporarySortModes.has(key)) return temporarySortModes.get(key);
  try { return localStorage.getItem(key) === 'modified'; } catch { return false; }
}

function changeSortMode(key, byModified) {
  try {
    if (byModified) localStorage.setItem(key, 'modified');
    else localStorage.removeItem(key);
    temporarySortModes.delete(key);
  } catch {
    temporarySortModes.set(key, byModified);
  }
  for (const listener of sortListeners) listener();
}

const splitMin = 0.16;
const splitMax = 0.86;
const clampSplit = ratio => Math.min(splitMax, Math.max(splitMin, ratio));
const splitPreference = 'dsh-workspace-explorer:preview-split';
function loadSplitRatio() {
  try {
    const saved = localStorage.getItem(splitPreference);
    if (saved?.trim() && Number.isFinite(Number(saved))) return clampSplit(Number(saved));
  } catch { /* Use the default if storage is unavailable. */ }
  return .64;
}

function PreviewDivider({ root, ratio, setRatio, audio }) {
  const bound = audio ? value => Math.min(1, Math.max(splitMin, value)) : clampSplit;
  const endDrag = useRef(null);
  const hoverTimer = useRef(null);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => {
    clearTimeout(hoverTimer.current);
    endDrag.current?.();
  }, []);
  return h('div', {
    className: 'dwe-divider', role: 'separator', tabIndex: 0,
    'aria-label': trExplorer('ui.resizePreviewPane'), 'aria-orientation': 'horizontal',
    'aria-valuemin': splitMin * 100, 'aria-valuemax': audio ? 100 : splitMax * 100,
    'aria-valuenow': Math.round(ratio * 100),
    'data-dwe-resize-ready': hovered || undefined,
    onPointerEnter: event => {
      if (event.pointerType === 'touch') return;
      clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => setHovered(true), 50);
    },
    onPointerLeave: () => {
      clearTimeout(hoverTimer.current);
      setHovered(false);
    },
    onPointerDown: event => {
      if (event.button !== 0 || endDrag.current) return;
      event.preventDefault();
      const dividerBounds = event.currentTarget.getBoundingClientRect();
      const browser = root.current;
      const bounds = browser?.getBoundingClientRect();
      browser?.setAttribute?.('data-dwe-divider-drag', '');
      const grabOffset = event.clientY - (dividerBounds.top + dividerBounds.height / 2);
      const pointer = event.pointerId;
      const lifetime = new AbortController();
      const options = { capture: true, signal: lifetime.signal };
      let pending, frame;
      function paint() {
        frame = 0;
        const ratio = pending;
        browser.style.setProperty('--dwe-upper', ratio * 100 + 'fr');
        browser.style.setProperty('--dwe-lower', (1 - ratio) * 100 + 'fr');
        browser.style.setProperty('--dwe-reader-share', String(1 - ratio));
      }
      function move(next) {
        if (next.pointerId !== pointer) return;
        if (!(next.buttons & 1)) { finish(); return; }
        if (!bounds?.height) return;
        pending = bound((next.clientY - bounds.top - grabOffset) / bounds.height);
        if (audio || !browser.style) setRatio(pending);
        else if (!frame) frame = requestAnimationFrame(paint);
      }
      function finish(next) {
        if (next?.pointerId !== undefined && next.pointerId !== pointer) return;
        lifetime.abort();
        endDrag.current = null;
        if (frame) cancelAnimationFrame(frame);
        if (!audio && pending != null && browser.style) {
          paint();
          setRatio(pending);
        }
        browser?.removeAttribute?.('data-dwe-divider-drag');
      }
      endDrag.current = finish;
      window.addEventListener('pointermove', move, options);
      window.addEventListener('pointerup', finish, options);
      window.addEventListener('pointercancel', finish, options);
      window.addEventListener('blur', finish, options);
    },
    onKeyDown: event => {
      if (event.key === 'ArrowUp') setRatio(value => bound(value - 0.05));
      else if (event.key === 'ArrowDown') setRatio(value => bound(value + 0.05));
      else if (event.key === 'Home') setRatio(splitMin);
      else if (event.key === 'End') setRatio(audio ? 1 : splitMax);
      else return;
      event.preventDefault();
      event.stopPropagation();
    },
  });
}

const noPanelSubscription = () => () => {};

export function Explorer({
  cwd, sessionId, reading = Boolean(sessionId), followWorkspace, saved, initialPath, initialWorkspaceRoot, favoritesDisplay,
  workspaceButtonDisplay, bindFileActions, getTarget, onPath, openLocal,
  openFolderTab, openFileTab,
  openPreviewFiles, refreshDirectories, updateRenamedPath, getInput,
  preferences, previewPane, panelStack, floatPreview, fullscreenPreview, onDoubleClickPreview, saveLayout,
  surfaceFor, parkSurface, bindInlinePreview, openInlinePreviewAs, subscribePreviewShortcuts, previewShortcutStatus, hasWindowReader, claimInlineMedia,
}) {
    useExplorerLocale();
  const showComputer = useSyncExternalStore(preferences.subscribe, () => preferences.get().showComputerButton);
  const showWorkspace = useSyncExternalStore(preferences.subscribe, () => preferences.get().showWorkspaceButton);
  const workspace = localPath(cwd);
  const [localHistory, setLocalHistory] = useState(() => saved.state?.localHistory
    ?? firstPath(initialPath === undefined ? workspace : initialPath));
  const [scoped, setScoped] = useState(() => {
    if (saved.state?.scoped !== undefined) return saved.state.scoped;
    return initialWorkspaceRoot ? { root: initialWorkspaceRoot, history: firstPath(initialPath ?? initialWorkspaceRoot) } : null;
  });
  const workspaceMode = scoped !== null;
  const root = scoped?.root ?? null;
  const history = scoped?.history ?? localHistory;
  const changeHistory = useCallback(change => {
    if (workspaceMode) setScoped(current => current && { ...current, history: change(current.history) });
    else setLocalHistory(change);
  }, [workspaceMode]);
  const [revision, setRevision] = useState(0);
  const [listing, setListing] = useState(null);
  const [directorySelection, setDirectorySelection] = useState(() => saved.state?.directorySelection ?? emptySelection);
  const [resultSelection, setResultSelection] = useState(emptySelection);
  const [newFolder, setNewFolder] = useState(null);
  const [failure, setFailure] = useState(null);
  const [limit, setLimit] = useState(saved.limit ?? 2000);
  const [returnPoint, setReturnPoint] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scopeChoice, setScopeChoice] = useState('workspace');
  const [pageSize, setPageSize] = useState(8);
  const [pageAnchor, setPageAnchor] = useState(0);
  const searchCursor = useRef(null);
  const [descending, setDescending] = useState(null);
  const searchField = useRef(null);
  const priorScroll = useRef(0);
  const [search, setSearch] = useState('');
  const term = searchOpen ? search.trim() : '';
  const selection = term ? resultSelection : directorySelection;
  const pendingScroll = useRef(null);

  const [previewStack, setPreviewStack] = useState(() => saved.state?.previewStack ?? emptyPreviewStack);
  const autoPreview = useSyncExternalStore(preferences.subscribe, () => preferences.get().autoPreview);
  const fullscreenVisit = useSyncExternalStore(panelStack?.subscribe ?? noPanelSubscription,
    () => panelStack && !getTarget?.()?.isFloating ? panelStack.fullscreen(sessionId) : null);
  const [resumedVisit, setResumedVisit] = useState(null);
  const snapshot = fullscreenVisit?.visible.get(previewPane);
  const dismissedOnEntry = Boolean(snapshot && resumedVisit !== fullscreenVisit &&
    (!autoPreview || selection.contextOnly || snapshot.selection === selection));
  useLayoutEffect(() => {
    // A shared empty selection can recur after navigation. Consume the
    // dismissal permanently once the entry selection changes.
    if (snapshot && !dismissedOnEntry && resumedVisit !== fullscreenVisit) setResumedVisit(fullscreenVisit);
  }, [snapshot, dismissedOnEntry, resumedVisit, fullscreenVisit]);
  const [pane, setPane] = useState(() => saved.state?.pane ?? { open: false });
  // A manual hide lasts until the next selection, including a new selection
  // of the same row. Loading a directory must not consume a pending reveal.
  const followedSelection = useRef(null);
  const lastAutoPreview = useRef(autoPreview);
  const highlightedRow = useRef(null);
  const pendingRow = useRef(null);
  const openingClick = useRef(null);
  function cancelClick() { openingClick.current = null; }
  // Fullscreen dividers are independent too. Keep the last ratio with the
  // browser view and use the prior shared preference only as a starting point.
  const [documentRatio, updateRatio] = useState(() => saved.fullSplit ?? loadSplitRatio());
  function setSplitRatio(value) {
    const next = typeof value === 'function' ? value(documentRatio) : value;
    saved.fullSplit = next;
    updateRatio(next);
    try { localStorage.setItem(splitPreference, String(next)); } catch { /* session only */ }
  }
  const [audioRatio, setAudioRatio] = useState(null);
  const [editor, setEditor] = useState(null);
  const [pathError, setPathError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [cutCount, setCutCount] = useState(0);
  useEffect(() => {
    if (!cutCount) return;
    const reset = () => setCutCount(0);
    const events = ['blur', 'copy', 'cut', 'paste', 'dwe-clipboard-change'];
    for (const event of events) window.addEventListener(event, reset, true);
    return () => { for (const event of events) window.removeEventListener(event, reset, true); };
  }, [cutCount]);
  const [working, setWorking] = useState(false);
  const [menu, setMenu] = useState(null);
  // Keep only the outgoing toolbar popup mounted while its opacity transitions.
  const [leavingMore, setLeavingMore] = useState(null);
  useLayoutEffect(() => {
    if (menu || !sessionId) setLeavingMore(null);
  }, [menu, sessionId]);
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const favorites = useFavorites();
  const favoritesButton = useRef(null);
  const closeFavorites = useCallback(() => setFavoritesOpen(false), []);
  useEffect(() => { if (favoritesDisplay === 'more') closeFavorites(); }, [favoritesDisplay, closeFavorites]);
  const { startDrag, startPreviewDrag, send: sendToComposer } = useComposerDrop(
    sessionId, openFolderTab, openPreviewFiles, setActionError, root, getInput, setActionNotice,
  );
  const dragFolder = (event, path) => startDrag(event, [{ path, folder: true }], { folder: path });
  const [locating, setLocating] = useState(false);
  const [viewModes, setViewModes] = useState(() => new Map());
  const scroll = useRef(null);
  // Keep slider updates local to the list without re-rendering every file row.
  useLayoutEffect(function syncFileGutter() {
    const list = scroll.current;
    const apply = () => list.style.setProperty('--dwe-file-gutter', preferences.get().fileGutter + 'px');
    apply();
    return preferences.subscribe(apply);
  }, [preferences]);
  const layout = useRef(null);
  const input = useRef(null);
  const pathField = useRef(null);
  const pathRequest = useRef(null);
  const resultToReveal = useRef(null);
  const [searchResult, setSearchResult] = useState(null);
  const path = history.paths[history.index];
  useLayoutEffect(() => cancelClick, [path, term, sessionId, reading, autoPreview, fullscreenVisit]);
  const workspaceRoot = root ?? workspace;
  const scope = (scopeChoice === 'workspace' && !workspaceRoot || scopeChoice === 'tree' && !path)
    ? 'local' : scopeChoice;
  const scopeOptions = [
    ...(workspaceRoot ? [{ id: 'workspace', label: trExplorer('ui.workspace') + pathName(workspaceRoot) }] : []),
    { id: 'local', label: trExplorer('ui.thisPageOnly') },
    { id: 'tree', label: trExplorer('ui.allFilesInThisFolder'), disabled: !path },
  ];
  const scopeLabel = scopeOptions.find(item => item.id === scope).label;
  const scopeOpen = menu?.source === 'search-scope';
  const localFilter = scope === 'local';
  const searchRoot = scope === 'workspace' ? workspaceRoot : path;
  const pageOffset = Math.floor(pageAnchor / pageSize) * pageSize;
  const recursive = Boolean(term && !localFilter);
  const setSelection = term ? setResultSelection : setDirectorySelection;
  const queryIdentity = recursive ? searchRoot : path;
  useEffect(() => {
    if (!working && actionNotice && !actionNotice.startsWith(trExplorer('ui.working'))) {
      const timer = setTimeout(() => setActionNotice(''), 3500);
      return () => clearTimeout(timer);
    }
  }, [working, actionNotice]);
  const folderLocation = useRef(null);
  useLayoutEffect(() => {
    folderLocation.current = { path, root };
    return () => { folderLocation.current = null; };
  }, [path, root]);
  const favorited = Boolean(path && favorites.some(folder => samePath(folder, path)));
  const viewKey = 'dsh-workspace-explorer.view:' + (path ?? 'home');
  const savedMode = react.useMemo(() => readViewMode(viewKey), [viewKey]);
  const grid = !term && (viewModes.get(viewKey) ?? savedMode) === 'grid';
  const sortKey = queryIdentity ? 'dsh-workspace-explorer.sort:' + pathKey(queryIdentity) : null;
  const sortByModified = useSyncExternalStore(subscribeSortMode, () => readSortMode(sortKey));
  const ready = listing?.path === path && listing.root === root && listing.revision === revision ? listing : null;
  const reversed = descending?.key === sortKey && descending.modified === sortByModified
    ? descending.value : sortByModified;
  const sortRows = useCallback((a, b) => {
    const byType = Number(b.type === 'directory') - Number(a.type === 'directory');
    const byName = collator().compare(a.name, b.name) || collator().compare(a.path, b.path);
    return byType || (sortByModified ? (reversed ? 1 : -1) * compareModified(a, b) || byName
      : (reversed ? -1 : 1) * byName);
  }, [sortByModified, reversed, currentLanguage()]);
  const entries = react.useMemo(() => (ready?.entries ?? []).map(entry => ({
    ...entry, path: entry.path ?? joinPath(path, entry.name),
  })).sort(sortRows), [ready, path, sortRows]);
  const searchReady = searchResult?.root === searchRoot && searchResult.term === term && searchResult.revision === revision
    && searchResult.scope === scope && searchResult.pageSize === pageSize && searchResult.offset === pageOffset
    ? searchResult : null;
  const found = react.useMemo(() => {
    if (!term) return null;
    if (localFilter) {
      if (!ready || ready.error) return ready;
      const needle = term.toLowerCase();
      const hits = entries.filter(entry => entry.name.toLowerCase().includes(needle));
      const offset = Math.min(pageOffset, Math.max(0, Math.ceil(hits.length / pageSize) - 1) * pageSize);
      return { matches: hits.slice(offset, offset + pageSize), total: hits.length, offset,
        hasMore: offset + pageSize < hits.length };
    }
    if (!searchReady?.matches) return searchReady;
    return { ...searchReady, matches: searchReady.matches.filter(row => underPath(row.path, searchRoot))
      .map(row => ({ ...row, type: row.type ?? 'file' })).sort(sortRows) };
  }, [term, localFilter, ready, entries, searchReady, searchRoot, sortRows, pageOffset, pageSize]);
  const offset = found?.offset ?? pageOffset;
  const pageNumber = 1 + Math.floor(offset / pageSize);
  const pageCount = found?.total == null ? null : Math.max(1, Math.ceil(found.total / pageSize));
  function turnPage(delta) {
    if (!found || (delta > 0 ? !found.hasMore : !offset)) return;
    setMenu(null);
    setResultSelection(emptySelection);
    setActionNotice('');
    setActionError('');
    setPageAnchor(Math.max(0, offset + delta * pageSize));
  }
  const rows = term ? found?.matches ?? [] : entries;
  const listingState = term ? found : ready;
  const byPath = react.useMemo(() => new Map(rows.map(entry => [pathKey(entry.path), entry])), [rows]);
  const selectedEntries = react.useMemo(() => {
    if (!selection.keys.size) return [];
    if (selection.keys.size === 1) {
      const entry = byPath.get(selection.keys.values().next().value);
      return entry ? [entry] : [];
    }
    return rows.filter(entry => selection.keys.has(pathKey(entry.path)));
  }, [rows, byPath, selection]);
  const focusKey = selection.focus ?? selection.anchor;
  const highlightedFile = selectedEntries.find(row => row.type === 'file' && pathKey(row.path) === focusKey)
    ?? selectedEntries.findLast(row => row.type === 'file');
  // Never expand the list between two files. Even a single intermediate
  // layout without the pane clamps scrollTop to the taller list's maximum.
  const lostSelection = !selection.contextOnly && pane.key != null && !selection.keys.has(pane.key) && !highlightedFile;
  const activePreview = previewStack.tabs.find(tab => previewInScope(tab, root));
  const shortcutStatus = useSyncExternalStore(subscribePreviewShortcuts,
    () => sessionId && activePreview ? previewShortcutStatus(activePreview.file) : undefined);
  const shortcutAdded = shortcutStatus === 'pinned';
  const [pinLabel, pinGlyph] = previewActions.shortcut;
  const shortcutLabel = shortcutAdded ? trExplorer('ui.unpin') : pinLabel;
  // Hidden tabs temporarily lose their session (and thus shortcutStatus).
  // Never allocate a background player for an unbound media placeholder.
  const mediaElsewhere = activePreview && !activePreview.surface && isPlaybackFile(activePreview.file.name)
    && (!reading || shortcutStatus);
  const inWindow = useSyncExternalStore(
    notify => observeStandalone(activePreview?.surface, notify),
    () => Boolean(activePreview?.surface?.standaloneAnchor));
  const occupied = Boolean(mediaElsewhere || inWindow);
  const selectedFileKey = activePreview && pathKey(activePreview.file.absolute);
  const selectedFile = highlightedFile || (selectedFileKey && selection.keys.has(selectedFileKey));
  // In manual mode the pane is independent of the current reader. A cached
  // file or a player owned by another window cannot fill an empty pane.
  const empty = !autoPreview && (!activePreview || occupied || !(selection.contextOnly ? selection.keepReader : selection.keys.has(selectedFileKey)));
  const normalOpen = Boolean(pane.open && (!autoPreview || (pane.key && activePreview && !occupied && !lostSelection)));
  const previewOpen = normalOpen && !dismissedOnEntry;
  useLayoutEffect(() => {
    if (lostSelection) setPane({ open: !autoPreview && pane.open });
  }, [lostSelection, autoPreview, pane.open]);

  // Keep the outgoing content attached through the collapse. Never keep
  // a player here when a standalone window has taken ownership.
  // Retention is only read on the next close. Updating it must not cause
  // another synchronous render on every file switch.
  const outgoing = useRef(null);
  const retained = outgoing.current;
  const [, finishExit] = useState(0);
  const motionEnabled = useSyncExternalStore(preferences.subscribe, () => preferences.get().motionEnabled);
  const leaving = motionEnabled && !previewOpen && !dismissedOnEntry && reading && (!occupied || retained?.empty) &&
    retained?.sessionId === sessionId && retained?.visit === fullscreenVisit && retained;
  useLayoutEffect(() => {
    if (previewOpen && reading) {
      if (panelStack && motionEnabled &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        outgoing.current = { item: activePreview, empty, sessionId, visit: fullscreenVisit };
      } else outgoing.current = null;
    } else if (leaving) {
      const timer = setTimeout(() => {
        outgoing.current = null;
        finishExit(value => value + 1);
      }, previewMotionMs + 20);
      return () => clearTimeout(timer);
    } else outgoing.current = null;
  }, [previewOpen, reading, sessionId, activePreview, empty, fullscreenVisit, panelStack, motionEnabled, leaving]);
  const dockedPreview = previewOpen || Boolean(leaving);
  const displayed = leaving ? leaving.item : activePreview;
  const emptyPane = leaving ? leaving.empty : empty;
  const audioPath = !emptyPane && displayed && audioType(displayed.file.name) ? displayed.file.absolute : undefined;
  // Fullscreen uses its own divider. A temporary manual music split must
  // not change the stored document split or the next song's initial size.
  const audioSplit = fullscreenVisit && dockedPreview && audioPath;
  useLayoutEffect(() => { setAudioRatio(null); }, [audioSplit, previewOpen]);
  const compactAudio = audioSplit && audioRatio == null;
  const splitRatio = audioSplit ? audioRatio ?? splitMax : documentRatio;
  // Removing a hidden mount first would unload an iframe shared with a pin.
  const keepMounted = dockedPreview || Boolean(activePreview?.surface && !isPlaybackFile(activePreview.file.name));
  const previewMount = useRef(null);
  const previewAnchor = useRef(null);
  useLayoutEffect(() => {
    if (keepMounted && previewMount.current) {
      if (panelStack) panelStack.attach(previewPane, previewMount.current, previewOpen, selection, Boolean(leaving), audioPath);
      else movePreview(previewPane, previewMount.current);
    } else {
      panelStack?.detach(previewPane);
      previewPane.remove();
    }
  }, [keepMounted, previewPane, panelStack, previewOpen, selection, Boolean(leaving), audioPath, reading, sessionId, fullscreenVisit]);
  useLayoutEffect(() => () => {
    panelStack?.detach(previewPane);
    previewPane.remove();
  }, [previewPane, panelStack]);
  const marquee = useRef(null);
  useLayoutEffect(() => () => marquee.current?.cancel(), [rows, grid, path, term, reading]);
  function startMarquee(event) {
    if (!reading || !rows.length || moreOpen || working || marquee.current) return;
    marquee.current = beginMarquee(event, rows, selection, next => {
      setActionError('');
      setActionNotice('');
      dismissEmptySearch();
      setSelection(next);
    }, () => { marquee.current = null; });
  }
  useLayoutEffect(() => {
    if (ready?.entries) {
      const reveal = resultToReveal.current;
      const pending = !term && reveal && samePath(reveal.folder, path) &&
        !entries.some(entry => samePath(entry.path, joinPath(path, reveal.name)));
      if (pending && ready.truncated && limit < 10000) {
        // A direct path may point beyond the first page. Keep its selection for the larger listing.
        setLimit(10000);
        setRevision(value => value + 1);
        return;
      }
      if (pending && ready.truncated) {
        resultToReveal.current = null;
        setActionError(trExplorer('ui.notAmongTheFirst10000'));
      } else if (pending) resultToReveal.current = null;
      setDirectorySelection(current => pruneSelection(current, entries));
    }
    if (localFilter && found?.matches && offset !== pageOffset) setPageAnchor(offset);
    if (found?.matches) setResultSelection(current => pruneSelection(current, found.matches));
  }, [ready, entries, found, path, term, limit, localFilter, offset, pageOffset]);
  const shownPreview = displayed?.file;
  const shownRoot = underPath(shownPreview?.absolute, root) ? root : null;
  const canPreview = !emptyPane && shownPreview && sessionId;
  const inlineSurface = keepMounted && displayed && !mediaElsewhere && !emptyPane
    ? surfaceFor(displayed) : displayed?.surface;
  // Hiding a folder tab alone must not start a close deadline. The reader
  // may also be shared by a minimized shortcut without a standalone anchor.
  const cachedSurface = previewStack.tabs[0]?.surface;
  const shared = useSyncExternalStore(subscribePreviewShortcuts,
    () => Boolean(cachedSurface && hasWindowReader(cachedSurface)));
  const closed = !normalOpen || empty;
  useLayoutEffect(() => {
    if (!closed || !cachedSurface || shared || inWindow) return;
    return releaseClosedPreview(cachedSurface, hasWindowReader, setPreviewStack);
  }, [closed, cachedSurface, shared, inWindow, hasWindowReader]);
  // Retain the connected reader while its drawer fades out. A parked
  // tab loses its session and playback still follows the visibility policy.
  const inlineVisible = !emptyPane && dockedPreview && (reading || Boolean(panelStack && sessionId && shownPreview && !isPlaybackFile(shownPreview.name)));
  const previewLabel = useRef(null);
  const inlineLabel = useRef(null);
  useLayoutEffect(() => {
    if (previewOpen && !emptyPane && reading && inlineLabel.current) return watchPreviewLabel(inlineLabel.current, previewAnchor.current);
  }, [previewOpen, emptyPane, reading, shownPreview?.absolute, inlineSurface]);
  const retainInline = keepMounted && shownPreview && !isPlaybackFile(shownPreview.name);
  useLayoutEffect(() => {
    if (retainInline && inlineSurface && previewAnchor.current) {
      return retainReaderHome(inlineSurface, previewAnchor.current, parkSurface, false);
    }
  }, [retainInline, inlineSurface, parkSurface]);
  useLayoutEffect(() => {
    if (!inlineSurface || !previewAnchor.current || !inlineVisible) return;
    return attachReader(inlineSurface, previewAnchor.current, false, parkSurface);
  }, [inlineSurface, inlineVisible, parkSurface]);
  useLayoutEffect(() => {
    if (!inlineSurface) return;
    return bindInlinePreview({ item: displayed, root: shownRoot,
      onConfirm: () => setPreviewStack(stack => confirmStackPreview(stack, displayed.id, shownPreview)),
    });
  }, [inlineSurface, displayed, shownPreview, shownRoot, bindInlinePreview]);
  const clearPreviewFile = useCallback((absolute, toShortcut = false) => {
    setPreviewStack(stack => {
      const item = stack.tabs[0];
      if (toShortcut && item && samePath(item.file.absolute, absolute)) {
        // Drop ownership of the media element, but keep the highlighted file.
        return { ...stack, tabs: [{ ...item, surface: undefined }] };
      }
      return removeStackPreviews(stack, item => samePath(item.file.absolute, absolute), root);
    });
  }, [root]);
  function closePreview() {
    setPane({ open: false });
  }
  function openPreviewAs(mode) {
    openInlinePreviewAs(activePreview.file, shownRoot, mode, mode === 'minimized' ? previewLabel.current : undefined);
  }
  const mediaPreview = shownPreview && (audioType(shownPreview.name) || thumbnailType(shownPreview.name)?.startsWith('video/'));
  const canWriteHere = Boolean(path && !term && !working && ready?.entries);
  const toggleDisabled = autoPreview && !previewOpen && (!selectedFile || occupied);
  const previewToggle = () => {
    cancelClick();
    if (toggleDisabled) return;
    if (dismissedOnEntry) setResumedVisit(fullscreenVisit);
    if (previewOpen || !selectedFile) {
      setPane({ open: !previewOpen });
      return;
    }
    if (selection.contextOnly && highlightedFile) setSelection(selectOne(highlightedFile.path));
    if (highlightedFile) pendingRow.current = readPreviewRow(scroll.current, highlightedRow.current);
    if (highlightedFile && selectedFileKey !== pathKey(highlightedFile.path)) {
      openPreview(highlightedFile.path, highlightedFile.name, highlightedFile.size);
    } else if (activePreview && !activePreview.surface && !mediaElsewhere) {
      const { absolute, name, size, line } = activePreview.file;
      openPreview(absolute, name, size, line);
    }
    setPane({ open: true, key: highlightedFile ? pathKey(highlightedFile.path) : selectedFileKey });
  };
  const composerItems = entries => entries.map(entry => ({
    name: entry.name, path: entry.path ?? joinPath(path, entry.name), folder: entry.type !== 'file', size: entry.size,
  }));
  function dragEntries(entry) {
    return selection.keys.has(pathKey(entry.path)) ? selectedEntries : [entry];
  }
  const modifySelected = selectedEntries.length > 0 && selectedEntries.every(canModify) && !working;
  const refresh = useCallback(() => {
    if (scroll.current) pendingScroll.current = scroll.current.scrollTop;
    setRevision(value => value + 1);
    setMenu(null);
  }, []);
  const invalidate = useCallback((changed, moved) => {
    if (moved.length) setPreviewStack(stack => removeStackPreviews(stack,
      tab => moved.some(source => underPath(tab.file.absolute, source)), root));
    if (affectedSearch(searchRoot, changed, moved) && recursive ||
        (path && (changed.some(folder => samePath(folder, path)) || moved.some(source => underPath(path, source))))) refresh();
  }, [searchRoot, recursive, path, root, refresh]);
  const rename = useCallback((from, to) => {
    const rebase = value => {
      const paths = value.paths.map(path => renamePath(path, from, to));
      return paths.some((path, index) => path !== value.paths[index]) ? { ...value, paths } : value;
    };
    setLocalHistory(rebase);
    setScoped(value => value && underPath(from, value.root) && underPath(to, value.root)
      ? { ...value, history: rebase(value.history) } : value);
    setPreviewStack(stack => ({ ...stack, tabs: stack.tabs.map(tab => {
      const absolute = renamePath(tab.file.absolute, from, to);
      return absolute === tab.file.absolute ? tab : {
        ...tab, file: { ...tab.file, absolute, name: pathName(absolute), address: resourceAddress(absolute) },
      };
    }) }));
  }, []);
  const closeMenu = useCallback((restore = false) => {
    if (restore === true) menu?.focus?.focus({ preventScroll: true });
    if (menu?.source === 'more') setLeavingMore(menu);
    setMenu(null);
  }, [menu]);

  useEffect(() => {
    if (sessionId) return;
    setMenu(null);
    setRenaming(null);
    setDeleting(null);
    closeFavorites();
  }, [sessionId, closeFavorites]);

  const closeEditor = useCallback(() => {
    pathRequest.current?.abort();
    pathRequest.current = null;
    setLocating(false);
    setEditor(null);
    setPathError('');
  }, []);

  const exitSearch = useCallback((restore = true) => {
    if (restore) {
      if (term) pendingScroll.current = priorScroll.current;
      scroll.current?.focus({ preventScroll: true });
    }
    setActionError('');
    setMenu(null);
    setSearch('');
    setPageAnchor(0);
    setSearchOpen(false);
    setResultSelection(emptySelection);
    setSearchResult(null);
    if (term && autoPreview) setPane({ open: false });
  }, [term, autoPreview]);
  // Dismiss the empty bar on actions, never on blur or wheel. A query
  // (including pending or empty results) keeps the original search workflow.
  function dismissEmptySearch() {
    if (searchOpen && !term) exitSearch(false);
  }
  function dismissSearch(event) {
    const target = event.target;
    if (!searchOpen || term || !layout.current?.contains(target) ||
        target.closest('.dwe-search-bar, .dwe-search-pages, [role="menu"], dialog')) return;
    // A marquee consumes its trailing click at the list, after React capture.
    if (event.type === 'click' && target.closest('.dwe-list') && !target.closest('button')) return;
    dismissEmptySearch();
  }
  function editSearch(value) {
    if (!term && value.trim()) priorScroll.current = scroll.current?.scrollTop ?? 0;
    if (term && !value.trim()) pendingScroll.current = priorScroll.current;
    setNewFolder(null);
    setFailure(null);
    if (value.trim() !== term) {
      setSearchResult(null);
      setPageAnchor(0);
    }
    setSearch(value);
    setMenu(null);
    setActionNotice('');
    setActionError('');
    setResultSelection(emptySelection);
  }
  function startSearch() {
    setNewFolder(null);
    priorScroll.current = scroll.current?.scrollTop ?? 0;
    setSearchOpen(true);
    setReturnPoint(null);
    requestAnimationFrame(() => { searchField.current?.focus(); searchField.current?.select(); });
  }
  useLayoutEffect(() => {
    if (searchOpen) searchField.current?.focus();
  }, [searchOpen]);
  useEffect(() => {
    setReturnPoint(null);
    setResultSelection(emptySelection);
    setMenu(null);
  }, [workspaceRoot]);
  const resetNavigation = useCallback(() => {
    closeEditor();
    resultToReveal.current = null;
    pendingScroll.current = null;
    setLimit(2000);
    setDirectorySelection(emptySelection);
    setActionError('');
    setActionNotice('');
    setFailure(null);
    setNewFolder(null);
    setMenu(null);
    setReturnPoint(null);
    exitSearch(false);
    if (autoPreview) setPane({ open: false });
  }, [closeEditor, exitSearch, autoPreview]);

  const navigate = useCallback(destination => {
    if (workspaceMode && !underPath(destination, root)) return;
    if (samePath(destination, path)) {
      closeEditor();
      if (searchOpen) exitSearch(false);
      return;
    }
    resetNavigation();
    changeHistory(value => visit(value, destination));
  }, [workspaceMode, root, closeEditor, path, resetNavigation, changeHistory, searchOpen, exitSearch]);

  function toggleWorkspaceMode() {
    if (!workspaceMode && !workspace) return;
    resetNavigation();
    setScoped(workspaceMode ? null : { root: workspace, history: firstPath(workspace) });
  }

  useLayoutEffect(() => {
    if (!followWorkspace || !workspaceMode || !workspace || samePath(root, workspace)) return;
    resetNavigation();
    setScoped({ root: workspace, history: firstPath(workspace) });
  }, [followWorkspace, workspaceMode, root, workspace, resetNavigation]);

  useLayoutEffect(() => { onPath(path, root); }, [onPath, path, root]);
  useLayoutEffect(() => {
    saved.limit = limit;
    saved.state = { localHistory, scoped, directorySelection, previewStack, previewOpen: normalOpen, pane };
    saved.visiblePreview = previewOpen;
    saveLayout();
  }, [saved, localHistory, scoped, directorySelection, previewStack, normalOpen, previewOpen, pane, saveLayout, limit]);

  useEffect(() => {
    if (workspaceMode && !root) return;
    const controller = new AbortController();
    const signal = controller.signal;
    disks.list(path, signal, root, limit).then(({ entries, truncated }) => {
      if (!signal.aborted) {
        saved.checkPath = false;
        setListing({ path, root, revision, entries, truncated });
      }
    }).catch(error => {
      if (signal.aborted) return;
      if (saved.checkPath && error.status === 404 && !samePath(path, workspace)) {
        saved.checkPath = false;
        resetNavigation();
        setScoped(null);
        setLocalHistory(firstPath(workspace ?? null));
        setPreviewStack(emptyPreviewStack);
      } else setListing({ path, root, revision, error: error.message });
    });
    return () => controller.abort();
  }, [path, root, revision, workspaceMode, limit]);

  useLayoutEffect(() => {
    if (!searchOpen || !scroll.current) return;
    const list = scroll.current;
    const measure = () => {
      if (!list.clientHeight) return;
      const row = parseFloat(getComputedStyle(list).getPropertyValue('--dwe-hit-height')) || 42;
      setPageSize(Math.max(1, Math.min(256, Math.floor((list.clientHeight - 6) / row))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [searchOpen]);

  useEffect(() => {
    if (!recursive) return;
    searchCursor.current = null;
    return () => {
      if (searchCursor.current) void disks.releaseSearch(searchCursor.current);
      searchCursor.current = null;
    };
  }, [recursive, scope, searchRoot, term, revision, root]);
  useEffect(() => {
    if (!recursive) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const identity = { root: searchRoot, term, revision, scope, pageSize, offset: pageOffset };
    const timer = setTimeout(() => {
      const cursor = searchCursor.current;
      disks.search(searchRoot, term, signal, root, { cursor, offset: pageOffset, limit: pageSize }).then(result => {
        if (signal.aborted) {
          if (result.cursor && result.cursor !== cursor) void disks.releaseSearch(result.cursor);
          return;
        }
        searchCursor.current = result.cursor;
        if (result.offset != null && result.offset !== pageOffset) setPageAnchor(result.offset);
        setSearchResult({ ...identity, ...result });
      }).catch(error => {
        if (!signal.aborted) setSearchResult({ ...identity, error: error.message });
      });
    }, searchCursor.current ? 0 : 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [recursive, scope, searchRoot, term, revision, root, pageOffset, pageSize]);

  useEffect(() => () => pathRequest.current?.abort(), []);
  useLayoutEffect(() => { scroll.current.scrollTop = 0; }, [path, term, queryIdentity, pageOffset, scope]);
  useLayoutEffect(() => {
    if (pendingScroll.current === null || !listingState) return;
    scroll.current.scrollTop = pendingScroll.current;
    pendingScroll.current = null;
  }, [listingState, term, searchOpen]);
  useLayoutEffect(() => {
    const position = saved.scroll;
    if (!position) return;
    if (position.path !== path) {
      delete saved.scroll;
      return;
    }
    const list = scroll.current;
    if (!reading || !list.clientHeight || !list.querySelector('.dwe-entries')) return;
    list.scrollTop = position.top;
    list.scrollLeft = position.left;
    delete saved.scroll;
  }, [saved, path, ready, found, reading]);
  useLayoutEffect(() => {
    const result = resultToReveal.current;
    if (!result || term || !ready || !samePath(result.folder, path) || !selection.keys.has(pathKey(joinPath(path, result.name)))) return;
    // Position against the resized list, after automatic preview has opened.
    if (autoPreview && !dismissedOnEntry && !occupied && !previewOpen && entries.some(entry => entry.type === 'file'
        && selection.keys.has(pathKey(entry.path)))) return;
    const list = scroll.current;
    const row = list.querySelector('.dwe-row[aria-pressed="true"]');
    if (!row) return;
    resultToReveal.current = null;
    row.scrollIntoView({ block: 'nearest' });
    const header = list.querySelector('.dwe-head');
    if (header) list.scrollTop -= Math.max(0, header.getBoundingClientRect().bottom - row.getBoundingClientRect().top);
  }, [path, term, ready, selection, occupied, previewOpen, dismissedOnEntry, entries, autoPreview]);

  const editing = editor !== null;
  useLayoutEffect(() => {
    if (!editing) return;
    input.current.focus();
    input.current.select();
    function closeOnOutsideClick(event) {
      if (!pathField.current?.contains(event.target)) closeEditor();
    }
    document.addEventListener('pointerdown', closeOnOutsideClick, true);
    document.addEventListener('click', closeOnOutsideClick, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick, true);
      document.removeEventListener('click', closeOnOutsideClick, true);
    };
  }, [editing, closeEditor]);

  function changeView(mode) {
    setViewModes(previous => new Map(previous).set(viewKey, mode));
    try { localStorage.setItem(viewKey, mode); } catch { /* Keep the choice for this window. */ }
  }

  const historyStep = useCallback(delta => {
    if (delta === -1 && searchOpen) { exitSearch(); return; }
    if (delta === -1 && returnPoint) {
      const point = returnPoint;
      resetNavigation();
      changeHistory(() => point.history);
      setSearchOpen(true);
      setSearch(point.search);
      setScopeChoice(point.scope);
      setPageAnchor(point.anchor);
      setResultSelection(point.results);
      setDirectorySelection(point.directory);
      setLimit(point.limit);
      pendingScroll.current = point.top;
      return;
    }
    if (move(history, delta) === history) return;
    resetNavigation();
    changeHistory(value => move(value, delta));
  }, [history, resetNavigation, changeHistory, searchOpen, exitSearch, returnPoint]);

  const goUp = useCallback(() => {
    if (path && path !== root) navigate(parentOf(path));
  }, [path, root, navigate]);

  const openPreview = useCallback((absolute, name, size, line, surface) => {
    const targetLine = Number.isSafeInteger(line) && line > 0 ? line : undefined;
    const file = { name, absolute, size, line: targetLine, address: resourceAddress(absolute) };
    const previewRoot = underPath(absolute, root) ? root : null;
    const player = surface ?? claimInlineMedia(file, previewRoot);
    setPreviewStack(stack => {
      const next = openInlinePreview(stack, file, previewRoot, player || undefined);
      // A shortcut can already own a player, including a suspended one.
      if (player === false) next.tabs[0].surface = undefined;
      return next;
    });
  }, [root, claimInlineMedia]);

  // The first layout still has the full-height list. Use the actual grid
  // bounds after the pane mounts, before paint, without scrolling ancestors.
  const squeezeRow = useRef(null);
  const opening = previewOpen && openingClick.current?.selection === selection ? openingClick.current : null;
  useLayoutEffect(() => {
    if (!previewOpen) return;
    const before = pendingRow.current;
    pendingRow.current = null;
    if (!before || before.row !== highlightedRow.current) return;
    if (opening || (!fullscreenVisit && panelStack?.squeezeRemaining?.(previewPane))) squeezeRow.current = before;
    else positionPreviewRow(scroll.current, before.row, before);
  }, [previewOpen, selection, reading, fullscreenVisit]);

  // Keep following the same DOM row in both directions. A click on blank
  // space removes its ref before the last frames of the expansion.
  const lastRow = useRef(null);
  const lastOpening = useRef(null);
  const followOutgoing = Boolean(leaving && !highlightedFile);
  useLayoutEffect(() => {
    // Reversing before the delayed alignment means the list never moved.
    // Do not treat the temporary compressed height as a new anchor.
    const reversing = !previewOpen && lastOpening.current?.until > performance.now();
    lastOpening.current = opening;
    if (!followOutgoing) lastRow.current = highlightedRow.current;
    const row = lastRow.current;
    const initial = squeezeRow.current;
    squeezeRow.current = null;
    if (reading && row && scroll.current?.contains(row)) {
      const delay = opening ? Math.max(0, opening.until - performance.now()) : 0;
      const anchor = initial?.row === row ? initial : undefined;
      const wait = reversing ? previewMotionMs + 30 : delay;
      const stop = wait > 0
        ? delayPreviewRow(scroll.current, row, anchor, wait, previewMotionMs)
        : watchPreviewRow(scroll.current, row, anchor);
      const clear = delay && Number.isFinite(opening.x) && retainPreviewClick(opening, delay, () => {
        rowEvents.current.activate(highlightedFile, row, true);
      });
      return () => { stop(); if (clear) clear(); };
    }
  }, [reading, highlightedFile, grid, followOutgoing, opening, sessionId, fullscreenVisit]);

  useLayoutEffect(function followHighlightedFile() {
    if (lastAutoPreview.current !== autoPreview) {
      lastAutoPreview.current = autoPreview;
      followedSelection.current = null;
      if (!autoPreview && pane.open && occupied) { setPane({ open: false }); return; }
    }
    if (selection.contextOnly || dismissedOnEntry || (!autoPreview && !pane.open) || followedSelection.current === selection) return;
    if (!selectedEntries.length && selection.keys.size) return;
    followedSelection.current = selection;
    const target = highlightedFile;
    if (!target) {
      if (autoPreview && pane.open && !pane.key) setPane({ open: false });
      return;
    }
    if (previewOpen) positionPreviewRow(scroll.current, highlightedRow.current);
    else pendingRow.current = readPreviewRow(scroll.current, highlightedRow.current);
    const key = pathKey(target.path);
    // An explicit reveal may already have supplied a line number or a
    // returning player. Keep that reader and its position.
    if (selectedFileKey !== key || (!activePreview.surface && !mediaElsewhere)) {
      openPreview(target.path, target.name, target.size);
    }
    if (!pane.open || pane.key !== key) setPane({ open: true, key });
  }, [autoPreview, pane.open, fullscreenVisit, dismissedOnEntry, selection, selectedEntries, highlightedFile, selectedFileKey, activePreview, mediaElsewhere, occupied, openPreview, previewOpen, pane.key]);

  const searchPoint = useCallback(() => term && {
    history, search, scope, anchor: pageAnchor, results: resultSelection, directory: directorySelection,
    top: scroll.current?.scrollTop ?? 0, limit,
  }, [term, history, search, scope, pageAnchor, resultSelection, directorySelection, limit]);

  const locateFile = useCallback((absolute, name) => {
    const folder = parentOf(absolute);
    const point = searchPoint();
    if (workspaceMode && !underPath(folder, root)) {
      resetNavigation();
      setScoped(null);
      setLocalHistory(history => visit(history, folder));
    } else {
      navigate(folder);
      if (point) setReturnPoint(point);
      if (samePath(folder, path) && ready && !ready.entries?.some(entry => entry.name === name)) refresh();
    }
    resultToReveal.current = { folder, name };
    setDirectorySelection(selectOne(absolute));
  }, [workspaceMode, root, path, ready, resetNavigation, navigate, refresh, searchPoint]);

  const showFile = useCallback((absolute, name, size, line, surface) => {
    if (dismissedOnEntry) setResumedVisit(fullscreenVisit);
    openPreview(absolute, name, size, line, surface);
    setPane({ open: true, key: pathKey(absolute) });
  }, [openPreview, fullscreenVisit, dismissedOnEntry]);
  const revealFile = useCallback((absolute, name, size, line, surface) => {
    locateFile(absolute, name);
    showFile(absolute, name, size, line, surface);
  }, [locateFile, showFile]);
  const resumeFile = useCallback((absolute, name, size, line, surface) => {
    // A user may have moved the highlight while the document was in a float.
    // Returning explicitly should restore the matching row as well.
    if (selection.contextOnly || !selection.keys.has(pathKey(absolute))) {
      if (rows.some(entry => samePath(entry.path, absolute))) setSelection(selectOne(absolute));
      else locateFile(absolute, name);
    }
    showFile(absolute, name, size, line, surface);
  }, [selection, rows, setSelection, locateFile, showFile]);

  useLayoutEffect(() => bindFileActions({ setActionNotice, setActionError, refresh, invalidate, rename, locate: locateFile, reveal: revealFile, resume: resumeFile, historyStep, goUp, clearPreviewFile }),
    [bindFileActions, refresh, invalidate, rename, locateFile, revealFile, resumeFile, historyStep, goUp, clearPreviewFile]);

  // Keep the search result on the current page as the preview opens.
  function anchorSearchEntry(entry) {
    const index = (localFilter ? rows : searchReady?.matches)?.findIndex(row => row.path === entry.path);
    if (index >= 0) setPageAnchor(offset + index);
  }

  function highlightOnly(absolute) {
    const keepReader = previewOpen && (selection.contextOnly ? selection.keepReader : selection.keys.has(selectedFileKey));
    const next = { ...selectOne(absolute), contextOnly: true, keepReader };
    setSelection(next);
    return next;
  }

  function select(event, entry) {
    const additive = selectionModifier(event);
    if (term && !additive && !event.shiftKey) anchorSearchEntry(entry);
    const fileClick = !additive && !event.shiftKey && entry.type === 'file' &&
      event.type === 'click' && event.detail > 0;
    if (fileClick && event.detail === 2 && opening && selection.anchor === pathKey(entry.path)) return;
    cancelClick();
    if (fileClick && autoPreview && !previewOpen) {
      // Capture while the clicked row and the list still have their original bounds.
      const next = selectOne(entry.path);
      followedSelection.current = next;
      const before = readPreviewRow(scroll.current, event.currentTarget);
      if (before) before.listHeight = scroll.current.clientHeight;
      pendingRow.current = before;
      openingClick.current = {
        selection: next, x: event.clientX, y: event.clientY, until: performance.now() + 200,
      };
      setSelection(next);
      if (next.anchor !== selectedFileKey || (!activePreview?.surface && !mediaElsewhere)) {
        openPreview(entry.path, entry.name, entry.size);
      }
      setPane({ open: true, key: next.anchor });
    } else setSelection(current => selectEntries(current, entry, rows, event.shiftKey, additive));
    setActionError('');
    setActionNotice('');
  }

  async function openWithSystem(path) {
    try {
      await openSystemFile(path, root, openLocal);
    } catch (error) {
      setActionError(trExplorer('ui.cannotOpenFile') + (error?.message || String(error)));
    }
  }

  function activate(entry, source, doubleClick = false) {
    if (doubleClick && opening && selection.anchor === pathKey(entry.path)) setPane({ open: false });
    cancelClick();
    const action = preferences.get().fileDoubleClick;
    const destination = entry.path ?? joinPath(path, entry.name);
    if (entry.type === 'directory' || entry.type === 'drive') {
      const point = searchPoint();
      navigate(destination);
      if (point) setReturnPoint(point);
    } else if (entry.type === 'file') {
      if (doubleClick) highlightOnly(destination);
      dismissEmptySearch();
      if (action === 'native') void openWithSystem(destination);
      else if (action === 'reveal') void runAction('reveal', [entry]);
      else {
        const file = { ...entry, absolute: destination };
        if (action === 'shortcut') {
          if (previewShortcutStatus(file) !== 'pinned' && !openInlinePreviewAs(file, root, 'minimized', source)) {
            setActionError(trExplorer('ui.cannotPinToSidebar'));
          }
          return;
        }
        const open = action === 'fullscreen' ? fullscreenPreview : floatPreview;
        if (!open(file, root)) setActionError(trExplorer('ui.cannotOpenPreview'));
        else if (doubleClick) onDoubleClickPreview?.(file, true);
      }
    }
  }

  function showMenu(event, entry) {
    if (event.target.closest?.('.dwe-new-folder')) return;
    event.preventDefault();
    event.stopPropagation();
    const absolute = entry && (entry.path ?? joinPath(path, entry.name));
    const keepSelection = entry && selection.keys.has(pathKey(absolute));
    cancelClick();
    if (entry && !keepSelection) {
      if (term) anchorSearchEntry(entry);
      highlightOnly(absolute);
    }
    const allowCreateFolder = !entry && path && !term && !event.target.closest?.('.dwe-head');
    setMenu({ entry, absolute, allowCreateFolder, entries: keepSelection ? selectedEntries : entry ? [entry] : [], x: event.clientX, y: event.clientY,
      focus: event.target.closest?.('.dwe-row') ?? scroll.current });
  }

  function showBarMenu(event) {
    if (!event.target.closest?.('button, .dwe-status')) showMenu(event);
  }

  function showPathMenu(event, destination) {
    event.preventDefault();
    event.stopPropagation();
    const entry = { name: pathName(destination), type: 'directory', path: destination };
    setMenu({ source: 'breadcrumb', entry, absolute: destination, entries: [entry],
      x: event.clientX, y: event.clientY, focus: event.currentTarget });
  }

  const pasteTarget = pasteDestination(path, menu?.entry, term);
  const pasteLabel = trExplorer('ui.pasteIntoCurrentFolder');
  const mutable = menu?.entries?.length > 0 && menu.entries.every(canModify);
  const oneEntry = menu?.entries?.length === 1;
  const conversationActions = menu?.entry ? [
    { id: 'composer-path', label: trExplorer('ui.referenceInChat'), icon: icon('path') },
    { id: 'composer-attach', label: trExplorer('ui.attachFile'), icon: icon('copy'),
      disabled: !menu.entries.every(entry => entry.type === 'file') },
  ] : [];
  const revealAction = { id: 'reveal', label: trExplorer('ui.showIn', { app: localText(fileManagerLabel) }), icon: icon('reveal') };
  const openActions = oneEntry ? [
    ...(term && menu.entry.type !== 'drive' ? [{ id: 'locate', label: trExplorer('ui.openContainingFolder'), icon: icon('file-folder') }] : []),
    ...(menu.entry.type === 'file' ? [
      { id: 'preview-file', label: previewActions.float[0], icon: icon(previewActions.float[1]) },
      { id: 'run-native', label: trExplorer('ui.openWithDefaultApp'), icon: icon('external') },
    ] : []),
    revealAction,
  ] : [];
  const pasteItem = { id: 'paste', label: menu?.entry && ['directory', 'drive'].includes(menu.entry.type)
    ? trExplorer('ui.pasteIntoThisFolder') : pasteLabel, icon: icon('paste'), disabled: !pasteTarget || working };
  const actions = menu?.entry ? [
    { id: 'copy', label: trExplorer('ui.copy'), icon: icon('copy'), disabled: !mutable || working },
    { id: 'cut', label: trExplorer('ui.cut'), icon: icon('cut'), disabled: !mutable || working },
    ...(!term && oneEntry ? [pasteItem] : []),
    { id: 'path', label: trExplorer('ui.copyPath'), icon: icon('path') },
    ...(oneEntry ? [{ id: 'rename', label: trExplorer('ui.rename'), icon: icon('edit'), disabled: !mutable || working }] : []),
    { id: 'delete', label: trExplorer('ui.delete'), icon: icon('delete'), disabled: !mutable || working },
  ] : [
    ...(menu?.allowCreateFolder ? [{ id: 'create-folder', label: trExplorer('host.newFolder'), icon: icon('folder-add'), disabled: !canWriteHere }] : []),
    ...(term ? [{ id: 'exit-search', label: trExplorer('ui.exitSearch'), icon: icon('close') }] : [pasteItem]),
  ];

  function runMenuAction(action) {
    if (menu.source === 'search-scope') {
      if (scope !== action) {
        setScopeChoice(action);
        setSearchResult(null);
        setPageAnchor(0);
        setResultSelection(emptySelection);
        setActionError('');
      }
      closeMenu();
      searchField.current?.focus();
      return;
    }
    if (menu.source === 'more') { closeMenu(true); runMore(action); return; }
    if (action === 'exit-search') { closeMenu(); exitSearch(); return; }
    if (action === 'locate') { closeMenu(); locateFile(menu.absolute, menu.entry.name); return; }
    if (action === 'composer-path' || action === 'composer-attach' || action === 'composer-text') {
      closeMenu();
      void sendToComposer(composerItems(menu.entries), action === 'composer-attach' ? 'attachment' : action === 'composer-text' ? 'text' : 'reference');
      return;
    }
    if (action === 'preview-file' || action === 'run-native') {
      const { entry, absolute } = menu;
      closeMenu();
      if (action === 'run-native') void openWithSystem(absolute);
      else if (!floatPreview({ ...entry, absolute }, root)) setActionError(trExplorer('ui.cannotOpenPreview'));
      return;
    }
    closeMenu(action !== 'rename');
    void runAction(action, menu.entries, pasteTarget);
  }

  async function runAction(action, entries = [], destination = path, retry) {
    if (working) return;
    if (action === 'paste' && (term || !destination)) return;
    if (['copy', 'cut', 'delete'].includes(action) && entries.length > 128) {
      setActionError(trExplorer('ui.selected') + entries.length + trExplorer('ui.itemsSelectUpTo128At'));
      return;
    }
    if (action === 'create-folder') {
      if (!canWriteHere || newFolder) return;
      let name = '新建文件夹', index = 1;
      const used = new Set(ready.entries.map(row => pathKey(joinPath(path, row.name))));
      while (used.has(pathKey(joinPath(path, name)))) name = '新建文件夹 (' + (++index) + ')';
      setNewFolder({ parent: path, root, name });
      setActionError('');
      scroll.current.scrollTop = 0;
      return;
    }
    setFailure(null);
    const paths = entries.map(entry => entry.path ?? joinPath(path, entry.name));
    const [absolute] = paths;
    setActionError('');
    setActionNotice('');
    if (action === 'rename') {
      setRenaming({ ...entries[0], absolute });
      return;
    }
    if (action === 'delete') {
      setDeleting(entries.map((entry, index) => ({ name: entry.name, absolute: paths[index] })));
      return;
    }
    const writes = action === 'copy' || action === 'cut' || action === 'paste';
    if (writes) setWorking(true);
    try {
      if (action === 'copy' || action === 'cut') {
        await disks.stage(paths, action === 'cut', root);
        globalThis.window?.dispatchEvent(new Event('dwe-clipboard-change'));
        setCutCount(action === 'cut' ? paths.length : 0);
        const count = paths.length === 1 ? '' : ' ' + paths.length + trExplorer('ui.items');
        setActionNotice(action === 'cut' ? trExplorer('ui.cut2') + count + trExplorer('ui.chooseADestinationAndPaste') : trExplorer('ui.copied') + count + trExplorer('ui.toClipboard'));
      } else if (action === 'path') {
        await copyPathText(paths.join('\r\n'));
        globalThis.window?.dispatchEvent(new Event('dwe-clipboard-change'));
        setActionNotice(paths.length === 1 ? trExplorer('ui.pathCopied') : trExplorer('ui.copied2') + paths.length + trExplorer('ui.paths'));
      } else if (action === 'reveal') {
        const target = await disks.locate(absolute, undefined, root);
        await openLocal(target.path, 'reveal');
      } else if (action === 'paste') {
        setActionNotice(trExplorer('ui.pasting'));
        const result = await disks.paste(destination, root, retry);
        globalThis.window?.dispatchEvent(new Event('dwe-clipboard-change'));
        setCutCount(0);
        refreshDirectories(result.changed, result.moved);
        if (result.failed) {
          setFailure({ ...result, destination, root });
          setActionNotice('');
          return;
        }
        setActionNotice((result.cut ? trExplorer('ui.moved') : trExplorer('ui.pasted')) + result.completed + trExplorer('ui.itemsTo') + destination);
      }
    } catch (error) {
      setActionNotice('');
      if (retry && failure && error?.status !== 409) setFailure(failure);
      setActionError(error?.message || String(error));
    } finally {
      if (writes) setWorking(false);
    }
  }

  async function commitFolder(name) {
    const location = folderLocation.current;
    const result = await disks.createFolder(newFolder.parent, newFolder.root, name);
    refreshDirectories(result.changed);
    if (folderLocation.current !== location) return;
    setNewFolder(null);
    resultToReveal.current = { folder: path, name: result.name };
    setDirectorySelection(selectOne(result.path));
    setActionNotice(trExplorer('ui.created') + result.name);
    scroll.current?.focus();
  }

  async function deleteEntry() {
    const result = await disks.recycle(deleting.map(entry => entry.absolute), root);
    setDeleting(null);
    setSelection(emptySelection);
    refreshDirectories(result.changed, result.removed);
    if (result.failed) setFailure({ ...result, recycle: true, root });
    else setActionNotice(trExplorer('ui.movedTo') + localText(trashLabel) + (deleting.length === 1 ? '' : ' ' + result.completed + trExplorer('ui.items')));
    scroll.current?.focus();
  }

  async function renameEntry(name) {
    const { absolute } = renaming;
    const result = await disks.rename(absolute, name, root);
    setRenaming(null);
    setSelection(selectOne(result.path));
    updateRenamedPath(absolute, result.path);
    setActionNotice(trExplorer('ui.renamed'));
    scroll.current.focus();
  }

  async function submitPath(event) {
    event.preventDefault();
    if (locating) return;
    setPathError('');
    const controller = new AbortController();
    const signal = controller.signal;
    pathRequest.current = controller;
    setLocating(true);
    try {
      const inputPath = editor.startsWith('/') ? editor : editor.trim().replace(/^"(.+)"$/, '$1');
      const target = await disks.locate(inputPath, signal, root);
      if (signal.aborted) return;
      if (target.type === 'directory') navigate(localPath(target.path));
      else {
        closeEditor();
        revealFile(target.path, target.name, target.size);
      }
      scroll.current.focus();
    } catch (error) {
      if (!signal.aborted) setPathError(error.message);
    } finally {
      if (pathRequest.current === controller) {
        pathRequest.current = null;
        setLocating(false);
      }
    }
  }

  const previewMenu = usePreviewFileMenu(sessionId, {
    openLocal,
    send: sendToComposer,
    renamed: updateRenamedPath,
  });

  function keyboard(event) {
    if (event.defaultPrevented || event.nativeEvent?.isComposing || !layout.current?.contains(event.target) ||
        !event.target.closest?.('.dwe-folder') || event.target.closest('dialog, [role="menu"], .dwe-favorites')) return;
    const mod = selectionModifier(event) && !event.altKey && !(isMac ? event.ctrlKey : event.metaKey);
    const key = event.key.toLowerCase();
    const editable = event.target.closest('input, textarea, select, [contenteditable=true]');
    if (editing && key === 'escape') { closeEditor(); scroll.current?.focus(); }
    else if (editable || newFolder) return;
    else if (mod && !event.shiftKey && key === 'l') { dismissEmptySearch(); setEditor(path ?? ''); }
    else if (mod && !event.shiftKey && key === 'f') startSearch();
    else if (mod && event.shiftKey && key === 'n' && canWriteHere) { dismissEmptySearch(); void runAction('create-folder'); }
    else if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && key === 'arrowleft') historyStep(-1);
    else if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && key === 'arrowright') historyStep(1);
    else if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && key === 'arrowup') goUp();
    else if (key === 'escape' && searchOpen) exitSearch();
    else if (mod && !event.shiftKey && key === 'v' && (isLinux || scroll.current?.contains(event.target))) {
      if (canWriteHere) { dismissEmptySearch(); void runAction('paste'); }
      else if (term) setActionError(trExplorer('ui.openTheContainingFolderBeforePasting'));
      else return;
    }
    else if (!scroll.current?.contains(event.target) || event.altKey) return;
    else if (term && (key === 'pageup' || key === 'pagedown')) {
      scroll.current.focus();
      turnPage(key === 'pageup' ? -1 : 1);
    }
    else if (mod && !event.shiftKey && key === 'a') {
      const keys = new Set(rows.filter(row => row.type !== 'other').map(row => pathKey(row.path)));
      setSelection({ keys, anchor: keys.values().next().value ?? null });
      setActionNotice('');
    } else if (mod && !event.shiftKey && ['c', 'x'].includes(key) && modifySelected) {
      dismissEmptySearch();
      void runAction(key === 'c' ? 'copy' : 'cut', selectedEntries);
    } else if (event.ctrlKey || event.metaKey) return;
    else if (key === 'escape') { setSelection(emptySelection); setActionError(''); }
    else if (key === 'f2' && modifySelected && selectedEntries.length === 1) { dismissEmptySearch(); void runAction('rename', selectedEntries); }
    else if (key === 'delete' && !event.shiftKey && modifySelected) { dismissEmptySearch(); void runAction('delete', selectedEntries); }
    else if (key === 'f5') { dismissEmptySearch(); refresh(); }
    else if (key === 'enter' && !event.shiftKey && !event.target.closest('button') && selectedEntries.length === 1) {
      if (!event.repeat) activate(selectedEntries[0]);
    } else if (['arrowup', 'arrowdown', 'home', 'end'].includes(key) || grid && ['arrowleft', 'arrowright'].includes(key)) {
      const buttons = Array.from(scroll.current.querySelectorAll('.dwe-row'));
      if (!buttons.length) return;
      const current = buttons.indexOf(event.target.closest('.dwe-row'));
      const start = current < 0 ? buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true') : current;
      let columns = 1;
      if (grid) {
        const first = buttons[0].parentElement.offsetTop;
        while (columns < buttons.length && buttons[columns].parentElement.offsetTop === first) columns++;
      }
      const delta = { arrowup: -columns, arrowdown: columns, arrowleft: -1, arrowright: 1 }[key];
      let next = key === 'home' ? 0 : key === 'end' ? buttons.length - 1 :
        start < 0 ? 0 : Math.max(0, Math.min(buttons.length - 1, start + delta));
      while (buttons[next]?.disabled) next += delta < 0 || key === 'end' ? -1 : 1;
      if (buttons[next]) {
        buttons[next].focus({ preventScroll: true });
        buttons[next].scrollIntoView({ block: 'nearest' });
        select(event, rows[next]);
      }
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  function sideButtonHistory(event) {
    if (event.defaultPrevented || (event.button !== 3 && event.button !== 4)) return;
    const folder = event.currentTarget;
    if (!folder.contains(event.target) || !folder.closest('[data-sidebar-right-panel][data-sidebar-right-open]')) return;
    const target = getTarget();
    if (!target || target.isFloating) return;
    event.preventDefault();
    event.stopPropagation();
    historyStep(event.button === 3 ? -1 : 1);
  }

  function rowKeyboard(event, entry) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat && selectedEntries.length <= 1) activate(entry, event.currentTarget);
      else if (selectedEntries.length > 1) setActionNotice(trExplorer('ui.selectOneItemToOpen'));
    }
  }

  const moreOpen = menu?.source === 'more';
  const visibleMenu = menu ?? leavingMore;
  function moreMenu(event) {
    if (moreOpen) { closeMenu(true); return; }
    const trigger = event.currentTarget;
    const bounds = trigger.getBoundingClientRect();
    setMenu({ source: 'more', trigger, focus: trigger, x: bounds.right, y: bounds.bottom });
  }

  function favoritesPanel(nested = false) {
    const close = nested ? () => closeMenu(true) : closeFavorites;
    return h(Favorites, {
      nested, anchor: favoritesButton, close, folders: favorites, currentPath: path, workspaceMode, root,
      navigate: destination => { navigate(destination); close(); },
      openLocalTab: destination => { openFolderTab(destination, getTarget()?.paneId); close(); },
      removeIcon: icon('close', 18),
    });
  }

  function moreGroups() {
    const choice = (id, label, checked, disabled, glyph, divider = false) => ({
      id, label, checked, disabled, divider, icon: glyph && icon(glyph),
    });
    return [
      ...(favoritesDisplay === 'more' || workspaceButtonDisplay === 'more' ? [{ label: trExplorer('ui.addressBar'), items: [
        ...(favoritesDisplay === 'more' ? [{
          id: 'favorites', label: trExplorer('ui.favorites'), icon: icon('favorites'),
          submenu: { label: trExplorer('ui.favorites'), content: favoritesPanel(true) },
        }] : []),
        ...(workspaceButtonDisplay === 'more' ? [{
          id: 'workspace-scope', label: trExplorer('ui.workspaceOnly'), checked: workspaceMode, toggle: true,
          disabled: !workspace && !workspaceMode, icon: icon(workspaceMode ? 'workspace-scope-active' : 'workspace-scope'),
        }] : []),
      ] }] : []),
      { label: trExplorer('ui.searchAndLocation'), items: [
        { id: 'search', label: searchOpen ? trExplorer('ui.closeSearch') : trExplorer('ui.searchOrFilter'), icon: icon('search') },
        { id: 'home', icon: icon('home'), label: root ? trExplorer('ui.workspaceRoot') : localText(localHomeLabel), disabled: path === root },
        { id: 'workspace', icon: icon('workspace'), label: trExplorer('ui.goToWorkspace'), disabled: !workspace || workspaceMode || samePath(path, workspace) },
        ...(selectedEntries.length ? [{ id: 'composer-text', icon: icon('path'), label: trExplorer('ui.insertPathAsPlainText') }] : []),
        { id: 'view', label: trExplorer('ui.viewOptions'), icon: icon(grid ? 'grid' : 'list'),
          submenu: { label: recursive ? trExplorer('ui.sortAndViewThisPage') : trExplorer('ui.sortAndView'), items: [
            choice('name', trExplorer('ui.sortByName'), !sortByModified, !sortKey),
            choice('time', trExplorer('ui.sortByDateModified'), sortByModified, !sortKey, 'recent'),
            choice('asc', trExplorer('ui.ascending'), !reversed, !sortKey, null, true),
            choice('desc', trExplorer('ui.descending'), reversed, !sortKey),
            choice('list', trExplorer('ui.list'), !grid, !!term, 'list', true),
            choice('grid', trExplorer('ui.largeIcons'), grid, !!term, 'grid'),
          ] } },
      ] },
      { label: trExplorer('ui.manageFiles'), items: [
        { id: 'create-folder', label: trExplorer('host.newFolder'), icon: icon('folder-add'), disabled: !canWriteHere || !!newFolder },
        { id: 'copy', icon: icon('copy'), label: trExplorer('ui.copy'), disabled: !modifySelected },
        { id: 'cut', icon: icon('cut'), label: trExplorer('ui.cut'), disabled: !modifySelected },
        ...(!term ? [{ id: 'paste', label: pasteLabel, icon: icon('paste'), disabled: !canWriteHere }] : []),
        { id: 'rename', icon: icon('edit'), label: trExplorer('ui.rename'), disabled: !modifySelected || selectedEntries.length !== 1 },
        { id: 'delete', icon: icon('delete'), label: trExplorer('ui.delete'), disabled: !modifySelected },
      ] },
    ];
  }

  function runMore(id) {
    if (id === 'search') searchOpen ? exitSearch() : startSearch();
    else if (id === 'home') navigate(root);
    else if (id === 'workspace') navigate(workspace);
    else if (id === 'workspace-scope') toggleWorkspaceMode();
    else if (id === 'composer-text') void sendToComposer(composerItems(selectedEntries), 'text');
    else if (id === 'time' || id === 'name') {
      if (sortKey && sortByModified !== (id === 'time')) {
        changeSortMode(sortKey, id === 'time');
        setDescending(null);
      }
    } else if (id === 'asc' || id === 'desc') {
      if (sortKey) setDescending({ key: sortKey, modified: sortByModified, value: id === 'desc' });
    } else if (id === 'list' || id === 'grid') {
      if (!term) changeView(id);
    } else void runAction(id, selectedEntries);
  }
  const summary = !listingState || listingState.error ? '' : !term ? rows.length + trExplorer('host.items')
    : found.total != null ? found.total + trExplorer('ui.results') : rows.length ? trExplorer('ui.page') + (offset + 1) + '–' + (offset + rows.length) + trExplorer('ui.items') : '';
  const status = actionNotice || (selectedEntries.length ? trExplorer('ui.selected') + selectedEntries.length + trExplorer('ui.items')
    : cutCount && !term ? trExplorer('ui.cut3') + cutCount + trExplorer('ui.itemsReadyToPaste') : summary);
  // Parking a folder or moving it between sessions must not rebuild its
  // entire list. Keep event handlers bound to the latest committed session.
  const rowActions = { showMenu, select, activate, rowKeyboard, drag(event, entry, tab) {
    if (entry.type === 'other') return;
    if (!sessionId) return event.preventDefault();
    startDrag(event, composerItems(dragEntries(entry)), tab);
  } };
  const rowEvents = useRef(rowActions);
  useLayoutEffect(function syncRowEvents() { rowEvents.current = rowActions; });
  // Pause the thumbnail queue once per list. Rebuilding every tile on
  // each tab switch also discarded the cached row elements.
  useLayoutEffect(() => {
    if (grid && scroll.current) setTileListActive(scroll.current, Boolean(sessionId));
  }, [grid, sessionId]);
  // Retain expensive icons, dates and handlers on unchanged rows. The
  // cache belongs to one view configuration and never owns the entries.
  const rowCache = react.useMemo(() => new WeakMap(), [grid, term, localFilter, scope, root]);
  const rowList = react.useMemo(() => {
    const items = rows.map(entry => {
      const cached = rowCache.get(entry);
      const key = cached?.key ?? pathKey(entry.path);
      const pressed = selection.keys.has(key);
      const highlighted = entry === highlightedFile;
      if (cached && cached.pressed === pressed && cached.highlighted === highlighted) return cached.node;
      const node = h('li', { key: entry.path, onContextMenu: event => rowEvents.current.showMenu(event, entry) },
        h('button', {
          type: 'button', className: term ? 'dwe-row dwe-search-hit' : grid ? 'dwe-row dwe-tile' : 'dwe-columns dwe-row',
          ref: highlighted ? highlightedRow : undefined,
          title: term ? entry.path : entry.name, 'aria-pressed': pressed,
          disabled: entry.type === 'other', draggable: !isLinux && entry.type !== 'other',
          [isLinux ? 'onPointerDown' : 'onDragStart']: event => {
            const tab = entry.type === 'file' ? { preview: { absolute: entry.path, name: entry.name, size: entry.size } }
              : { folder: entry.path };
            rowEvents.current.drag(event, entry, tab);
          },
          onClick: event => rowEvents.current.select(event, entry),
          onDoubleClick: event => { if (!selectionModifier(event) && !event.shiftKey) rowEvents.current.activate(entry, event.currentTarget, true); },
          onKeyDown: event => rowEvents.current.rowKeyboard(event, entry),
        },
        term ? fileIcon(entry.name, entry.type) : null,
        term ? h('span', null, h('span', { 'data-dwe-shortcut-file-name': '' }, entry.name),
          h('small', null, localFilter ? entryType(entry) : entry.relative.slice(0, -(entry.name.length + 1)) || (scope === 'tree' ? trExplorer('ui.currentFolder') : trExplorer('ui.workspaceRoot'))))
          : h('span', { className: 'dwe-name' },
            grid ? h(Thumbnail, { path: entry.type === 'file' ? entry.path : null, active: true, root,
                fallback: fileIcon(entry.name, entry.type, 44) }) : fileIcon(entry.name, entry.type, 16),
            h('span', { 'data-dwe-shortcut-file-name': '' }, entry.name)),
        !term && !grid && h('span', { className: 'dwe-meta dwe-type-column' }, entryType(entry)),
        !term && !grid && h('span', { className: 'dwe-meta dwe-time-column' }, formatModified(entry.modifiedAt)),
        !term && !grid && h('span', { className: 'dwe-meta' }, formatSize(entry.size))));
      rowCache.set(entry, { key, pressed, highlighted, node });
      return node;
    });
    // Keep DOM order for keyboard, marquee and reveal. One display lock
    // per batch avoids thousands of visibility checks at every resize.
    const long = !term && items.length > 96;
    const grouped = long && !grid;
    const batches = [];
    if (grouped) for (let i = 0; i < items.length; i += 24) {
      const slice = items.slice(i, i + 24);
      batches.push(h('li', { key: i, role: 'presentation', className: 'dwe-batch',
        style: { '--dwe-batch-size': slice.length } },
      h('ul', { role: 'presentation' }, slice)));
    }
    return h('ul', { className: grid ? 'dwe-entries dwe-grid' : 'dwe-entries',
      'data-dwe-search-results': term ? 'true' : undefined, 'data-dwe-long-list': long || undefined,
      'data-dwe-batched': grouped || undefined, 'aria-label': term ? trExplorer('ui.searchResults') : trExplorer('ui.filesAndFolders') },
    grouped ? batches : items);
  }, [rows, rowCache, grid, term, selection.keys, highlightedFile]);
  const folderContext = preferences?.registry.features.length && folderExtensionContext({
    sessionId, path, root, selection: selectedEntries, refresh,
  });
  return h('div', {
    onClickCapture: dismissSearch, onContextMenuCapture: dismissSearch, onDragEndCapture: dismissSearch,
    className: 'dwe', onKeyDown: keyboard, ref: layout, 'data-preview-open': dockedPreview || undefined,
    'data-dwe-full-browser': Boolean(fullscreenVisit) || undefined,
    'data-dwe-full-preview': (fullscreenVisit && dockedPreview) || undefined,
    'data-dwe-compact-audio': compactAudio || undefined,
    'data-dwe-preview-leaving': Boolean(leaving) || undefined,
    'data-workspace-mode': workspaceMode || undefined, 'data-search-open': searchOpen || undefined,
    'data-dwe-auto-row': highlightedFile ? (grid ? 'grid' : 'list') : undefined,
    style: { '--dwe-upper': compactAudio ? '1fr' : splitRatio * 100 + 'fr',
      '--dwe-lower': compactAudio ? 'min(118px, 44%)' : (1 - splitRatio) * 100 + 'fr', '--dwe-reader-share': 1 - splitRatio },
  },
    h('div', { className: 'dwe-folder', 'aria-label': trExplorer('ui.localFiles'), onAuxClickCapture: sideButtonHistory },
      h('div', { className: 'dwe-address-bar' },
        h('div', {
          ref: pathField, className: 'dwe-path-field', 'data-editing': editing || undefined,
          onClick: event => {
            if (!editing && !event.target.closest('button')) setEditor(path ?? '');
          },
        },
          editing ? h('form', { className: 'dwe-address', onSubmit: submitPath },
            h('input', {
              type: 'text', 'aria-label': trExplorer('ui.enterALocalPath'), placeholder: localText(pathPlaceholder), ref: input,
              value: editor, onChange: event => { setEditor(event.target.value); setPathError(''); },
              readOnly: locating, spellCheck: false,
            }))
            : h(Breadcrumb, { path, navigate, dragFolder, showPathMenu, workspaceMode, root }),
          tool('star', favorited ? trExplorer('ui.removeFolderFromFavorites') : trExplorer('ui.addFolderToFavorites'), () => toggleFavorite(path), !path, favorited)),
        favoritesDisplay !== 'more' && h('button', {
          type: 'button', className: 'dwe-tool dwe-expanding-tool dwe-favorites-tool', 'aria-label': trExplorer('ui.favorites'), 'data-dwe-tool': 'favorites',
          'data-dwe-label-display': favoritesDisplay,
          ref: favoritesButton, 'aria-expanded': favoritesOpen, onClick: () => setFavoritesOpen(open => !open),
        }, h('span', { className: 'dwe-expanding-icon' }, icon('favorites')),
        h('span', { className: 'dwe-expanding-label', 'aria-hidden': true }, h('span', null, trExplorer('ui.favorites')))),
        workspaceButtonDisplay !== 'more' && h('button', {
          type: 'button', className: 'dwe-tool dwe-expanding-tool dwe-scope-tool', 'aria-label': trExplorer('ui.workspaceOnly'), 'data-dwe-tool': 'scope',
          title: workspaceMode ? trExplorer('ui.leaveWorkspaceMode') : trExplorer('ui.workspaceOnly'), 'data-dwe-label-display': workspaceButtonDisplay,
          'aria-pressed': workspaceMode, disabled: !workspace && !workspaceMode, onClick: toggleWorkspaceMode,
        }, h('span', { className: 'dwe-expanding-icon' }, icon(workspaceMode ? 'workspace-scope-active' : 'workspace-scope')),
        h('span', { className: 'dwe-expanding-label', 'aria-hidden': true }, h('span', null, trExplorer('ui.workspaceOnly'))))),
      h('div', { className: 'dwe-toolbar', onContextMenu: showBarMenu },
        h('div', { className: 'dwe-nav dwe-toolbar-navigation' },
          tool('back', returnPoint ? trExplorer('ui.backToResultsAlt') : trExplorer('ui.backAlt'), () => historyStep(-1), !searchOpen && !returnPoint && history.index === 0),
          tool('forward', trExplorer('ui.forwardAlt'), () => historyStep(1), history.index === history.paths.length - 1),
          tool('up', trExplorer('ui.upAlt'), goUp, !path || path === root),
          tool('refresh', trExplorer('ui.refreshFolder'), refresh),
          showComputer && tool('home', workspaceMode ? trExplorer('ui.workspaceModePreventsReturningTo') + localText(localHomeLabel) : trExplorer('ui.returnTo') + localText(localHomeLabel),
            () => navigate(null), workspaceMode || (!path && !searchOpen)),
          showWorkspace && tool('workspace', trExplorer('ui.backToWorkspace'), () => navigate(workspaceRoot),
            !workspaceRoot || (!searchOpen && samePath(path, workspaceRoot)))),
        h('div', { className: 'dwe-nav dwe-commands' },
          tool('copy', trExplorer('ui.copy'), () => runAction('copy', selectedEntries), !modifySelected),
          tool('cut', trExplorer('ui.cut'), () => runAction('cut', selectedEntries), !modifySelected),
          !term && tool('paste', pasteLabel, () => runAction('paste'), !canWriteHere),
          tool('delete', trExplorer('ui.delete'), () => runAction('delete', selectedEntries), !modifySelected),
          h(ExtensionButtons, { preferences, area: extensionAreas.fileToolbar, context: folderContext, onError: setActionError }),
          tool('more', trExplorer('ui.moreActions'), moreMenu, false, undefined, moreOpen))),
      sessionId && favoritesDisplay !== 'more' && favoritesOpen && favoritesPanel(),
      h('div', { className: 'dwe-folder-content' },
        searchOpen && h('div', { className: 'dwe-search-bar' },
          h('div', { className: 'dwe-search' }, icon('search', 16),
          h('button', {
            type: 'button', className: 'dwe-search-scope', 'aria-label': trExplorer('ui.searchScope') + scopeLabel,
            'aria-haspopup': 'menu', 'aria-expanded': scopeOpen, title: scope === 'workspace' ? workspaceRoot : scopeLabel,
            onClick: event => {
              if (scopeOpen) { closeMenu(true); return; }
              const trigger = event.currentTarget;
              setMenu({ source: 'search-scope', trigger, focus: trigger });
            },
            onKeyDown: event => {
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              event.preventDefault();
              event.stopPropagation();
              if (!scopeOpen) event.currentTarget.click();
            },
          }, h('span', null, scopeLabel), icon('chevron', 12)),
          h('input', { type: 'search', ref: searchField, 'aria-label': trExplorer('ui.searchFilesOrFolders'),
            placeholder: trExplorer('ui.searchByName'), maxLength: 256, spellCheck: false, value: search,
            onChange: event => editSearch(event.target.value),
            onKeyDown: event => {
              if (event.nativeEvent?.isComposing) return;
              if (event.key === 'Escape') exitSearch();
              else if (event.key === 'ArrowDown' || event.key === 'Enter') {
                const first = scroll.current.querySelector('.dwe-row:not(:disabled)');
                if (first) { first.focus(); first.click(); }
              } else return;
              event.preventDefault();
              event.stopPropagation();
            } }),
          search && h(IconButton, { name: 'close', toolId: 'clear-search', label: trExplorer('ui.clearInput'),
            onClick: () => { editSearch(''); searchField.current?.focus(); } })),
          h('button', { type: 'button', className: 'dwe-exit-search', title: trExplorer('ui.exitSearchEsc'),
            'aria-label': trExplorer('ui.exitSearch'), onClick: () => exitSearch() }, trExplorer('ui.exitSearch'))),
        (pathError || actionError) && h('div', { className: 'dwe-feedback dwe-error', role: 'alert' },
          h('span', null, pathError || actionError), tool('close', trExplorer('ui.dismiss'), () => { setActionError(''); setPathError(''); })),
        failure && h('div', { className: 'dwe-feedback', role: 'alert' },
          h('details', null, h('summary', null, trExplorer('ui.completed') + failure.completed + trExplorer('ui.itemsFailed') + failure.failed + trExplorer('ui.items')),
            h('p', null, failure.message || trExplorer('ui.checkPermissionsFilesInUseAnd')),
            failure.failures?.map(file => h('div', { key: file }, file, failure.reasons?.[file] ? ' · ' + failure.reasons[file] : ''))),
          failure.failures?.length > 0 && failure.root === root &&
            (failure.recycle || (!term && failure.retry)) && h('button', { type: 'button', disabled: working,
              title: failure.recycle ? trExplorer('ui.confirmMovingToTrashAgain') : trExplorer('ui.pasteInto') + failure.destination,
              onClick: () => failure.recycle
                ? runAction('delete', failure.failures.map(path => ({ path, name: pathName(path) })))
                : runAction('paste', [], failure.destination, failure.retry) }, trExplorer('ui.retryFailedItems')),
          tool('close', trExplorer('ui.dismiss'), () => setFailure(null))),
        h('div', { className: 'dwe-list', ref: scroll, onPointerDown: startMarquee, tabIndex: -1, 'aria-busy': term ? !found : Boolean(!ready && (!workspaceMode || root)),
          onClick: event => {
            if (!selectionModifier(event) && !event.shiftKey && !event.target.closest?.('.dwe-row, .dwe-new-folder, button')) {
              dismissEmptySearch();
              setSelection(emptySelection);
            }
          },
          onContextMenu: event => showMenu(event) },
          newFolder && h(NewFolderRow, { draft: newFolder, create: commitFolder,
            cancel: () => { setNewFolder(null); scroll.current?.focus(); } }),
          !term && !grid && h('div', { className: 'dwe-columns dwe-head' }, headerBackdrop(),
            h('span', null, trExplorer('ui.name')), h('span', { className: 'dwe-type-column' }, trExplorer('ui.type')),
            h('span', { className: 'dwe-time-column' }, trExplorer('ui.modified')), h('span', null, trExplorer('ui.size'))),
          workspaceMode && !root ? h('p', { className: 'dwe-message' }, trExplorer('ui.noLocalWorkspaceInThisConversation'))
            : !listingState ? h('p', { className: 'dwe-message', role: 'status' }, term ? trExplorer('ui.searching') : trExplorer('ui.reading'))
            : listingState.error ? h('div', { className: 'dwe-message dwe-error', role: 'alert' }, listingState.error,
                h('button', { type: 'button', onClick: refresh }, trExplorer('ui.retry')))
            : !rows.length ? h('p', { className: 'dwe-message' }, term ? trExplorer('ui.noMatchingItems') : path ? trExplorer('ui.thisFolderIsEmpty') : trExplorer('ui.noLocalDrivesAvailable'))
            : rowList,
          !term && listingState?.truncated && h('div', { className: 'dwe-message dwe-limit', role: 'status' },
            trExplorer('ui.showingFirst') + limit + trExplorer('ui.items'),
            limit < 10000 && h('button', { type: 'button', onClick: () => {
              pendingScroll.current = scroll.current.scrollTop;
              setLimit(value => value + 2000);
              refresh();
            } }, trExplorer('ui.loadMore')),
            limit >= 10000 && trExplorer('ui.useWorkspaceSearchOrTheSystem')))),
      h('footer', { className: 'dwe-status-bar', onContextMenu: showBarMenu },
        h('span', { className: 'dwe-status', role: 'status', title: status + (found?.skipped ? trExplorer('ui.skipped') + found.skipped + trExplorer('ui.unreadableFolders') : '') },
          status, found?.skipped > 0 && trExplorer('ui.skipped2') + found.skipped),
        term && h('nav', { className: 'dwe-search-pages', 'aria-label': trExplorer('ui.searchPages') },
          h(IconButton, { name: 'back', toolId: 'page-prev', label: trExplorer('ui.previousPage'), onClick: () => turnPage(-1), disabled: !found || !offset }),
          h('span', { 'aria-live': 'polite' }, pageCount == null ? trExplorer('ui.pageNumber', { n: pageNumber }) : pageNumber + ' / ' + pageCount),
          h(IconButton, { name: 'forward', toolId: 'page-next', label: trExplorer('ui.nextPage'), onClick: () => turnPage(1), disabled: !found?.hasMore })),
        h(ExtensionButtons, { preferences, area: extensionAreas.fileFooter, context: folderContext, onError: setActionError }),
        tool('preview', previewOpen ? trExplorer('ui.hidePreviewPane') : trExplorer('ui.showPreviewPane'), previewToggle,
          toggleDisabled, previewOpen))),
    dockedPreview && h(PreviewDivider, { root: layout, ratio: splitRatio, setRatio: audioSplit ? value => {
      const height = layout.current?.clientHeight;
      const initial = height ? 1 - Math.min(.44, 118 / height) : splitMax;
      const next = typeof value === 'function' ? value(audioRatio ?? initial) : value;
      setAudioRatio(next >= initial ? null : next);
    } : setSplitRatio, audio: Boolean(audioSplit) }),
    keepMounted && h('div', { className: 'dwe-preview-mount', hidden: !dockedPreview, inert: leaving ? true : undefined, ref: previewMount }),
    keepMounted && reactDom.createPortal(h('section', { className: 'dwe-preview', 'aria-label': trExplorer('ui.filePreview') },
      emptyPane && h('div', { className: 'dwe-preview-empty' }, trExplorer('ui.clickToPreview')),
      !emptyPane && h('header', { className: 'dwe-preview-bar', 'data-dwe-sheet-header': isOfficeSheet(shownPreview?.name) || undefined,
        'data-dwe-media-header': Boolean(mediaPreview) || undefined },
        displayed && h('div', { ref: inlineLabel, className: 'dwe-inline-file' },
          h(PreviewFileLabel, {
            key: displayed.id, item: displayed, canDragOut: Boolean(sessionId),
            labelRef: previewLabel, startPreviewDrag,
            onLocate: file => locateFile(file.absolute, file.name),
            onOpen: sessionId ? (file, source, doubleClick) => activate({ ...file, type: 'file', path: file.absolute }, source, doubleClick) : undefined,
            contextMenu: (event, tab) => previewMenu.show(event, { ...tab, root: shownRoot }),
          }),
          canPreview && h('div', { className: 'dwe-preview-float-controls' },
            h('button', {
              type: 'button', title: shortcutLabel, 'aria-label': shortcutLabel, 'aria-pressed': shortcutAdded,
              'data-dwe-float-action': 'preview-add-shortcut', onClick: () => openPreviewAs('minimized'),
            }, icon(shortcutAdded ? 'preview-shortcut-added' : pinGlyph, 16)))),
        canPreview && h('div', { className: 'dwe-preview-float-controls', role: 'group', 'aria-label': trExplorer('ui.previewWindowActions') },
          h(PreviewWindowButtons, {
            closeLabel: trExplorer('ui.closeCurrentPreview'), closeInMenu: true, menuPlacement: 'left',
            fileActions: () => previewMenu.actions({ ...displayed, root: shownRoot }, true),
            locateNew: () => openFileTab(shownPreview),
            openFloat: () => openPreviewAs('window'),
            maximize: () => openPreviewAs('maximized'), close: closePreview,
          }))),
      h('div', { className: 'dwe-preview-body', hidden: emptyPane },
        h('div', { ref: previewAnchor, className: 'dwe-preview-anchor' }),
        !emptyPane && previewMenu.render,
        canPreview && !mediaElsewhere && h(PreviewExtensionButtons, { preferences, sessionId, file: shownPreview, mode: 'inline' })),
      canPreview && inlineSurface && inlineVisible && h(InlinePreviewLoadingCover, {
        key: inlineSurface.key, file: shownPreview, surface: inlineSurface,
      })), previewPane),
    sessionId && visibleMenu && h(FileMenu, {
      key: visibleMenu.source === 'more' ? 'toolbar' : 'context',
      menu: visibleMenu, close: closeMenu, invoke: runMenuAction,
      closing: !menu, onExited: setLeavingMore,
      label: scopeOpen ? trExplorer('ui.searchScope2') : visibleMenu.source === 'more' ? trExplorer('ui.moreActions') : menu.entries?.length > 1 ? trExplorer('ui.selected') + menu.entries.length + trExplorer('ui.items') : trExplorer('ui.fileActions'),
      caption: menu?.entries?.length > 1 ? trExplorer('ui.selected') + menu.entries.length + trExplorer('ui.items') : undefined,
      groups: scopeOpen ? [{ label: trExplorer('ui.searchScope2'), items: scopeOptions.map(item => ({
        ...item, checked: item.id === scope,
      })) }] : visibleMenu.source === 'more' ? moreGroups() : [
      { label: trExplorer('ui.chatActions'), items: menu.source === 'breadcrumb'
        ? conversationActions.filter(({ id }) => id === 'composer-path') : conversationActions },
      { label: trExplorer('ui.openWith'), items: menu.source === 'breadcrumb' ? [] : openActions },
      { label: trExplorer('ui.manageFiles'), items: menu.source === 'breadcrumb'
        ? [revealAction, ...actions.filter(({ id }) => id === 'path')] : actions },
    ] }),
    sessionId && renaming && h(RenameDialog, { entry: renaming, close: () => setRenaming(null), rename: renameEntry }),
    sessionId && deleting && h(DeleteDialog, { entries: deleting, close: () => setDeleting(null), remove: deleteEntry }),
  );
}

function NewFolderRow({ draft, create, cancel }) {
  const [name, setName] = useState(draft.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  useLayoutEffect(() => { input.current.focus(); input.current.select(); }, []);
  return h('form', { className: 'dwe-new-folder', onKeyDown: event => {
    if (event.key === 'Escape' && !event.nativeEvent.isComposing && !busy) { event.preventDefault(); cancel(); }
    event.stopPropagation();
  }, onSubmit: async event => {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    try { await create(name); }
    catch (e) { setBusy(false); setError(e.message); input.current?.focus(); }
  } }, icon('file-folder', 18), h('input', { ref: input, value: name, 'aria-label': trExplorer('ui.newFolderName'), readOnly: busy,
    onChange: event => { setName(event.target.value); setError(''); } }),
    h('button', { type: 'submit', disabled: busy || !name.trim() }, busy ? trExplorer('ui.creating') : trExplorer('ui.create')),
    h('button', { type: 'button', disabled: busy, onClick: cancel }, trExplorer('ui.cancel')),
    error && h('span', { className: 'dwe-error', role: 'alert' }, error));
}

export function ExplorerTitle({ path, workspaceMode, autoCollapse, label, tabAction }) {
    useExplorerLocale();
  const [menu, setMenu] = useState(null);
  useEffect(() => setMenu(null), [path]);
  const showMenu = event => {
    event.preventDefault();
    event.stopPropagation();
    const focus = event.currentTarget.closest('[data-dockkit-tab]');
    setMenu({ path, x: event.clientX, y: event.clientY, focus });
  };
  function close(restore) {
    if (restore === true) menu?.focus?.focus({ preventScroll: true });
    setMenu(null);
  }
  const name = label || (path === null ? localText(localHomeLabel) : pathName(path));
  return h(react.Fragment, null, h('span', { 'data-dwe-tab-title': '', onContextMenu: path && tabAction ? showMenu : undefined, 'data-dwe-workspace-tab': workspaceMode || undefined,
    'data-dwe-workspace-fold': workspaceMode && autoCollapse || undefined, title: path ?? name },
    workspaceMode ? icon('file-folder-workspace', 16) : fileIcon('', 'directory'), h('span', null, name)),
    menu && menu.path === path && h(FileMenu, { menu, close, label: trExplorer('ui.folderTab'), caption: name,
      groups: [{ label: trExplorer('ui.folder'), items: [
        { id: 'path', icon: icon('path'), label: trExplorer('ui.copyFolderPath') },
        { id: 'reveal', icon: icon('reveal'), label: trExplorer('ui.showIn', { app: localText(fileManagerLabel) }) },
      ] }], invoke: id => { close(true); void tabAction(id); } }));
}
