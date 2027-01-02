import { browserId, copyPathText } from '../browser-tools.js';
import { useExplorerLocale, t as trExplorer, localText, installLocale } from '../locales/index.js';
import { installConversationHistory, observeSidebarColumn } from './conversation-layout.js';
import { createPanelStack } from './panel-stack.js';
import { installCompactDrawer } from './compact-drawer.js';
import { HiddenPreviewTabs } from '../ui/preview-pin.js';
import { PreviewFloatControls, PreviewFloatDock } from '../ui/preview-float-dock.js';
import { initialSnapBounds } from './preview-float-snap.js';
import { createPreviewFloatDock } from './preview-float-dock.js';
import { dockKitFloatRect, visibleFloatRect, watchFloatHeight, installFloatEdges, placePreviewFloat, previewFloatViewport, previewFloatCenter, previewFloatSize } from './preview-float-size.js';
import { Preview, PreviewBoundary } from '../ui/preview.js';
import { removeStackPreviews } from '../ui/preview-stack.js';
import { loadSidebarLayout, saveSidebarLayout, savedBrowserState, sessionExpansion, applyExpansion, waitForSidebarOpen } from './sidebar-layout-state.js';
import { distinctNames, openSystemFile } from '../ui/file-commands.js';
import { RecoveryContext } from '../ui/preview-unavailable.js';
import { Explorer, ExplorerTitle } from '../ui/explorer.js';
import { ExplorerPreferences } from '../ui/preferences.js';
import { explorerCss } from '../ui/styles.js';
import { installScrollThumbs } from '../ui/scroll-thumbs.js';
import { scrollHorizontally, scrollSidebarTabs } from '../ui/horizontal-wheel.js';
import { localPath, parentOf, pathKey, resourceAddress, samePath, sessionFilePath, underPath } from '../ui/navigation.js';
import { localHomeLabel } from '../ui/platform.js';
import { isDesktopFilesPage, isStandaloneFilesPage, isRemoteFilesPage } from '../desktop-capability.js';
import { renameFavorites } from '../ui/favorites.js';
import { sendComposerFiles, installConversationPathDrop } from '../ui/composer-drop.js';
import { insertPreviewQuote } from '../ui/preview-quote.js';
import { MessageQuote, quoteNodeId, quoteRule } from '../ui/quote-message.js';
import { disks } from '../ui/workspace.js';
import { FilePreviewTab, FilePreviewTitle, readLegacyPreviewAddress } from '../ui/preview-tab.js';
import { isPlaybackFile, movePreview } from '../ui/preview-surface.js';
import { watchReader, setReaderReady, firstReaderPaint, parkHost, rememberFolderScroll, pauseFolder, restoreFolderScroll } from '../ui/reading-state.js';
import { audioType } from '../audio-types.js';
import { thumbnailType } from '../thumbnail-types.js';
import { stopMusic } from '../ui/music-player.js';
import { installSidebarMotion } from './sidebar-motion.js';
import { installSidebarWidth, sidebarTrackWidth } from './sidebar-width.js';
import { installEmptySidebarRecovery, installSidebarClose, ordinaryTabs, protectedGuides } from './sidebar-close.js';
import { installSidebarFade } from './sidebar-fade.js';
import { installSidebarTabInteractions } from './sidebar-tab-drag.js';
import { installSidebarHeaderControls } from './sidebar-header-controls.js';
import { mergeSidebarPane, previewSnapSide, splitDockPair } from './sidebar-split.js';
import { captureSidebarPlacement, isFloatingPane, matchFolderTabs, restoreSidebarPlacement } from './preview-windows.js';
import { canReturnToBrowser, collectionKey, createPreviewCollections, isCollectionAddress, isPreviewTab, newCollectionAddress, normalizePreviewFile, PREVIEW_KIND } from './preview-collections.js';
import { installDesktopPreviewDrop } from './preview-drop.js';
import { installMouseGestures } from './mouse-gestures.js';
import { createPreferences } from './preferences.js';
import { cardIconMarkup, cardIconRatio, cardIconViewBox } from '../ui/card-icon.js';
import { myPcIconMarkup, myPcIconRatio, myPcIconViewBox } from '../ui/my-pc-icon.js';
import { icon } from '../ui/interface-icon.js';
import { installExtensionEffects } from '../extensions/registry.js';
import { createNativeFileOpener } from './native-file-open.js';

import { bindWorkspaceFiles, resolveChatClick, statSessionFile } from './session-file.js';
import { installConversationFileMenu } from './conversation-file-menu.js';
import { FileComparison } from '../ui/file-comparison.js';
import { changesReviewPrefix, createReviewLinks, createReviewWindows, reviewTarget, reviewTurn } from './change-review.js';
import { changedFileButton, installConversationDrop } from './conversation-drop.js';

const id = 'dsh-workspace-explorer';
// The kind our pages are drawn into. DSH's tab registry lets exactly one `extension`
// hold a kind (two in the same band is a wiring mistake and throws), and `files` is
// the kind every files provider wants: claiming it here used to make a second files
// provider register dsh-better-sidebar's `tab kind "files" is already registered
// (extension)`. Our kind is ours alone, so nothing can collide, and the tree, the
// preview and every interaction are identical either way.
const OWN_KIND = 'dsh-workspace-explorer';
const inject = ['slots'];
const h = react.createElement;
const instancePrefix = 'dsh-resource://workspace-explorer/tab/';
const computerPrefix = instancePrefix + 'computer/';
const PREVIEW_WINDOW_KIND = 'dsh-workspace-explorer-preview-window';

function browseGroup(tabScope, sessionId, workspace) {
  if (tabScope === 'global') return 'global';
  if (tabScope === 'workspace' && workspace) return 'workspace:' + pathKey(workspace);
  return tabScope + ':session:' + sessionId;
}

/**
 * The guide card's 标志. Guide entries take an icon *component* (`entry.icon` is rendered as
 * `<Icon size={…} />`), so a picture has to arrive as a component too.
 *
 * It is drawn as an inline <svg> rather than an <img>: the vector is rasterised at the 26px it is
 * actually shown at, while a bitmap would be decoded at its own resolution (~167 KiB for the old
 * 233x183 PNG) and only then scaled down to 26. The markup is inlined by
 * scripts/make-card-icon.mjs because the bundle cannot serve files at runtime.
 */
function CardIcon({ size = 26, className, computer = false }) {
  return h('svg', {
    className,
    viewBox: computer ? myPcIconViewBox : cardIconViewBox,
    width: Math.round(size * (computer ? myPcIconRatio : cardIconRatio) * 100) / 100,
    height: size,
    role: 'img',
    'aria-hidden': 'true',
    focusable: 'false',
    style: { display: 'block' },
    dangerouslySetInnerHTML: { __html: computer ? myPcIconMarkup : cardIconMarkup },
  });
}


function apply(ctx) {
  installLocale(ctx);
  const preferences = createPreferences();
  function Settings() {
    useExplorerLocale();
    return h(ExplorerPreferences, { preferences });
  }
  function SettingsIcon({ size = 16 }) { return icon('settings-explorer', size); }
  ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id, label: () => trExplorer('ui.fileExplorer'), order: 30,
  }, Settings)));
  ctx.effect(() => ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon', id,
  }, SettingsIcon)));
  if (!isDesktopFilesPage(location) && !isStandaloneFilesPage(location) && !isRemoteFilesPage(location)) return;

  ctx.inject(['sidebarRightTabs', 'sidebarRight', 'remote', 'conversation', 'sessions'], (scope) => {
    const sidebar = scope.sidebarRight;
    let sidebarWidth, compactDrawer;
    const bindings = new Map();
    const folderTabs = new Map();
    const previousDockedTabs = new Map();

    const inactiveGroups = new Map();
    const listeners = new Set();
    const previews = createPreviewCollections(sidebar, openNextToActive, notify);
    const initialFloatFits = new WeakMap();
    const placedFloatFrames = new WeakMap();
    let previewSidebarFrame;
    const floatDockHost = document.createElement('div');
    floatDockHost.className = 'dwe-preview-float-dock';
    const parking = document.createElement('div');
    parking.className = 'dwe-parked-hosts';
    parking.inert = true;
    parking.setAttribute('aria-hidden', 'true');
    const floatDock = createPreviewFloatDock({
      parking,
      snap: {
        begin: entry => initialFloatFits.delete(entry),
        defaultSize: (entry, viewport) => previewFloatPlacement(undefined, undefined, true, activeFloatItem(entry), viewport),
        commit(entry, box) {
          if (entry.sessionId !== sidebar.mounted.getSnapshot()) return;
          const pane = previewPaneFor(entry);
          if (pane?.host !== 'float' || pane.id !== entry.target?.paneId) return;
          const { x, y, width, height } = box;
          sidebar.actionsFor?.(entry.sessionId)?.resizeFloat?.(entry.sessionId, pane.id,
            dockKitFloatRect({ x, y, width, height }, previewFloatViewport()));
          capturePresentation(entry.sessionId);
          scheduleLayoutSave();
        },
      },
      focus: entry => {
        if (entry.sessionId === sidebar.mounted.getSnapshot()) sidebar.focus(entry.tabId);
      },
      close: closePreviewShortcut,
      persist: entry => { if (!entry.review) previews.persistWindow(entry); },
      pin: entry => previews.setPinned(entry, true),
      onMinimize: entry => initialFloatFits.delete(entry),
      onRestore: restorePreviewFloatPosition,
      motionEnabled: () => preferences.get().motionEnabled,
    });
    const reviews = createReviewWindows(sidebar, floatDock, positionPreviewFloat);
    const links = createReviewLinks(sidebar.mounted, changedFileButton, row => pathKey(changedFilePath(row)));
    let resolveRow;
    function ReviewLink({ absolute }) {
      useExplorerLocale();
      const key = pathKey(localPath(absolute));
      const source = react.useSyncExternalStore(links.subscribe, () => links.get(key));
      return source ? h(FileComparison, { key, source, resolve: () => {
        const current = links.get(key);
        if (current instanceof Element) return resolveRow?.(current);
        return current;
      } }) : null;
    }
    let sidebarPlacement;
    let placingPreview = false;
    let previewSurfacesRevision = 0;
    const surfaceListeners = new Set();
    function subscribeSurfaces(listener) {
      surfaceListeners.add(listener);
      return () => surfaceListeners.delete(listener);
    }
    function refreshSurfaces() {
      previewSurfacesRevision++;
      for (const listener of surfaceListeners) listener();
    }
    const surfaceParking = document.createElement('div');
    surfaceParking.className = 'dwe-parked-preview-surfaces';
    surfaceParking.inert = true;
    surfaceParking.setAttribute('aria-hidden', 'true');
    let viewList = [];
    let labeledViews;
    const folderLabels = new WeakMap();
    function folderLabel(view) {
      if (!view) return '';
      if (labeledViews !== viewList) {
        const labels = distinctNames(viewList.map(item => item.path));
        viewList.forEach((item, index) => folderLabels.set(item, labels[index]));
        labeledViews = viewList;
      }
      return folderLabels.get(view) ?? '';
    }
    let activeView;
    let presentedSession;
    let presentedGroup;
    const panelStack = createPanelStack(() => sidebarWidth, () => presentedGroup, sidebar, scheduleLayoutSave);
    let workspace;
    let expanded;
    let waitingForDock;
    function stopWaiting() {
      waitingForDock?.();
      waitingForDock = undefined;
    }
    let fileFocused = false;
    let projecting = false;
    let detached = false;
    let captureQueued = false;
    let notificationQueued = false;
    let legacyMigrationQueued = false;
    let saveTimer;
    let handoffFrame;
    let handoffAnimation;
    const tabKind = OWN_KIND;

    function getInput(sessionId) {
      if (!sessionId || sessionId !== sidebar.mounted.getSnapshot()) return;
      const session = scope.get('sessions').scope(sessionId);
      return session && scope.get('conversation').input.for(session);
    }

    function sendQuote(file, selection) {
      const sessionId = sidebar.mounted.getSnapshot();
      return Boolean(sessionId && insertPreviewQuote(getInput(sessionId), file, selection));
    }

    scope.inject(['uiConversation'], (conversationScope) => {
      conversationScope.effect(() => conversationScope.uiConversation.userText.register(quoteRule));
      conversationScope.effect(() => scope.slots.inject('conversation.user.text.node', () => scope.slots.register({
        name: 'conversation.user.text.node', key: quoteNodeId,
      }, (props) => h(MessageQuote, { ...props, openFile: openQuotedFile }))));
    });

    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    function saveLayout() {
      clearTimeout(saveTimer);
      if (projecting || detached) return;
      saveSidebarLayout(presentedGroup, { viewList, activeView, sidebarPlacement, expanded, fileFocused });
    }

    function scheduleLayoutSave() {
      if (projecting || detached || !presentedGroup) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveLayout, 150);
    }

    function notify(save = true) {
      if (save) scheduleLayoutSave();
      // Rebuilding a split emits one native callback per tab. Subscribers
      // should see one coherent snapshot, never a half-projected group.
      if (projecting || detached) {
        if (!notificationQueued) {
          notificationQueued = true;
          queueMicrotask(() => {
            if (!notificationQueued) return;
            notificationQueued = false;
            for (const listener of listeners) listener();
          });
        }
        return;
      }
      notificationQueued = false;
      for (const listener of listeners) listener();
    }

    function filesIn(sessionId) {
      return sidebar.openTabs.getSnapshot().filter(tab => tab.sessionId === sessionId && tab.kind === tabKind);
    }

    function viewHasVisibleReader(view) {
      // The manual pane can be open with its previous reader still cached.
      // Returning a float must reselect that file before handing it back.
      return view.saved.visiblePreview && view.saved.state?.pane?.key != null;
    }

    function createView(initialPath, initialWorkspaceRoot = null, savedAddress) {
      const host = document.createElement('div');
      host.className = 'dwe-host';
      const address = savedAddress ?? (initialPath === null ? computerPrefix : instancePrefix) + browserId();
      const previewPane = document.createElement('div');
      previewPane.className = 'dwe-preview-pane-host';
      const view = { host, address, path: initialPath ?? null, initialPath,
        initialWorkspaceRoot, workspaceRoot: initialWorkspaceRoot, saved: {},
        previewPane, save: scheduleLayoutSave };
      const targetListeners = new Set();
      view.subscribeTarget = listener => {
        targetListeners.add(listener);
        return () => targetListeners.delete(listener);
      };
      view.setTarget = target => {
        if (target) view.visited = true;
        view.target = target;
        for (const listener of targetListeners) listener();
      };
      view.getTarget = () => view.target;
      view.withOrigin = file => {
        if (file.origin) return file;
        const local = view.saved.state?.localHistory;
        return {
          ...file, origin: view.address, originFolder: view.path, originWorkspace: view.workspaceRoot,
          originOutsideFolder: local?.paths[local.index],
        };
      };
      view.openPreviewFiles = (files, root, paneId, sessionId, address) =>
        openPreviewFiles(files.map(view.withOrigin), root, paneId, sessionId, address);
      view.onPath = (path, root) => {
        if (view.path === path && view.workspaceRoot === root) return;
        view.workspaceRoot = root;
        view.path = path;
        labeledViews = undefined;
        notify();
      };
      view.bindFileActions = actions => {
        view.fileActions = actions;
        if (view.pendingLocation) {
          const file = view.pendingLocation;
          view.pendingLocation = undefined;
          actions.locate(file.absolute, file.name);
        }
        if (view.pendingPreview) {
          const preview = view.pendingPreview;
          view.pendingPreview = undefined;
          actions.reveal(...preview);
        }
        return () => { view.fileActions = undefined; };
      };
      view.bindInlinePreview = preview => {
        view.inlinePreview = preview;
        preview.item.surface.inlineOwner = view;
        refreshSurfaces();
        const returned = previews.entries().find(entry => entry.returningTo === view
          && entry.stack.tabs.some(item => item.surface === preview.item.surface));
        if (returned) queueMicrotask(() => {
          if (view.inlinePreview?.item.surface !== preview.item.surface || returned.returningTo !== view) return;
          returned.returningTo = undefined;
          const item = returned.stack.tabs.find(item => item.surface === preview.item.surface);
          if (item) previews.close(returned, item.id);
        });
        return () => {
          if (preview.item.surface.inlineOwner === view) delete preview.item.surface.inlineOwner;
          view.inlinePreview = undefined;
          refreshSurfaces();
        };
      };
      return view;
    }

    function boundView(sessionId, tabId) {
      return sessionId === presentedSession ? bindings.get(tabId) : undefined;
    }

    function rememberPresentation() {
      if (waitingForDock) return;
      if (projecting || detached || !presentedSession || sidebar.mounted.getSnapshot() !== presentedSession) return;
      if (!placingPreview) settleDockedPreviews();
      const tab = sidebar.active();
      const view = tab && bindings.get(tab.id);
      if (view) activeView = view;
      fileFocused = Boolean(view);
      const wasExpanded = expanded;
      expanded = sidebar.isExpanded();
      if (wasExpanded !== expanded) notify(false);
      const layout = sidebar.mountedSurface?.()?.layout;
      for (const pane of Object.values(layout?.nodes ?? {})) {
        const active = layout.tabs[pane.activeTabId];
        if (pane.host === 'dock' && active && !isPreviewTab(active)) previousDockedTabs.set(pane.id, active.id);
      }
      sidebarPlacement = captureSidebarPlacement(layout, id => {
        const tab = layout.tabs[id];
        return !isPreviewTab(tab) ? bindings.get(id)?.address : undefined;
      });
      if (sidebarPlacement && compactDrawer?.temporaryMode(presentedSession)) sidebarPlacement.mode = 'push';
      scheduleLayoutSave();
    }

    function rememberOrder(sessionId) {
      if (viewList.length < 2) return;
      const selector = '[data-sidebar-right-session="' + CSS.escape(sessionId) + '"] [data-dockkit-tab]';
      const ordered = new Set();
      const owner = activeView?.host.closest?.('[data-sidebar-right-session]');
      const chips = owner?.dataset.sidebarRightSession === sessionId
        ? owner.querySelectorAll('[data-dockkit-tab]') : document.querySelectorAll(selector);
      for (const chip of chips) {
        const view = bindings.get(chip.dataset.dockkitTab);
        if (view) ordered.add(view);
      }
      const next = [...ordered, ...viewList.filter(view => !ordered.has(view))];
      if (next.some((view, index) => view !== viewList[index])) {
        viewList = next;
        notify();
      }
    }

    function capturePresentation(sessionId) {
      if (sessionId !== presentedSession || detached || projecting || captureQueued) return;
      captureQueued = true;
      queueMicrotask(() => {
        captureQueued = false;
        if (presentedSession !== sessionId || sidebar.mounted.getSnapshot() !== sessionId) return;
        rememberPresentation();
        rememberOrder(sessionId);
      });
    }

    function migrateLegacyPreviews() {
      if (legacyMigrationQueued) return;
      legacyMigrationQueued = true;
      queueMicrotask(() => {
        legacyMigrationQueued = false;
        const sessionId = presentedSession;
        if (!sessionId || sidebar.mounted.getSnapshot() !== sessionId) return;
        const tabs = sidebar.openTabs.getSnapshot().filter(tab => tab.sessionId === sessionId);
        const legacy = [];
        for (const tab of tabs) {
          if (![PREVIEW_KIND, PREVIEW_WINDOW_KIND].includes(tab.kind) || isCollectionAddress(tab.contentId)) continue;
          const id = tab.tabId ?? tab.id;
          const file = readLegacyPreviewAddress(tab.contentId);
          const target = file && normalizePreviewFile({ ...file, line: tab.navigation?.params?.line }, file.root);
          if (target) legacy.push({ id, ...target });
          else if (tab.contentId?.startsWith('dsh-resource://workspace-explorer/preview-window/')) sidebar.closeIn?.(sessionId, id);
        }
        const active = sidebar.active()?.id;
        placingPreview = true;
        try {
          for (const target of legacy) {
            const entry = previews.record(presentedGroup, sessionId, newCollectionAddress());
            if (previews.open(entry, sessionId, [target], undefined, { focus: false, floating: true })) {
              if (target.id === active) sidebar.focus(entry.tabId);
              sidebar.closeIn?.(sessionId, target.id);
            }
          }
          for (const source of previews.entries()) {
            if (source.sessionId !== sessionId || source.stack.tabs.length < 2) continue;
            const pane = previewPaneFor(source);
            if (!pane) continue;
            const activeFile = source.stack.active;
            for (const item of source.stack.tabs.filter(tab => tab.id !== activeFile)) {
              const destination = previews.record(presentedGroup, sessionId, newCollectionAddress());
              destination.window = { dockOrder: source.window?.dockOrder ?? Date.now() };
              if (previews.open(destination, sessionId, [], undefined, { focus: false, floating: true, allowEmpty: true })) {
                previews.transfer(source, destination, item.id);
              }
            }
          }
        } finally { placingPreview = false; }
        if (legacy.length || sidebar.active()?.id !== active || previews.entries().some(entry =>
          entry.sessionId === sessionId && previewPaneFor(entry)?.host === 'dock')) {
          if (sidebar.mountedSurface?.()?.layout.tabs[active]) sidebar.focus(active);
          previews.sync(presentedGroup, sessionId);
          notify();
          rememberPresentation();
        }
      });
    }

    function syncTabs() {
      if (projecting || detached || !presentedSession || sidebar.mounted.getSnapshot() !== presentedSession) return;
      const tabs = filesIn(presentedSession);
      if (waitingForDock) {
        if (!tabs.length) {
          previews.sync(presentedGroup, presentedSession);
          return;
        }
        // A direct resource command opened a new folder before the shared
        // folders were mounted. Keep that command and its new active tab.
        resumeFolders(presentedSession, sidebar.active()?.id);
        return;
      }
      const live = new Set(tabs.map(tab => tab.tabId));
      const added = [];
      const removed = new Set();
      for (const [tabId, view] of bindings) {
        if (live.has(tabId)) continue;
        bindings.delete(tabId);
        removed.add(view);
      }
      for (const tab of tabs) {
        if (bindings.has(tab.tabId)) continue;
        const folder = folderTabs.get(tab.contentId);
        const path = tab.contentId?.startsWith(computerPrefix) ? null : folder?.path ?? workspace;
        const view = createView(path);
        view.pendingLocation = folder?.location;
        bindings.set(tab.tabId, view);
        added.push(view);
      }
      if (removed.size || added.length) {
        viewList = [...viewList.filter(view => !removed.has(view)), ...added];
        if (removed.has(activeView)) {
          activeView = undefined;
        }
        notify();
      }
      if (!placingPreview) {
        const entries = previews.entries();
        previews.sync(presentedGroup, presentedSession);
        if (entries !== previews.entries()) notify();
      }
      if (!placingPreview && (previews.entries().some(entry => entry.sessionId === presentedSession && entry.stack.tabs.length > 1)
          || sidebar.openTabs.getSnapshot().some(tab => tab.sessionId === presentedSession
            && [PREVIEW_KIND, PREVIEW_WINDOW_KIND].includes(tab.kind) && !isCollectionAddress(tab.contentId)))) migrateLegacyPreviews();
      // A focus change also notifies the old body, new body and title.
      // Capture the final layout once, after all native bindings have settled.
      if (placingPreview || removed.size || added.length) rememberPresentation();
      else capturePresentation(presentedSession);
    }

    function closeDepartingTabs() {
      const arriving = sidebar.mounted.getSnapshot();
      if (!arriving || !presentedSession) return;
      if (arriving === presentedSession) {
        if (detached) queueMicrotask(() => {
          if (detached && sidebar.mounted.getSnapshot() === arriving) present(arriving, workspace);
        });
        return;
      }
      if (detached) return;
      stopWaiting();
      expanded = sessionExpansion(sidebar, presentedSession, expanded ?? false);
      captureDepartingViews();
      // Global folders remain the same objects. Persist them once after
      // the switch instead of serializing the same layout twice.
      if (presentedGroup === 'global' && preferences.get().tabScope === 'global') clearTimeout(saveTimer);
      else saveLayout();
      detached = true;
      if (expanded) beginHandoff();
      panelStack.park();
      floatDock.clearShortcutFlights();
      for (const entry of previews.entries()) {
        if (entry.sessionId !== presentedSession) continue;
        const id = previews.unbind(entry);
        if (id) sidebar.closeIn?.(presentedSession, id);
      }
      // Leave the native slot in its session. The actual folder host stays
      // owned by the current scope, even when shared across sessions.
      for (const tab of filesIn(presentedSession)) {
        const view = bindings.get(tab.tabId);
        if (view && !view.target?.isFloating) {
          // Resource-backed slots match by address. Only guide-created
          // slots need their per-session identity remembered separately.
          if (tab.contentId !== view.address) {
            view.nativeSlots ??= new Map();
            view.nativeSlots.set(presentedSession, { tabId: tab.tabId, contentId: tab.contentId });
          } else view.nativeSlots?.delete(presentedSession);
        } else sidebar.closeIn?.(presentedSession, tab.tabId);
      }
    }

    function captureDepartingViews() {
      // Tab order is captured when the inventory changes. The scroll
      // listener has the last visible sample, even if NEXT already hid us.
      for (const view of viewList) if (view.target) {
        view.saved.scroll ??= view.saved.lastScroll;
      }
    }

    function beginHandoff() {
      const frame = document.querySelector('[data-rightbar-col]')?.parentElement;
      if (!frame) return;
      if (handoffFrame !== frame) {
        finishHandoff();
        handoffFrame = frame;
        const columns = frame.style.gridTemplateColumns;
        if (columns) {
          frame.style.setProperty('--dwe-handoff-columns', columns);
        }
        frame.dataset.dweSidebarHandoff = '';
      }
      cancelAnimationFrame(handoffAnimation);
      handoffAnimation = requestAnimationFrame(() => {
        handoffAnimation = requestAnimationFrame(finishHandoff);
      });
    }

    function finishHandoff() {
      cancelAnimationFrame(handoffAnimation);
      if (!handoffFrame) return;
      delete handoffFrame.dataset.dweSidebarHandoff;
      handoffFrame.style.removeProperty('--dwe-handoff-columns');
      handoffFrame = undefined;
    }

    function openNextToActive(address, options) {
      const sessionId = sidebar.mounted.getSnapshot();
      const layout = sidebar.mountedSurface?.()?.layout;
      const pane = layout?.nodes[options.paneId ?? layout.activePaneId];
      const index = pane?.host === 'dock' ? pane.tabs.indexOf(pane.activeTabId) + 1 : 0;
      sidebar.openResource(address, options);
      if (!index || index === pane.tabs.length) return;
      const tab = sidebar.active();
      // Opening an existing preview only focuses it. Leave it in its original slot.
      if (tab?.kind === options.kind && tab.contentId === address && !layout.tabs[tab.id]) {
        sidebar.actionsFor?.(sessionId)?.placeTab?.(sessionId, tab.id, pane.id, index);
      }
    }

    function placeView(view, options, besideActive = false) {
      const placement = { kind: tabKind, ...options };
      if (besideActive) openNextToActive(view.address, placement);
      else sidebar.openResource(view.address, placement);
      const tab = sidebar.active();
      if (tab?.kind === tabKind && tab.contentId === view.address) bindings.set(tab.id, view);
    }

    function placeFolders(sessionId, remaining, nativeActive) {
      let replaceTab = fileFocused && sidebar.active()?.kind === 'guide' ? sidebar.active()?.id : undefined;
      for (const view of remaining) {
        placeView(view, replaceTab ? { replaceTab } : undefined);
        replaceTab = undefined;
      }
      const ids = new Map();
      for (const [id, view] of bindings) ids.set(view.address, id);
      if (viewList.length) {
        const restoreTab = !fileFocused && nativeActive?.kind !== tabKind ? nativeActive?.id
          : ids.get(activeView?.address);
        if (restoreTab && restoreTab !== sidebar.active()?.id && !ids.has(sidebarPlacement?.active)) {
          sidebar.focus(restoreTab);
        }
      }
      restoreSidebarPlacement(sidebar, sessionId, sidebarPlacement, key => ids.get(key));
    }

    function resumeFolders(sessionId, focus) {
      stopWaiting();
      if (detached || presentedSession !== sessionId || sidebar.mounted.getSnapshot() !== sessionId) return;
      projecting = true;
      try {
        placeFolders(sessionId, viewList, sidebar.active());
        if (focus && sidebar.active()?.id !== focus) sidebar.focus(focus);
      } finally {
        projecting = false;
      }
      notify();
      syncTabs();
      sidebarWidth?.initialize();
    }

    function restoreGroup(group) {
      const state = loadSidebarLayout(group);
      if (!state) return;
      const restored = state.views.filter(spec => typeof spec.address === 'string' && spec.address.startsWith(instancePrefix)).map(spec => {
        const { path, root, preview, scroll, limit } = savedBrowserState(spec);
        const view = createView(path, root, spec.address);
        view.saved.state = { previewOpen: false, previewStack: preview };
        view.saved.checkPath = Boolean(path);
        view.saved.scroll = view.saved.folderScroll = scroll;
        view.saved.limit = limit;
        return view;
      });
      return { viewList: restored, activeView: restored.find(view => view.address === state.active),
        sidebarPlacement: state.placement, expanded: state.expanded, fileFocused: state.fileFocused };
    }

    function present(sessionId, cwd, tabScope = preferences.get().tabScope) {
      const nextWorkspace = localPath(cwd) ?? undefined;
      const group = browseGroup(tabScope, sessionId, nextWorkspace);
      const first = !presentedSession;
      const groupChanged = !first && group !== presentedGroup;
      const switching = !first && (sessionId !== presentedSession || groupChanged || detached);
      if (switching && !detached) expanded = sessionExpansion(sidebar, presentedSession, expanded ?? false);
      if (switching) stopWaiting();
      const savedGroup = (first || groupChanged) && (inactiveGroups.get(group) ?? restoreGroup(group));
      if (first ? savedGroup : groupChanged) {
        if (!first && !detached) {
          captureDepartingViews();
          saveLayout();
        }
        const previous = { viewList, activeView, sidebarPlacement, fileFocused };
        const saved = savedGroup;
        const pendingWorkspace = tabScope === 'workspace' && sessionId === presentedSession
          && presentedGroup === browseGroup(tabScope, sessionId);
        if (!first && (!pendingWorkspace || saved)) inactiveGroups.set(presentedGroup, previous);
        inactiveGroups.delete(group);
        const target = saved ?? (pendingWorkspace ? previous : undefined);
        const firstView = !target && tabScope !== 'global' && nextWorkspace && viewList.length
          ? createView(nextWorkspace, activeView?.workspaceRoot ? nextWorkspace : null) : undefined;
        viewList = target?.viewList ?? (firstView ? [firstView] : []);
        activeView = target?.activeView ?? firstView;
        sidebarPlacement = target?.sidebarPlacement;
        // Scope selects content only. A persisted value can seed a cold
        // launch but must never override the state of the outgoing seat.
        if (first) expanded = target?.expanded ?? sidebar.isExpanded();
        fileFocused = target?.fileFocused ?? Boolean(firstView);
      }
      presentedGroup = group;
      workspace = nextWorkspace;
      for (const view of viewList) view.lastWorkspace = cwd;
      if (first || switching) {
        // Reacquire the frame if the incoming session mounted asynchronously.
        if (!first && (sessionId !== presentedSession || groupChanged) && expanded) beginHandoff();
        presentedSession = sessionId;
        detached = false;
        bindings.clear();
        previousDockedTabs.clear();
        if (first || groupChanged) previews.restoreShortcuts(group, sessionId, sidebarPlacement);
        if (first && !savedGroup) {
          expanded = sidebar.isExpanded();
          syncTabs();
        } else {
          const preserveExpansion = expanded;
          if (switching && preserveExpansion === false && viewList.length &&
              !sidebarPlacement?.floats?.length && !filesIn(sessionId).length && !previews.find(sessionId).length) {
            projecting = true;
            try { applyExpansion(sidebar, sessionId, false); }
            finally { projecting = false; }
            waitingForDock = waitForSidebarOpen(sidebar, sessionId, () => resumeFolders(sessionId));
            if (waitingForDock) {
              notify();
              return;
            }
          }
          const nativeActive = sidebar.active();
          projecting = true;
          try {
            for (const entry of previews.entries()) if (entry.sessionId === sessionId) previews.unbind(entry);
            for (const tab of previews.find(sessionId)) sidebar.close(tab.tabId ?? tab.id);
            const incoming = filesIn(sessionId);
            const { matches, remaining } = matchFolderTabs(viewList, incoming, sidebar.mountedSurface?.()?.layout, sessionId);
            for (const tab of incoming) {
              const view = matches.get(tab.tabId);
              if (view) bindings.set(tab.tabId, view);
              else sidebar.close(tab.tabId);
            }
            placeFolders(sessionId, remaining, nativeActive);
            applyExpansion(sidebar, sessionId, preserveExpansion);
          } finally {
            projecting = false;
          }
          notify();
          syncTabs();
        }
        sidebarWidth?.initialize();
      }
    }

    const openLocal = createNativeFileOpener(scope);

    function openDocument(address, options) {
      sidebar.openResource(address, { ...options, paneId: dockedPane(options?.paneId), kind: 'text' });
    }

    function dockedPane(paneId) {
      return sidebar.mountedSurface?.()?.layout?.nodes[paneId]?.host === 'float' ? undefined : paneId;
    }

    function openFolderTab(path, paneId, location) {
      const address = instancePrefix + browserId();
      folderTabs.set(address, { path, location });
      try {
        if (paneId) openNextToActive(address, { kind: tabKind, paneId });
        else sidebar.openResource(address, { kind: tabKind });
        syncTabs();
        const tab = sidebar.active();
        return tab?.contentId === address ? bindings.get(tab.id) : undefined;
      } finally {
        folderTabs.delete(address);
      }
    }

    function previewPaneFor(entry) {
      const layout = sidebar.mountedSurface?.()?.layout;
      return Object.values(layout?.nodes ?? {}).find(pane => pane.tabs?.includes(entry.tabId));
    }

    function settleDockedPreviews() {
      const previousPlacing = placingPreview;
      placingPreview = true;
      try {
        // Only docked legacy files can need migration. Do not walk every
        // native pane for every pinned file on normal folder tab switches.
        const docked = new Set();
        for (const pane of Object.values(sidebar.mountedSurface()?.layout?.nodes ?? {})) {
          if (pane.host === 'dock') for (const id of pane.tabs ?? []) docked.add(id);
        }
        for (const entry of previews.entries()) {
          if (entry.sessionId !== presentedSession || entry.returningTo || !docked.has(entry.tabId)) continue;
          const layout = sidebar.mountedSurface()?.layout;
          const pane = previewPaneFor(entry);
          if (!layout || pane?.host !== 'dock') continue;
          // A 1.x workspace can still contain a docked reader. Return its
          // file to the rail without replacing the user's folder or split.
          if (entry.stack.tabs.length !== 1) continue;
          if (pane.activeTabId === entry.tabId && layout.expanded) hideSidebarPreview(pane);
          previews.setPinned(entry, true);
          previews.park(entry, true);
        }
      } finally {
        placingPreview = previousPlacing;
      }
    }

    function hideSidebarPreview(pane) {
      const layout = sidebar.mountedSurface()?.layout;
      const current = layout?.nodes[pane.id];
      if (!current || current.activeTabId !== pane.activeTabId) return;
      const tabs = ordinaryTabs(layout, current);
      const previous = previousDockedTabs.get(pane.id);
      const target = tabs.includes(previous) ? previous : tabs.at(-1);
      if (target) sidebar.focus(target);
      else sidebar.openTab('guide', { paneId: pane.id });
    }

    function shortcutPresentation(entry, panes) {
      if (detached || projecting || !entry.sessionId || entry.sessionId !== sidebar.mounted.getSnapshot()) return;
      const pane = panes ? panes.get(entry.tabId) : previewPaneFor(entry);
      if (!pane) return;
      const displayed = pane.host === 'float' && !entry.needsOpen && !entry.stack.suspended
        && entry.stack.tabs.length > 0 && entry.window?.dockOrder === undefined;
      return { floating: true, displayed };
    }

    function closePreviewShortcut(entry) {
      floatDock.cancelShortcutFlight(entry);
      if (!entry.tabId) return previews.discard(entry);
      entry.explicitClose = true;
      sidebar.close(entry.tabId);
    }

    function rebindShortcut(entry, point) {
      if (previewPaneFor(entry)) return true;
      const sessionId = sidebar.mounted.getSnapshot();
      if (!sessionId || presentedSession !== sessionId || detached || projecting
          || entry.group !== presentedGroup || !entry.stack.tabs.length) return false;
      const previousPlacing = placingPreview;
      placingPreview = true;
      try {
        if (!previews.open(entry, sessionId, [], undefined, {
          focus: false, allowEmpty: true, floating: true, rebind: true,
        })) return false;
        positionPreviewFloat(entry, point, true);
        if (entry.window) {
          entry.window = { ...entry.window, dockOrder: undefined, minimizedFromInline: false };
          floatDock.refresh(entry);
          previews.persistWindow(entry);
        }
        prepareInitialPreviewFloat(entry, point);
      } finally {
        placingPreview = previousPlacing;
      }
      return Boolean(previewPaneFor(entry));
    }

    function togglePreview(entry, button) {
      if (entry.review) return entry.window?.dockOrder === undefined ? floatDock.minimize(entry) : floatDock.restore(entry, {});
      if (!previews.entries().includes(entry) || entry.group !== presentedGroup) return;
      if (previews.afterPark(entry, () => togglePreview(entry, button), true)) return;
      floatDock.cancelShortcutFlight(entry);
      const presentation = shortcutPresentation(entry);
      if (presentation?.displayed) return floatDock.minimize(entry);
      if (presentation && entry.target?.floating && entry.window?.dockOrder !== undefined) {
        if (entry.needsOpen || entry.stack.suspended) previews.select(entry, entry.stack.active);
        floatDock.restore(entry, { minimizedFromInline: false });
        return;
      }
      // A shortcut can exist before its native tab. Snapshot the rail before
      // DockKit lays out the new float and consume the bounds on its first mount.
      const origin = floatDock.shortcutOrigin(entry, button);
      if (rebindShortcut(entry) && showPreviewWindow(entry) && origin) {
        floatDock.animateFileOpen(entry, true, origin);
      }
    }

    function activatePreview(entry) {
      if (entry.sessionId !== sidebar.mounted.getSnapshot() || previewPaneFor(entry)?.host !== 'float') return;
      if (entry.needsOpen || entry.stack.suspended) previews.select(entry, entry.stack.active);
      if (entry.window?.dockOrder !== undefined) {
        floatDock.restore(entry, { minimizedFromInline: false });
        return;
      }
      entry.shortcut = { floating: true, displayed: true };
      previews.persistWindow(entry);
      sidebar.focus(entry.tabId);
      notify();
      capturePresentation(entry.sessionId);
    }

    // DockKit can restore a 1.x tab before the shortcut has been migrated.
    // Only convert that tab to a window, never dock a file in a folder pane.
    function showPreviewWindow(entry, focus = true, point) {
      const sessionId = sidebar.mounted.getSnapshot();
      if (!sessionId || entry.sessionId !== sessionId || presentedSession !== sessionId || !entry.stack.tabs.length) return false;
      const pane = previewPaneFor(entry);
      if (!pane) return false;
      if (pane.host !== 'float') {
        const before = placingPreview;
        placingPreview = true;
        try {
          const rect = point && previewFloatPlacement(undefined, point, true, activeFloatItem(entry));
          sidebar.actionsFor?.(sessionId)?.floatTab?.(sessionId, entry.tabId, rect && dockKitFloatRect(rect, previewFloatViewport()));
          if (previewPaneFor(entry)?.host !== 'float') return false;
          if (!point) positionPreviewFloat(entry, undefined, true);
          prepareInitialPreviewFloat(entry, point);
        } finally { placingPreview = before; }
      }
      if (focus) activatePreview(entry);
      return true;
    }

    async function openPreviewFile(item) {
      if (!item) return;
      try { await openSystemFile(item.file.absolute, item.root, openLocal); }
      catch (error) {
        const message = error?.message || trExplorer('ui.fileOperationFailed');
        const menus = scope.get?.('contextMenus');
        if (menus?.notify) menus.notify(message);
        else window.alert(message);
      }
    }

    function activeFloatItem(entry) {
      return entry.stack.tabs.find(tab => tab.id === entry.stack.active);
    }

    function fitInitialPreviewFloat(entry) {
      const request = initialFloatFits.get(entry);
      if (!request || entry.sessionId !== sidebar.mounted.getSnapshot()) return;
      const item = activeFloatItem(entry);
      const pane = previewPaneFor(entry);
      if (entry.window?.dockOrder !== undefined || pane?.id !== request.paneId || !pane.rect
          || pane.rect.width !== request.rect.width || pane.rect.height !== request.rect.height
          || item?.id !== request.itemId || item.file.absolute !== request.absolute) {
        initialFloatFits.delete(entry);
        return;
      }
      const aspect = item.surface?.mediaAspect;
      if (!aspect) return;
      initialFloatFits.delete(entry);
      const viewport = previewFloatViewport();
      const size = previewFloatSize(viewport, request.percent, aspect);
      const { x, y, width, height } = visibleFloatRect(pane.rect, viewport);
      const point = request.point && x === request.rect.x && y === request.rect.y
        ? request.point : { x: x + width / 2, y: y + height / 2 };
      const rect = placePreviewFloat(size, viewport, point);
      if (rect.width === width && rect.height === height && rect.x === x && rect.y === y) return;
      sidebar.actionsFor?.(entry.sessionId)?.resizeFloat?.(entry.sessionId, pane.id, dockKitFloatRect(rect, viewport));
      floatDock.fitBackdrop(entry);
      scheduleLayoutSave();
    }

    function prepareInitialPreviewFloat(entry, point) {
      if (entry.window?.snapSide) return;
      const item = activeFloatItem(entry);
      const type = thumbnailType(item?.file.name ?? '');
      if (!type?.startsWith('image/') && !type?.startsWith('video/')) return;
      const pane = previewPaneFor(entry);
      if (pane?.host !== 'float' || !pane.rect) return;
      initialFloatFits.set(entry, { paneId: pane.id, itemId: item.id, absolute: item.file.absolute,
        rect: pane.rect, point: point ?? defaultPreviewFloatCenter(), percent: preferences.get().previewFloatPercent });
      fitInitialPreviewFloat(entry);
    }

    function defaultPreviewFloatCenter(viewport = previewFloatViewport()) {
      const sessionId = sidebar.mounted.getSnapshot();
      if (!sessionId || !sidebar.isExpanded()) return previewFloatCenter(viewport);
      const panel = document.querySelector('[data-sidebar-right-panel][data-sidebar-right-session="'
        + CSS.escape(sessionId) + '"]');
      return previewFloatCenter(viewport, panel?.hasAttribute('data-sidebar-right-open') ? previewFloatSidebarWidth(panel) : 0);
    }

    function previewFloatSidebarWidth(panel) {
      if (!panel || panel.hasAttribute('data-dwe-overlay') || panel.dataset.sidebarRightPanel === 'fullscreen') return 0;
      // Use the settled sidebar width while the shell is sliding its column.
      return sidebarTrackWidth(panel) || panel.getBoundingClientRect().width;
    }

    function syncPreviewSidebar({ sessionId, panel, conversation, push, fullscreenPanel, rightGap }) {
      panelStack.sync(panel);
      if (sessionId && sessionId === presentedSession && !projecting && !detached) {
        floatDock.syncSidebar(sessionId, sidebar.isExpanded(), Boolean(fullscreenPanel),
          Boolean(splitDockPair(sidebar.mountedSurface?.()?.layout)));
      }
      floatDock.updateBackdropSidebar(rightGap, fullscreenPanel, conversation);
      const rightWidth = push ? previewFloatSidebarWidth(panel) : 0;
      const previous = previewSidebarFrame;
      if (previous && previous.sessionId === sessionId && previous.push === push) {
        previous.rightWidth = rightWidth;
        return;
      }
      previewSidebarFrame = { sessionId, push, rightWidth };
      if (!previous || previous.sessionId !== sessionId || detached) return;
      const actions = sidebar.actionsFor?.(sessionId);
      const layout = sidebar.mountedSurface?.()?.layout;
      if (!layout || !actions?.moveFloat) return;
      const viewport = previewFloatViewport();
      const from = previewFloatCenter(viewport, previous.rightWidth);
      const to = previewFloatCenter(viewport, rightWidth);
      if (from.x === to.x) return;
      if (floatDock.rebaseForSidebar(sessionId, layout, viewport, from, to, (entry, pane, rect) => {
        const placed = placedFloatFrames.get(entry);
        if (placed?.frame === previous && placed.paneId === pane.id && placed.center === to.x) return false;
        if (rect.x !== pane.rect.x || rect.y !== pane.rect.y) actions.moveFloat(sessionId, pane.id, rect.x, rect.y);
        return true;
      })) rememberPresentation();
    }

    function restorePreviewFloatPosition(entry, positionProvided, maximized) {
      if (positionProvided || maximized || entry.sessionId !== sidebar.mounted.getSnapshot()) return false;
      return positionPreviewFloat(entry, undefined, true);
    }

    function previewFloatPlacement(rect, point, initial = false, item, viewport = previewFloatViewport()) {
      const size = initial
        ? previewFloatSize(viewport, preferences.get().previewFloatPercent, item?.surface?.mediaAspect, Boolean(audioType(item?.file.name ?? '')))
        : visibleFloatRect(rect, viewport);
      return placePreviewFloat(size, viewport, point ?? (initial ? defaultPreviewFloatCenter(viewport) : undefined));
    }

    function positionPreviewFloat(entry, point, initial = false) {
      const pane = previewPaneFor(entry);
      if (pane?.host !== 'float' || !pane.rect) return;
      const viewport = previewFloatViewport();
      // An explicit drop keeps its pointer destination even if this file
      // previously occupied the entire sidebar.
      if (point && entry.window?.snapSide) initial = true;
      const side = initial ? previewSnapSide(sidebar.mountedSurface?.()?.layout, activeFloatItem(entry)?.file.origin, bindings) : undefined;
      const bounds = initial ? initialSnapBounds(entry.sessionId, sidebar.isExpanded(), point, side) : undefined;
      if (initial) {
        initialFloatFits.delete(entry);
        floatDock.placeInitial(entry, bounds, side);
      }
      const rect = bounds ?? previewFloatPlacement(pane.rect, point, initial, activeFloatItem(entry), viewport);
      placedFloatFrames.set(entry, { frame: previewSidebarFrame, paneId: pane.id, center: defaultPreviewFloatCenter().x });
      const actions = sidebar.actionsFor?.(entry.sessionId);
      if (initial) actions?.resizeFloat?.(entry.sessionId, pane.id, dockKitFloatRect(rect, viewport));
      else if (rect.x !== pane.rect.x || rect.y !== pane.rect.y) {
        actions?.moveFloat?.(entry.sessionId, pane.id, rect.x, rect.y);
      } else return;
      if (initial) floatDock.fitBackdrop(entry);
      else floatDock.refreshBackdrop();
      return true;
    }

    function openSmallPreview(entry, point) {
      const floating = previewPaneFor(entry)?.host === 'float';
      if (!showPreviewWindow(entry, false, point)) return false;
      if (point && floating) positionPreviewFloat(entry, point);
      if (entry.window?.dockOrder !== undefined) {
        if (entry.needsOpen || entry.stack.suspended) previews.select(entry, entry.stack.active);
        floatDock.restore(entry, { maximized: false, restoreToInline: false, minimizedFromInline: false },
          { animate: !point, positionProvided: Boolean(point) });
      } else {
        if (entry.window?.maximized) {
          entry.window = { ...entry.window, maximized: false, restoreToInline: false };
          floatDock.refresh(entry);
          previews.persistWindow(entry);
        }
        activatePreview(entry);
      }
      return true;
    }

    function getShortcutDropPreview(entry, destination, estimate = false) {
      const sessionId = sidebar.mounted.getSnapshot();
      const panel = sessionId && document.querySelector(
        '[data-sidebar-right-panel][data-sidebar-right-session="' + CSS.escape(sessionId) + '"]');
      const pane = previewPaneFor(entry);
      if (estimate) {
        const existing = pane?.rect;
        const { x, y, width, height } = previewFloatPlacement(existing, destination, !existing,
          activeFloatItem(entry));
        return { container: panel?.parentElement, floating: true,
          movesSurface: pane?.host !== 'float' || Boolean(entry.window?.maximized),
          bounds: { left: x, top: y, width, height } };
      }
      if (!panel || entry.sessionId !== sessionId || pane?.host !== 'float' || pane.activeTabId !== entry.tabId) return;
      const element = panel.querySelector('[data-dockkit-float="' + CSS.escape(pane.id) + '"]');
      if (!element || !entry.host?.isConnected || !element.contains(entry.host)
          || entry.host.closest('[hidden], [inert], [aria-hidden="true"]')
          || !entry.host.querySelector('[data-dwe-preview-page]') || element.hasAttribute('data-dwe-float-maximized')) return;
      const { left, top, width, height } = element.getBoundingClientRect();
      if (width && height) return { element, bounds: { left, top, width, height } };
    }

    function openShortcutAt(entry, destination) {
      if (entry.review) {
        const maximized = Boolean(destination.maximized);
        floatDock.restore(entry, { maximized });
        if (Boolean(entry.window?.maximized) !== maximized) floatDock.maximize(entry, maximized);
        if (Number.isFinite(destination.x)) positionPreviewFloat(entry, destination);
        return true;
      }
      if (!previews.entries().includes(entry) || entry.group !== presentedGroup) return false;
      if (previews.afterPark(entry, () => openShortcutAt(entry, destination))) return true;
      floatDock.cancelShortcutFlight(entry);
      const point = Number.isFinite(destination.x) ? destination : undefined;
      if (!rebindShortcut(entry, point)) return false;
      if (!destination.maximized) return openSmallPreview(entry, point);
      floatDock.maximize(entry, true);
      return showPreviewWindow(entry);
    }

    function findPreviewFile(sessionId, file) {
      const absolute = localPath(file.absolute);
      if (!absolute) return;
      return previews.entries().find(entry => (entry.sessionId === sessionId ||
          (!entry.tabId && sessionId === presentedSession && entry.group === presentedGroup))
        && entry.stack.tabs.some(item => samePath(localPath(item.file.absolute), absolute)));
    }

    function inlineMediaOwners(file, except) {
      const absolute = localPath(file.absolute);
      if (!absolute || !isPlaybackFile(file.name)) return [];
      return viewList.flatMap(view => {
        if (view === except) return [];
        const item = view.inlinePreview?.item ?? view.saved.state?.previewStack?.tabs[0];
        return samePath(localPath(item?.file.absolute), absolute) ? [{ view, item }] : [];
      });
    }

    function clearInlineMedia(owners, toShortcut = true) {
      for (const { view, item } of owners) {
        if (view.fileActions) view.fileActions.clearPreviewFile(item.file.absolute, toShortcut);
        else if (view.saved.state?.previewStack) {
          const state = view.saved.state;
          const previewStack = removeStackPreviews(state.previewStack, tab => tab.id === item.id, view.workspaceRoot);
          view.saved.state = { ...state, previewStack };
        }
      }
    }

    function inlineReader(target) {
      if (!target || isPlaybackFile(target.file.name)) return;
      const owner = viewList.find(view => view.address === target.file.origin);
      const item = owner?.inlinePreview?.item;
      if (item?.surface && samePath(item.file.absolute, target.file.absolute)
          && samePath(owner.inlinePreview.root, target.root)) return item.surface;
    }

    function claimInlineMedia(view, file, root) {
      const entry = findPreviewFile(view.target?.sessionId ?? presentedSession, file);
      if (!isPlaybackFile(file.name)) {
        const item = entry?.stack.tabs.find(tab => samePath(tab.file.absolute, file.absolute));
        if (item && samePath(item.root, root)
            && (!item.surface?.inlineOwner || item.surface.inlineOwner === view)) return surfaceFor(item);
        return;
      }
      if (entry && entry.returningTo !== view) return false;
      const owners = inlineMediaOwners(file, view);
      const surface = owners.find(owner => owner.item.surface)?.item.surface;
      clearInlineMedia(owners, false);
      return surface;
    }

    function replaceWindowFile(entry, target, sessionId) {
      const wasEmpty = !entry.stack.tabs.length;
      const existing = findPreviewFile(sessionId, target.file);
      const preview = existing?.stack.tabs.find(tab => samePath(tab.file.absolute, target.file.absolute));
      const owners = inlineMediaOwners(target.file);
      const surface = preview?.surface ?? inlineReader(target) ?? owners.find(owner => owner.item.surface)?.item.surface;
      const previousPlacing = placingPreview;
      placingPreview = true;
      try {
        previews.replace(entry, { ...target, surface, pdfPosition: preview?.pdfPosition });
        if (wasEmpty) prepareInitialPreviewFloat(entry);
        if (existing && existing !== entry) closePreviewShortcut(existing);
        clearInlineMedia(owners);
      } finally {
        placingPreview = previousPlacing;
      }
      activatePreview(entry);
      return true;
    }

    function openPreviewFloat(sessionId, {
      file, root, maximized = false, fromInline, minimized = false, shortcutSource, point, fromConversationClick,
    } = {}) {
      if (!sessionId || sessionId !== presentedSession || sidebar.mounted.getSnapshot() !== sessionId) return false;
      const target = file && normalizePreviewFile(file, root);
      if (file && !target) return false;
      const owners = target ? inlineMediaOwners(target.file) : [];
      if (target) target.surface = inlineReader(target) ?? owners.find(owner => owner.item.surface)?.item.surface;
      const finish = (opened, entry) => {
        if (opened) {
          clearInlineMedia(owners);
          if (fromConversationClick) floatDock.showBackdrop(entry);
        }
        return opened;
      };
      const existing = target && findPreviewFile(sessionId, target.file);
      if (existing) {
        if (minimized) return false;
        if (target.file.origin) previews.updateOrigin(existing, target.file);
        if (!rebindShortcut(existing, point)) return false;
        if (target.file.line) previews.replace(existing, target);
        if (fromInline && maximized) {
          if (previewPaneFor(existing)?.host === 'dock' && !showPreviewWindow(existing, false)) return false;
          existing.window = { ...existing.window, maximized, restoreToInline: true,
            minimizedFromInline: false, dockOrder: undefined };
          floatDock.refresh(existing);
          previews.persistWindow(existing);
          notify();
          activatePreview(existing);
          return finish(true, existing);
        }
        if (point) positionPreviewFloat(existing, point);
        else if (target.file.origin && !maximized && existing.window?.snapSide && existing.window.dockOrder === undefined) {
          positionPreviewFloat(existing, undefined, true);
        }
        if (existing.window?.minimizedFromInline) {
          floatDock.restore(existing, { maximized, restoreToInline: false, minimizedFromInline: false });
        } else if (existing.window?.maximized !== maximized) floatDock.maximize(existing, maximized);
        return finish(showPreviewWindow(existing, true, point), existing);
      }
      const entry = previews.record(presentedGroup, sessionId, newCollectionAddress());
      if (maximized || minimized) entry.window = { maximized, restoreToInline: fromInline && maximized,
        minimizedFromInline: minimized, dockOrder: minimized ? Date.now() : undefined };
      if (minimized) {
        entry.shortcut = { floating: true, displayed: false };
        floatDock.flyShortcut(entry, shortcutSource, 'shortcut');
        previews.pin(entry, target);
        return finish(true, entry);
      }
      entry.shortcut = { floating: true, displayed: true };
      placingPreview = true;
      try {
        if (!previews.open(entry, sessionId, target ? [target] : [], undefined, {
          floating: true, allowEmpty: !target, keepEmptyFloat: !target,
        })) {
          floatDock.cancelShortcutFlight(entry);
          return false;
        }
      } finally { placingPreview = false; }
      positionPreviewFloat(entry, point, true);
      prepareInitialPreviewFloat(entry, point);
      previews.sync(presentedGroup, sessionId);
      finish(true, entry);
      notify();
      rememberPresentation();
      return true;
    }

    function openInlinePreviewAs(view, file, root, mode, shortcutSource) {
      const { sessionId, tabId } = view.target ?? {};
      const minimized = mode === 'minimized';
      if (minimized && sessionId && sessionId === presentedSession && sessionId === sidebar.mounted.getSnapshot()) {
        const existing = findPreviewFile(sessionId, file);
        if (existing) {
          if (existing.unpinned) {
            floatDock.flyShortcut(existing, shortcutSource, 'shortcut');
            previews.setPinned(existing, true);
          } else if (floatDock.shortcutFlightState(existing) !== 'inline') {
            floatDock.retractShortcutToInline(existing, shortcutSource, () => {
              if (!previews.entries().includes(existing)) return;
              if (shortcutPresentation(existing)?.displayed
                  || (existing.tabId && existing.sessionId !== sidebar.mounted.getSnapshot())) {
                previews.setPinned(existing, false);
              } else closePreviewShortcut(existing);
            });
          }
          return true;
        }
      }
      const opened = openPreviewFloat(sessionId, { file: view.withOrigin(file), root, fromInline: true,
        maximized: mode === 'maximized', minimized, shortcutSource });
      if (opened && minimized) sidebar.focus(tabId);
      return opened;
    }

    // Only an explicit window under the pointer can receive a replacement.
    // Dropping on a browser pane follows the same window path as opening a file.
    function openPreviewFiles(files, root, _paneId, sessionId, address) {
      if (!sessionId || presentedSession !== sessionId || sidebar.mounted.getSnapshot() !== sessionId) return false;
      if (address) {
        const entry = previews.entries().find(item => item.sessionId === sessionId && item.address === collectionKey(address));
        if (!entry || previewPaneFor(entry)?.host !== 'float') return false;
        const target = files.map(file => normalizePreviewFile(file, root)).find(Boolean);
        return Boolean(target && replaceWindowFile(entry, target, sessionId));
      }
      let opened = false;
      for (const file of files) {
        if (openPreviewFloat(sessionId, { file, root })) opened = true;
      }
      return opened;
    }

    function statFile(sessionId, file, signal) {
      return statSessionFile(scope, sessionId, file, signal, workspaceFiles);
    }

    function revealFile(view, file, line, surface) {
      const preview = [file.absolute, file.name, file.size, line, surface];
      if (view.fileActions) view.fileActions.reveal(...preview);
      else view.pendingPreview = preview;
    }

    function fileRequest(address, options) {
      const sessionId = sidebar.mounted.getSnapshot();
      const file = sessionId === presentedSession && sessionFilePath(address, sessionId);
      if (file) return { address, sessionId, file, params: options?.params };
    }

    function currentExplorer() {
      const tabId = sidebar.active()?.id;
      return bindings.get(tabId) ?? activeView ?? viewList[0];
    }

    function revealInExplorer(file, origin, locateOnly = false, drop) {
      const sessionId = sidebar.mounted.getSnapshot();
      if (!sessionId) return false;
      if (waitingForDock) resumeFolders(sessionId);
      let existing = viewList.includes(origin) ? origin : currentExplorer();
      let pane;
      if (drop) {
        const layout = sidebar.mountedSurface?.()?.layout;
        const panes = Object.values(layout?.nodes ?? {}).filter(node => node.host === 'dock' && node.tabs);
        pane = panes.find(node => node.id === drop.paneId)
          ?? panes.find(node => node.id === layout.activePaneId) ?? panes[0];
        if (pane) existing = bindings.get(pane.activeTabId) ?? pane.tabs.map(id => bindings.get(id)).find(Boolean);
      }
      const tab = existing && filesIn(sessionId).find(item => bindings.get(item.tabId) === existing);
      if (tab) {
        sidebar.focus(tab.tabId);
        if (!sidebar.isExpanded() && !existing.target?.isFloating) sidebar.toggleExpanded();
      }
      const target = tab ? existing : openFolderTab(parentOf(file.absolute), pane?.id);
      if (!target) return false;
      if (drop && !tab && !sidebar.isExpanded()) sidebar.toggleExpanded();
      if (!locateOnly) revealFile(target, file, file.line);
      else if (target.fileActions) target.fileActions.locate(file.absolute, file.name);
      else target.pendingLocation = file;
      return true;
    }

    function locateInNewTab(file, sourcePaneId) {
      const layout = sidebar.mountedSurface?.()?.layout;
      const panes = Object.values(layout?.nodes ?? {}).filter(pane => pane.host === 'dock' && pane.tabs);
      const pane = panes.find(pane => pane.id !== sourcePaneId && pane.id === layout.activePaneId)
        ?? panes.find(pane => pane.id !== sourcePaneId) ?? panes[0];
      const previousPlacing = placingPreview;
      placingPreview = true;
      try {
        // The new browser follows the selection using its bottom preview preference.
        const view = openFolderTab(parentOf(file.absolute), pane?.id, file);
        if (view && !sidebar.isExpanded()) sidebar.toggleExpanded();
        return Boolean(view);
      } finally {
        placingPreview = previousPlacing;
      }
    }

    function returnPreviewToBrowser(entry, forceNew = false) {
      const item = entry.stack.tabs.find(tab => tab.id === entry.stack.active);
      if (!item || !entry.target) return;
      const { file } = item;
      const { sessionId, paneId } = entry.target;
      if (forceNew) return locateInNewTab(file, paneId);
      const source = [...bindings].find(([, view]) => file.origin && canReturnToBrowser(file, view));
      let view;
      if (source && filesIn(sessionId).some(tab => tab.tabId === source[0])) {
        view = source[1];
        sidebar.focus(source[0]);
        if (!sidebar.isExpanded() && !view.target?.isFloating) sidebar.toggleExpanded();
      } else view = openFolderTab(parentOf(file.absolute), dockedPane(paneId));
      if (!view) return;
      const inlineItem = view.inlinePreview?.item;
      if (viewHasVisibleReader(view) && samePath(inlineItem?.file.absolute, file.absolute)
          && inlineItem.surface === item.surface) {
        previews.close(entry, item.id);
        return;
      }
      // Retain the standalone render until the receiving explorer has attached the same surface.
      entry.returningTo = view;
      // Returning to the original tab must not navigate it, exit search, or scroll to the file.
      if (view === source?.[1] && view.fileActions) view.fileActions.resume(file.absolute, file.name, file.size, file.line, item.surface);
      else revealFile(view, file, file.line, item.surface);
      if (!item.surface) previews.close(entry, item.id);
    }

    function showConversationFile(file, sessionId) {
      switch (preferences.get().conversationFileView) {
        case 'maximized': return openPreviewFloat(sessionId, { file, maximized: true });
        case 'window': {
          return openPreviewFloat(sessionId, { file, fromConversationClick: true });
        }
        default: return revealInExplorer(file);
      }
    }

    async function openQuotedFile(path) {
      const sessionId = sidebar.mounted.getSnapshot();
      if (!sessionId) return false;
      try {
        const file = await disks.locate(path);
        return sidebar.mounted.getSnapshot() === sessionId && file.type === 'file' &&
          showConversationFile({ absolute: file.path, name: file.name, size: file.size }, sessionId);
      } catch {
        return false;
      }
    }

    async function validateRestoredFiles(entry, target, signal) {
      const original = entry.stack.tabs;
      const results = await Promise.all(original.map(async tab => {
        try {
          const found = await disks.locate(tab.file.absolute, signal, tab.root);
          return found.type !== 'file' ? tab : undefined;
        } catch (error) { return error.status === 404 ? tab : undefined; }
      }));
      if (signal.aborted || entry.target !== target) return;
      entry.checkFiles = false;
      const missing = new Set(results.filter(tab => tab && entry.stack.tabs.includes(tab)).map(tab => tab.id));
      previews.remove(entry, missing);
    }

    function StandalonePreview({ sessionId, useTabInfo }) {
      const { tab, panel } = useTabInfo();
      const address = tab.navigation.address;
      const floating = isFloatingPane(panel, sidebar.mountedSurface?.()?.layout);
      const host = react.useRef(null);
      const entry = react.useSyncExternalStore(subscribe, () => sessionId === presentedSession && isCollectionAddress(address)
        ? previews.entries().find(item => item.group === presentedGroup && item.address === collectionKey(address)) : null);
      react.useLayoutEffect(() => {
        if (!tab.visible || !entry || !floating) return;
        entry.host ??= document.createElement('div');
        entry.host.className = 'dwe-host';
        const destination = host.current;
        const target = { sessionId, address, paneId: panel.id, floating, tabId: tab.id };
        entry.target = target;
        movePreview(entry.host, destination);
        const float = target.floating ? destination.closest('[data-dockkit-float]') : null;
        const header = float?.querySelector('[data-dockkit-float-grip]');
        const windowClose = header?.querySelector(':scope > [data-dockkit-float-close]');
        const markClosed = () => { entry.explicitClose = true; };
        function cancelFitOnResize(event) {
          if (event.target.closest?.('[data-dockkit-float-resize], [data-dwe-float-resize]')) initialFloatFits.delete(entry);
        }
        let disconnectFloat;
        let disconnectBounds;
        let disconnectEdges;
        let controls;
        function blockMaximizedDrag(event) {
          if (float.hasAttribute('data-dwe-float-maximized')
              && !event.target.closest?.('button')) event.stopPropagation();
        }
        if (header) {
          controls = document.createElement('div');
          controls.className = 'dwe-preview-float-controls';
          controls.dataset.windowDragExclude = '';
          header.insertBefore(controls, windowClose);
          windowClose?.addEventListener('click', markClosed, true);
          header.addEventListener('pointerdown', blockMaximizedDrag);
          entry.floatControls = controls;
          entry.floatTitle = header.querySelector('[data-dockkit-float-title]');
          float.addEventListener('pointerdown', cancelFitOnResize, true);
          if (entry.needsOpen) entry.window = { ...entry.window, dockOrder: entry.window?.dockOrder ?? Date.now() };
          disconnectFloat = floatDock.connect(entry, float);
          disconnectEdges = installFloatEdges(float, rect => {
            const pane = previewPaneFor(entry);
            if (pane?.host !== 'float' || pane.id !== panel.id || entry.target !== target ||
                sessionId !== sidebar.mounted.getSnapshot()) return;
            sidebar.actionsFor?.(sessionId)?.resizeFloat?.(sessionId, pane.id, rect);
            floatDock.refreshBackdrop();
            capturePresentation(sessionId);
          });
          disconnectBounds = watchFloatHeight(float, previewFloatViewport, height => {
            const pane = previewPaneFor(entry);
            if (pane?.host !== 'float' || pane.id !== panel.id || !pane.rect || pane.rect.height >= height
                || sessionId !== sidebar.mounted.getSnapshot()) return;
            sidebar.actionsFor?.(sessionId)?.resizeFloat?.(sessionId, pane.id, { ...pane.rect, height });
            floatDock.refreshBackdrop();
            scheduleLayoutSave();
          });
          fitInitialPreviewFloat(entry);
        }
        floatDock.fileOpenMounted(entry);
        notify();
        capturePresentation(sessionId);
        return () => {
          floatDock.fileOpenUnmounted(entry, float ?? entry.host);
          disconnectEdges?.();
          disconnectBounds?.();
          disconnectFloat?.();
          header?.removeEventListener('pointerdown', blockMaximizedDrag);
          windowClose?.removeEventListener('click', markClosed, true);
          float?.removeEventListener('pointerdown', cancelFitOnResize, true);
          controls?.remove();
          if (header?.contains(entry.floatTitle)) entry.floatTitle = undefined;
          if (entry.host.parentNode === destination && parking.isConnected) parkHost(entry.host, parking);
          if (entry.target === target) entry.target = undefined;
          notify();
          capturePresentation(sessionId);
        };
      }, [tab.visible, tab.id, address, panel.id, floating, sessionId, entry]);
      return h('div', { ref: host, className: 'dwe-host' });
    }

    function surfaceFor(item) {
      if (!item.surface) {
        const host = document.createElement('div');
        host.className = 'dwe-preview-surface';
        item.surface = { host, key: browserId(),
          pdfPosition: item.pdfPosition ?? (/\.pdf$/i.test(item.file.name) ? {} : undefined) };
      }
      return item.surface;
    }

    function hasWindowReader(surface) {
      return previews.entries().some(entry => entry.stack.tabs.some(item => item.surface === surface));
    }

    function standaloneSurfaceFor(entry, item) {
      return item.surface ?? (!entry.tabId || entry.needsOpen || entry.window?.minimizedFromInline ? undefined : surfaceFor(item));
    }

    function parkSurface(surface) {
      if (surfaceParking.isConnected) parkHost(surface.host, surfaceParking);
    }

    function prepareShortcutLoad(entry) {
      if (entry.review) return;
      const item = entry.stack.tabs.find(tab => tab.id === entry.stack.active);
      if (!item) return;
      const surface = surfaceFor(item);
      let resolve;
      let barrier;
      let start;
      if (!surface.ready) {
        // Begin loading during the drag, then attach to the final window.
        barrier = new Promise(done => { resolve = done; });
        surface.presentation = barrier;
        // Start the reader independently of the window's animation clock.
        start = setTimeout(() => refreshSurfaces(), 0);
      }
      let transfer;
      return {
        park() {
          if (!surfaceParking.isConnected || !surface.host.isConnected || surface.host.parentNode === surfaceParking) return;
          transfer = { surface };
          entry.shortcutTransfer = transfer;
          parkSurface(surface);
          notify(false);
        },
        finish() {
          clearTimeout(start);
          if (barrier && surface.presentation === barrier) surface.presentation = undefined;
          if (transfer && entry.shortcutTransfer === transfer) {
            entry.shortcutTransfer = undefined;
            notify(false);
          }
          resolve?.();
        },
      };
    }

    const drafts = new Map();
    let workspaceFiles;
    bindWorkspaceFiles(scope, files => {
      workspaceFiles = files;
      refreshSurfaces();
    });
    scope.effect(() => {
      function guardDrafts(event) {
        if (![...drafts.values()].some(record => record.dirty)) return;
        event.preventDefault();
        event.returnValue = true;
      }
      window.addEventListener('beforeunload', guardDrafts);
      return () => window.removeEventListener('beforeunload', guardDrafts);
    });
    const PreviewSurfaces = react.memo(function PreviewSurfaces({ views, renderFactorySlot }) {
      useExplorerLocale();
      react.useSyncExternalStore(subscribeSurfaces, () => previewSurfacesRevision);
      react.useSyncExternalStore(subscribe, previews.revision);
      const entries = react.useSyncExternalStore(subscribe, previews.entries);
      const surfaces = new Map();
      for (const entry of entries) {
        for (const item of entry.stack.tabs) {
          if (item.surface || (!entry.stack.suspended && item.id === entry.stack.active)) {
            const surface = standaloneSurfaceFor(entry, item);
            if (surface) surfaces.set(surface, { entry, item });
          }
        }
      }
      for (const view of views) {
        const inline = view.inlinePreview;
        if (!inline) continue;
        const surface = inline.item.surface;
        if (!surfaces.has(surface) || surfaces.get(surface).entry?.returningTo === view) {
          surfaces.set(surface, { item: inline.item, inline, inlineSession: view.target?.sessionId });
        }
      }
      return [...surfaces].map(([surface, props]) => h(PreviewSurface, { ...props, key: surface.key, surface, renderFactorySlot, files: workspaceFiles }));
    });

    const PreviewSurface = react.memo(function PreviewSurface({ surface, item, inline, entry, inlineSession, renderFactorySlot, files }) {
      useExplorerLocale();
      const [, updateReader] = react.useState(0);
      react.useLayoutEffect(() => watchReader(surface, () => {
        updateReader(value => value + 1);
      }), [surface]);
      react.useLayoutEffect(() => () => surface.host.remove(), [surface]);
      const firstPaint = react.useRef(null);
      react.useLayoutEffect(() => {
        if (surface.ready || surface.expired) return;
        const paint = firstReaderPaint();
        firstPaint.current = paint.painted;
        return paint.finish;
      }, [surface, surface.generation, surface.expired]);
      const beforePresent = react.useCallback(async () => {
        while (surface.presentation) await surface.presentation;
        if (!surface.ready) await firstPaint.current;
        // File I/O can overlap a squeeze, but don't mount a new document
        // engine into a reader whose viewport still changes on every frame.
        if (!surface.ready && surface.inlineAnchor && !surface.standaloneAnchor) {
          const remaining = panelStack.squeezeRemaining(surface.inlineAnchor);
          if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
        }
      }, [surface]);
      const onReady = react.useCallback(() => setReaderReady(surface, true), [surface]);
      const owner = react.useRef(entry);
      owner.current = entry;
      const onMediaSize = react.useCallback((width, height) => {
        if (!width || !height) return;
        surface.mediaAspect = width / height;
        if (owner.current) fitInitialPreviewFloat(owner.current);
      }, [surface]);
      const mediaSource = react.useRef();
      const { file } = item;
      const root = inline ? inline.root : item.root;
      const media = isPlaybackFile(file.name);
      const key = media ? pathKey(localPath(file.absolute)) ?? file.absolute : file.absolute;
      // Moving to a different preview can change its scope without changing the open media.
      if (media && mediaSource.current?.key !== key) mediaSource.current = { key, file, root };
      const source = media ? mediaSource.current : { file, root };
      const [attempt, setAttempt] = react.useState(0);
      const recovery = {
        retry: () => setAttempt(value => value + 1),
        locate: () => openLocal(file.absolute, 'reveal'),
        open: () => openSystemFile(file.absolute, root, openLocal),
      };
      if (surface.expired) return null;
      const sessionId = entry?.sessionId ?? inlineSession;
      const native = sessionId && renderFactorySlot
        ? { sessionId, renderFactorySlot, files, drafts } : undefined;
      return reactDom.createPortal(h(RecoveryContext.Provider, { value: recovery },
        h(ReviewLink, { absolute: file.absolute }),
        h(PreviewBoundary, { key: key + ':' + (surface.generation ?? 0) + ':' + attempt, standalone: !inline, onReady },
        h(Preview, {
          native, file: source.file, root: source.root, openImmediately: !inline, confirmed: !inline || item.confirmed, sendQuote, pdfPosition: surface.pdfPosition,
          onConfirm: inline?.onConfirm, beforePresent, onReady, onMediaSize,
        }))), surface.host);
    });

    function PreviewTitle({ sessionId, useTabInfo }) {
      useExplorerLocale();
      const { tab } = useTabInfo();
      const file = react.useSyncExternalStore(subscribe, () => previews.entries().find(entry =>
        entry.sessionId === sessionId && entry.tabId === tab.id)?.stack.tabs[0]?.file);
      return h(FilePreviewTitle, { file });
    }

    const PreviewPresentation = react.memo(function PreviewPresentation({ entry }) {
      useExplorerLocale();
      const stack = react.useSyncExternalStore(subscribe, () => entry.stack);
      const target = react.useSyncExternalStore(subscribe, () => entry.target);
      const needsOpen = react.useSyncExternalStore(subscribe, () => Boolean(entry.needsOpen));
      const transfer = react.useSyncExternalStore(subscribe, () => entry.shortcutTransfer);
      react.useEffect(() => {
        if (!target || needsOpen || !entry.checkFiles) return;
        const controller = new AbortController();
        void validateRestoredFiles(entry, target, controller.signal);
        return () => controller.abort();
      }, [entry, target, needsOpen]);
      react.useEffect(() => () => {
        if (!previews.entries().includes(entry)) entry.host?.remove();
      }, [entry]);
      const { sessionId = entry.sessionId, paneId, floating, address } = target ?? {};
      const minimized = react.useSyncExternalStore(floatDock.subscribe, () => entry.window?.dockOrder !== undefined);
      const reading = Boolean(target && floating && !needsOpen && !minimized);
      if (!entry.host) return null;
      const returnInline = forceNew => returnPreviewToBrowser(entry, forceNew);
      const openFloat = doubleClick => {
        if (openSmallPreview(entry) && doubleClick === true) floatDock.animateFileOpen(entry, true);
      };
      return h(react.Fragment, null, floating && h(PreviewFloatControls, { dock: floatDock, entry, openFloat, returnInline,
        openSystem: () => openPreviewFile(activeFloatItem(entry)) }),
        reactDom.createPortal(h(FilePreviewTab, {
        sessionId, address, paneId, visible: Boolean(target), floating: true, floatTitle: entry.floatTitle,
        reading, stack, preferences, openLocal, parkSurface,
        surfaceFor: item => transfer && item.surface === transfer.surface ? undefined : standaloneSurfaceFor(entry, item),
        renamed: updateRenamedPath,
        send: (items, mode, root) => sendComposerFiles(sessionId, getInput, items, mode, root),
      }), entry.host));
    });

    function isVisibleExplorer(view) {
      return view?.fileActions && view.target && view.target.sessionId === sidebar.mounted.getSnapshot()
        && (view.target.isFloating || sidebar.isExpanded()) && view.host.getClientRects().length > 0;
    }

    function gestureAction(origin) {
      if (origin.closest('dialog, [role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      const visibleViews = viewList.filter(isVisibleExplorer);
      const pane = origin.closest('[data-dockkit-pane]');
      const view = visibleViews.find(view => view.host.contains(origin) || view.previewPane.contains(origin))
        ?? (pane ? visibleViews.find(view => view.target.paneId === pane.dataset.dockkitPane)
          : [bindings.get(sidebar.active()?.id), activeView, ...visibleViews].find(isVisibleExplorer));
      if (!view) return;
      const { sessionId, paneId } = view.target;
      return action => {
        if (!isVisibleExplorer(view) || view.target.sessionId !== sessionId || view.target.paneId !== paneId) return;
        if (action === 'up') view.fileActions.goUp();
        else view.fileActions.historyStep(action === 'back' ? -1 : 1);
      };
    }

    function gestureBadgeBounds() {
      const session = sidebar.mounted.getSnapshot();
      const panel = session && document.querySelector('[data-sidebar-right-panel][data-sidebar-right-open][data-sidebar-right-session="'
        + CSS.escape(session) + '"]');
      const bounds = panel?.getBoundingClientRect();
      if (bounds && bounds.width >= 112 && bounds.height >= 112) return bounds;
    }

    async function openConversationFile(request, signal, onUnavailable, destination) {
      const { address, sessionId, params } = request;
      const metadata = await resolveChatClick(request, signal, statFile, disks.locate);
      if (signal.aborted || sidebar.mounted.getSnapshot() !== sessionId) return;
      if (!metadata) {
        if (onUnavailable) onUnavailable();
        else openDocument(address, { params });
        return;
      }
      const preview = { ...metadata, line: params?.line };
      if (request.review) links.remember(pathKey(preview.absolute), request.review);
      if (destination?.address) openPreviewFiles([preview], null, destination.paneId, sessionId, destination.address);
      else if (destination) revealInExplorer(preview, undefined, false, destination);
      else showConversationFile(preview, sessionId);
    }

    function currentConversation(sessionId) {
      return Boolean(sessionId && sessionId === presentedSession && sessionId === sidebar.mounted.getSnapshot());
    }

    function changedFilePath(button) {
      const card = button.closest('[data-changed-files]');
      const description = document.getElementById(button.getAttribute('aria-describedby'));
      const sessionId = card?.closest('[data-conversation-content]')?.dataset.conversationSession;
      if (sessionId !== sidebar.mounted.getSnapshot() || !card?.contains(description)) return;
      return localPath(description.textContent);
    }

    scope.inject(['contextMenus'], menuScope => {
      menuScope.effect(() => installConversationFileMenu(menuScope, {
        current: currentConversation, changedPath: changedFilePath, statFile, openLocal,
        locate: file => revealInExplorer(file, undefined, true),
        openPreviewFloat, findPreviewFile, pin: entry => previews.setPinned(entry, true),
      }));
    });

    function installFileOpener() {
      const openResource = sidebar.openResource;
      let fileClick;
      const pending = new Set();
      let dragSource;
      let clicked;
      let chatClick;
      // Let the actual host click supply the original index, even for an
      // older turn that changed a path also present in a newer card.
      function rememberClick(event) {
        chatClick = undefined;
        if (dragSource || event.defaultPrevented || event.button !== 0) return;
        const content = event.target.closest?.('[data-conversation-content]');
        const sessionId = content?.dataset.conversationSession;
        if (event.isTrusted && currentConversation(sessionId) && isDesktopFilesPage(location)) {
          const origin = chatClick = { sessionId };
          // DSH resolves relative links and line numbers during this click.
          setTimeout(() => { if (chatClick === origin) chatClick = undefined; }, 0);
        }
        const button = event.target.closest?.(changedFileButton);
        if (!button) return;
        const request = changedFileRequest(button);
        if (!request) return;
        chatClick = undefined;
        clicked = request;
        setTimeout(() => { if (clicked === request) clicked = undefined; }, 0);
      }
      function openFile(request, onUnavailable, destination) {
        const controller = new AbortController();
        if (!destination && preferences.get().conversationFileView === 'split') {
          fileClick?.abort();
          fileClick = controller;
        }
        pending.add(controller);
        void openConversationFile(request, controller.signal, onUnavailable, destination)
          .finally(() => pending.delete(controller));
      }
      function open(address, options) {
        const changed = dragSource?.changed;
        if (changed && address.startsWith(changesReviewPrefix)) {
          if (address.startsWith(changesReviewPrefix + encodeURIComponent(changed.sessionId) + '/')) {
            dragSource.file = { ...changed, review: { address, params: options?.params } };
          }
          return;
        }
        if (!dragSource && reviewTurn(address, sidebar.mounted.getSnapshot())) {
          const review = { address, params: options?.params };
          if (clicked && reviewTarget(review, clicked.sessionId)) {
            const request = { ...clicked, review };
            clicked = undefined;
            openFile(request, () => {
              openResource.call(this, address, { ...options, destination: 'float' });
              reviews.opened(address);
            });
            return;
          }
          const opened = openResource.call(this, address, { ...options, destination: 'float' });
          reviews.opened(address);
          return opened;
        }
        const request = (!options || Object.keys(options).every(key => key === 'params')) && fileRequest(address, options);
        if (!request) return openResource.call(this, address, options);
        if (dragSource) {
          dragSource.file = request;
          return;
        }
        if (chatClick?.sessionId === request.sessionId) {
          request.desktopClick = true;
          chatClick = undefined;
        }
        openFile(request);
      }
      function changedFileRequest(button) {
        const sessionId = sidebar.mounted.getSnapshot();
        const absolute = changedFilePath(button);
        if (absolute && sessionId) {
          const address = resourceAddress(absolute, sessionId);
          return { address, sessionId, file: sessionFilePath(address, sessionId) };
        }
      }
      function readDragSource(button) {
        const isChanged = button.matches(changedFileButton);
        const changed = isChanged ? changedFileRequest(button) : undefined;
        if (isChanged && !changed) return;
        // Capture Harness's file or review address without opening the tab until drop.
        const capture = { changed };
        dragSource = capture;
        try { button.click(); }
        finally { dragSource = undefined; }
        return capture.file ?? changed;
      }
      sidebar.openResource = open;
      resolveRow = row => reviewTarget(readDragSource(row)?.review, sidebar.mounted.getSnapshot());
      const stopDrop = installConversationDrop(sidebar.mounted, readDragSource, (request, paneId, previewAddress) => {
        const { sessionId, review } = request;
        if (sidebar.mounted.getSnapshot() !== sessionId) return;
        openFile(request, () => {
          if (review) sidebar.openResource(review.address, { paneId: dockedPane(paneId), params: review.params });
          else openDocument(request.address, { paneId, params: request.params });
        }, { paneId, address: previewAddress });
      });
      document.addEventListener('click', rememberClick, true);
      const cancel = () => {
        clicked = undefined;
        chatClick = undefined;
        links.reset();
        for (const controller of pending) controller.abort();
        pending.clear();
      };
      const stop = sidebar.mounted.subscribe(cancel);
      return () => {
        document.removeEventListener('click', rememberClick, true);
        resolveRow = undefined;
        stopDrop();
        stop();
        cancel();
        if (sidebar.openResource === open) sidebar.openResource = openResource;
      };
    }

    function refreshDirectories(paths, moved = []) {
      previews.removePaths(moved);
      for (const view of new Set([...viewList, ...[...inactiveGroups.values()].flatMap(group => group.viewList)])) {
        view.fileActions?.invalidate(paths, moved);
      }
    }

    function updateRenamedPath(from, to) {
      if (from === to) return;
      renameFavorites(from, to);
      previews.rename(from, to);
      for (const view of new Set([...viewList, ...[...inactiveGroups.values()].flatMap(group => group.viewList)])) {
        view.fileActions?.rename(from, to);
      }
      refreshDirectories([parentOf(from), parentOf(to)].filter(Boolean));
    }

    function Anchor({ sessionId, useTabInfo }) {
      const { tab, panel } = useTabInfo();
      const floating = isFloatingPane(panel, sidebar.mountedSurface?.()?.layout);
      const anchor = react.useRef(null);
      const view = react.useSyncExternalStore(subscribe, () => boundView(sessionId, tab.id));
      const navigation = tab.navigation;
      // A collapsed drawer still owns its active folder. Only park it on
      // a real tab/session change, not when the shell marks it invisible.
      const layout = sidebar.mountedSurface?.()?.layout;
      const keepAttached = Boolean(anchor.current && view?.host.parentNode === anchor.current);
      const attached = tab.visible || (!floating && keepAttached && layout?.expanded === false &&
        sidebar.mounted.getSnapshot() === sessionId && layout.nodes[panel.id]?.activeTabId === tab.id);
      // DockKit keeps visited folder bodies connected. Leave the list in
      // its native cell while hidden; only park on actual slot teardown.
      react.useLayoutEffect(() => {
        if (!view) return;
        const element = anchor.current;
        const cell = element.closest('[data-dockkit-host="dock"]');
        cell?.setAttribute('data-dwe-folder-cell', '');
        return () => {
          cell?.removeAttribute('data-dwe-folder-cell');
          if (view.host.parentNode === element && parking.isConnected) parkHost(view.host, parking, view.lastBounds);
        };
      }, [view, sessionId, tab.id]);
      react.useLayoutEffect(() => {
        if (!attached || !view) return;
        const element = anchor.current;
        const target = { sessionId, paneId: panel.id, isFloating: floating, tabId: tab.id };
        if (!floating) sidebarWidth?.initialize();
        movePreview(view.host, element);
        view.setTarget(target);
        // A late first measurement can restore a previously hidden list
        // without a forced layout during the native tab switch.
        const sizes = new ResizeObserver(([record]) => {
          const { width, height } = record.contentRect;
          if (view.target !== target || !height || !width) return;
          view.lastBounds = { width, height };
          if (view.saved.scroll) restoreFolderScroll(view);
        });
        sizes.observe(view.host);
        const trackList = event => {
          if (event.target.matches?.('.dwe-list') && view.target === target) {
            rememberFolderScroll(view, event.target);
            scheduleLayoutSave();
          }
        };
        view.host.addEventListener('scroll', trackList, { capture: true, passive: true });
        capturePresentation(sessionId);
        return () => {
          sizes.disconnect();
          view.host.removeEventListener('scroll', trackList, true);
          if (view.target !== target) return;
          // Reading clientHeight on a tab DockKit already hid would force
          // layout of the incoming folder in the middle of React's commit.
          if (detached || sidebar.mounted.getSnapshot() !== sessionId || element.closest('[data-dockkit-host][hidden]')) {
            view.saved.scroll ??= view.saved.lastScroll;
          } else pauseFolder(view);
          view.setTarget(undefined);
          capturePresentation(sessionId);
        };
      }, [view, sessionId, tab.id, attached, panel.id, floating]);
      // The native actions object can change when the other pane receives
      // focus. Refresh its command binding without moving the folder DOM.
      react.useLayoutEffect(() => {
        if (!tab.visible || !view) return;
        const dispose = tab.actions.bindCommands?.({ refresh: () => view.fileActions?.refresh() });
        return () => dispose?.();
      }, [view, tab.visible, tab.actions]);
      react.useEffect(() => {
        if (!tab.visible || !view || view.handledNavigation === navigation) return;
        const { address, params } = navigation;
        const file = sessionFilePath(address, sessionId);
        if (!file) return;

        const controller = new AbortController();
        const { signal } = controller;
        const isCurrent = () => !signal.aborted && !tab.signal?.aborted
          && sidebar.mounted.getSnapshot() === sessionId && boundView(sessionId, tab.id) === view;
        async function reveal() {
          const metadata = await statFile(sessionId, file, signal);
          if (!isCurrent()) return;
          view.handledNavigation = navigation;
          if (metadata) {
            view.revealedFile = true;
            revealFile(view, metadata, params?.line);
          } else {
            openDocument(address, { paneId: panel.id, params, replaceTab: view.revealedFile ? undefined : tab.id });
          }
        }
        void reveal();
        return () => controller.abort();
      }, [view, sessionId, tab.id, tab.visible, navigation, panel.id]);
      return h('div', { className: 'dwe-host', ref: anchor });
    }

    function Title({ sessionId, useTabInfo }) {
      useExplorerLocale();
      const { tab } = useTabInfo();
      const path = react.useSyncExternalStore(subscribe, () => boundView(sessionId, tab.id)?.path ?? null);
      const workspaceMode = react.useSyncExternalStore(subscribe, () => Boolean(boundView(sessionId, tab.id)?.workspaceRoot));
      const autoCollapse = react.useSyncExternalStore(preferences.subscribe, () => preferences.get().workspaceTabsAutoCollapse);
      react.useLayoutEffect(() => {
        if (tab.visible) capturePresentation(sessionId);
      }, [sessionId, tab.visible, tab.id]);
      const label = react.useSyncExternalStore(subscribe, () =>
        folderLabel(boundView(sessionId, tab.id)));
      async function tabAction(id) {
        const view = boundView(sessionId, tab.id);
        if (!path || view?.path !== path) return;
        try {
          if (id === 'path') {
            await copyPathText(path);
            window.dispatchEvent(new Event('dwe-clipboard-change'));
            view.fileActions?.setActionNotice(trExplorer('ui.folderPathCopied'));
          } else if (id === 'reveal') await openLocal(path, 'reveal');
        } catch (error) { view.fileActions?.setActionError(error.message); }
      }
      return h(ExplorerTitle, { path, workspaceMode, autoCollapse, label, tabAction });
    }

    const View = react.memo(function View({ view, cwd, followWorkspace }) {
      useExplorerLocale();
      const target = react.useSyncExternalStore(view.subscribeTarget, view.getTarget);
      const expandedNow = react.useSyncExternalStore(subscribe, () => Boolean(target && !target.isFloating && sidebar.isExpanded()));
      react.useEffect(() => () => { if (!view.target) view.host.remove(); }, [view]);
      const sessionId = target?.sessionId;
      const favoritesDisplay = react.useSyncExternalStore(preferences.subscribe, () => preferences.get().favoritesDisplay);
      const workspaceButtonDisplay = react.useSyncExternalStore(preferences.subscribe, () => preferences.get().workspaceButtonDisplay);
      // Fresh restored tabs have no DOM or directory request until
      // first attachment. Once visited, retain the portal and its state.
      if (!target && !view.visited) return null;
      return reactDom.createPortal(h(Explorer, {
        sessionId, cwd, followWorkspace, saved: view.saved,
        reading: Boolean(target && (target.isFloating || expandedNow)),
        initialPath: view.initialPath, initialWorkspaceRoot: view.initialWorkspaceRoot,
        favoritesDisplay, workspaceButtonDisplay, preferences,
        getTarget: view.getTarget, bindFileActions: view.bindFileActions,
        onPath: view.onPath, openLocal, openFolderTab, refreshDirectories, updateRenamedPath, getInput,
        openFileTab: file => locateInNewTab(file, target?.paneId),
        previewPane: view.previewPane, panelStack, saveLayout: view.save,
        surfaceFor, parkSurface, hasWindowReader, bindInlinePreview: view.bindInlinePreview,
        subscribePreviewShortcuts: subscribe,
        previewShortcutStatus: file => {
          const entry = findPreviewFile(sessionId, file);
          if (entry) return entry.unpinned ? 'unpinned' : 'pinned';
        },
        claimInlineMedia: (file, root) => claimInlineMedia(view, file, root),
        openInlinePreviewAs: (file, root, mode, source) => openInlinePreviewAs(view, file, root, mode, source),
        openPreviewFiles: view.openPreviewFiles,
        onDoubleClickPreview: (file, floating) => floatDock.animateFileOpen(findPreviewFile(sessionId, file), floating),
        floatPreview: (file, root) => openPreviewFloat(sessionId, { file: view.withOrigin(file), root }),
        fullscreenPreview: (file, root) => openPreviewFloat(sessionId, { file: view.withOrigin(file), root, maximized: true }),
      }), view.host);
    });

    function installGuideComputerShortcut() {
      const cards = new Map();
      let guideColumn;
      const selector = 'div[data-sidebar-right-guide-entry="' + tabKind + '"]:not(.dwe-guide-entry)';
      let frame;

      function openDisks(card) {
        const paneId = card.closest('[data-dockkit-pane], [data-dockkit-float]');
        const id = paneId?.dataset.dockkitPane ?? paneId?.dataset.dockkitFloat;
        const owner = card.closest('[data-sidebar-right-session]');
        if (!id || owner?.dataset.sidebarRightSession !== sidebar.mounted.getSnapshot()) return;
        const layout = sidebar.mountedSurface?.()?.layout;
        const tabId = layout?.nodes[id]?.activeTabId;
        const tab = layout?.tabs[tabId];
        if (tab?.kind !== 'guide') return;
        sidebar.openResource(computerPrefix + browserId(), { kind: tabKind, paneId: id, replaceTab: tabId });
        syncTabs();
      }

      function sync() {
        frame = undefined;
        for (const [card, button] of cards) {
          if (card.isConnected && button.parentNode === card) continue;
          button.remove();
          cards.delete(card);
        }
        for (const card of guideColumn.querySelectorAll(selector)) {
          if (cards.has(card) || !card.querySelector(':scope > button')) continue;
          const button = document.createElement('button');
          button.type = 'button';
          button.title = trExplorer('ui.openLocation', { place: localText(localHomeLabel) });
          button.setAttribute('aria-label', button.title);
          button.className = 'dwe-guide-compat-computer';
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', myPcIconViewBox);
          svg.setAttribute('width', String(26 * myPcIconRatio));
          svg.setAttribute('height', '26');
          svg.setAttribute('aria-hidden', 'true');
          svg.innerHTML = myPcIconMarkup;
          button.append(svg);
          button.addEventListener('click', event => {
            event.stopPropagation();
            openDisks(card);
          });
          cards.set(card, button);
          card.append(button);
        }
      }

      const observer = new MutationObserver(records => {
        if (frame !== undefined || !records.some(({ target, addedNodes, removedNodes }) =>
          target instanceof Element && !target.closest('.dwe-host, .dwe-preview-surface, .dwe-parked-hosts, .dwe-parked-preview-surfaces') && (target.matches(selector) || [...addedNodes, ...removedNodes].some(node =>
            node instanceof Element && (node.matches(selector) || node.querySelector(selector)))))) return;
        frame = requestAnimationFrame(sync);
      });
      const stopColumn = observeSidebarColumn(observer, { subtree: true, childList: true }, column => {
        guideColumn = column;
        sync();
      });
      return () => {
        stopColumn();
        cancelAnimationFrame(frame);
        for (const button of cards.values()) button.remove();
      };
    }

    function ExplorerGuide({ kind, title, description, useTabInfo }) {
      useExplorerLocale();
      const { tab, panel } = useTabInfo();
      function openFromGuide(open) {
        open();
        syncTabs();
      }
      return h('div', { className: 'dwe-guide-entry', 'data-sidebar-right-guide-entry': kind },
        h('button', { type: 'button', className: 'dwe-guide-main',
          onClick: () => {
            openFromGuide(() => tab.actions.openTab(tabKind, { replaceTab: true }));
            tab.actions.close();
          },
        },
        h(CardIcon, { size: description === undefined ? 22 : 26 }),
        h('span', { className: 'dwe-guide-copy' },
          h('span', { className: 'dwe-guide-title' }, title),
          description !== undefined && h('span', { className: 'dwe-guide-description' }, description))),
        h('button', { type: 'button', className: 'dwe-guide-computer', title: trExplorer('ui.openLocation', { place: localText(localHomeLabel) }),
          'aria-label': trExplorer('ui.openLocation', { place: localText(localHomeLabel) }),
          onClick: () => openFromGuide(() => sidebar.openResource(computerPrefix + browserId(), {
            kind: tabKind, paneId: panel.id, replaceTab: tab.id,
          })),
        }, h(CardIcon, { computer: true })));
    }

    function shortcutRows(entries, group) {
      if (!group || !entries.length) return [];
      const panes = new Map();
      for (const pane of Object.values(sidebar.mountedSurface?.()?.layout?.nodes ?? {})) {
        for (const id of pane.tabs ?? []) panes.set(id, pane);
      }
      return entries.filter(entry => entry.group === group && entry.stack.tabs.length && !entry.unpinned)
        .map(entry => ({ entry, ...(shortcutPresentation(entry, panes) ?? entry.shortcut) }));
    }

    function Keeper({ useSessions, renderFactorySlot }) {
      const sessionId = react.useSyncExternalStore(sidebar.mounted.subscribe, sidebar.mounted.getSnapshot);
      // Tab focus and floating geometry publish new inventories too. Only
      // changes to hidden reader/guide chips need a rail reconciliation.
      const inventory = react.useSyncExternalStore(sidebar.openTabs.subscribe, () => JSON.stringify([
        previews.find(sessionId).map(tab => tab.tabId ?? tab.id),
        protectedGuides(sidebar.mountedSurface()?.layout),
      ]));
      react.useSyncExternalStore(floatDock.subscribe, floatDock.getWindowSnapshot);
      react.useSyncExternalStore(subscribe, () => shortcutRows(previews.entries(), presentedGroup)
        .map(({ entry, floating, displayed }) => entry.address + ':' + Number(floating) + Number(displayed)).join(','));
      const currentViews = react.useSyncExternalStore(subscribe, () => viewList);
      const entries = react.useSyncExternalStore(subscribe, previews.entries);
      const currentGroup = react.useSyncExternalStore(subscribe, () => presentedGroup);
      const currentWorkspace = react.useSyncExternalStore(subscribe, () => workspace);
      const cwd = useSessions(state => sessionId ? state.byId[sessionId]?.cwd : undefined);
      const tabScope = react.useSyncExternalStore(preferences.subscribe, () => preferences.get().tabScope);
      const motionEnabled = react.useSyncExternalStore(preferences.subscribe, () => preferences.get().motionEnabled);
      const followsWorkspace = currentGroup !== undefined && currentGroup !== 'global';
      // A departing group must finish with its own workspace before the incoming views mount.
      const viewCwd = sessionId === presentedSession && browseGroup(tabScope, sessionId, localPath(cwd)) === currentGroup
        ? cwd : currentWorkspace;
      react.useLayoutEffect(() => {
        if (sessionId && sidebar.mounted.getSnapshot() === sessionId) present(sessionId, cwd, tabScope);
      }, [sessionId, cwd, tabScope]);
      const reviewEntries = react.useSyncExternalStore(reviews.subscribe, reviews.entries);
      const shortcuts = shortcutRows(entries, currentGroup);
      for (const entry of reviewEntries) shortcuts.push({ entry, floating: true, displayed: entry.window?.dockOrder === undefined });
      react.useLayoutEffect(() => {
        for (const { entry, floating, displayed } of shortcuts) {
          if (floating !== undefined) entry.shortcut = { floating, displayed };
        }
      }, [shortcuts]);
      const currentSet = react.useMemo(() => new Set(currentViews), [currentViews]);
      const views = react.useMemo(() => [...new Set([...currentViews,
        ...[...inactiveGroups.values()].flatMap(group => group.viewList)])], [currentViews, currentGroup]);
      const folders = react.useMemo(() => views.map(view =>
        h(View, { key: view.address, view,
          cwd: currentSet.has(view) ? viewCwd : view.lastWorkspace,
          followWorkspace: currentSet.has(view) && followsWorkspace })),
        [views, currentSet, viewCwd, followsWorkspace]);
      const readers = react.useMemo(() => entries.map(entry =>
        h(PreviewPresentation, { key: entry.key, entry })), [entries]);
      return h(react.Fragment, null,
        reviewEntries.map(entry => h(PreviewFloatControls, { key: entry.key, dock: floatDock, entry,
          openFloat: () => floatDock.maximize(entry, false) })),
        h(PreviewFloatDock, { dock: floatDock, host: floatDockHost, shortcuts, activate: togglePreview,
          getSessionId: sidebar.mounted.getSnapshot, drop: openShortcutAt, getDropPreview: getShortcutDropPreview, prepareShortcutLoad, motionEnabled,
          openFile: openPreviewFile, locateFile: locateInNewTab,
          switchPreview: (entry, maximized) => openShortcutAt(entry, { maximized }),
          openEmpty: sessionId ? () => openPreviewFloat(sessionId) : undefined }),
        h(HiddenPreviewTabs, { tabs: previews.find(sessionId), guides: protectedGuides(sidebar.mountedSurface()?.layout) }),
        folders, readers, h(PreviewSurfaces, { views, inventory, renderFactorySlot }));
    }

    scope.effect(() => {
      const style = document.createElement('style');
      style.dataset.dshWorkspaceExplorer = '';
      style.textContent = explorerCss;
      document.head.appendChild(style);
      const disposeThumbs = installScrollThumbs(document);
      const disposeHistory = installConversationHistory(sidebar);
      document.body.append(parking, surfaceParking);
      function wheel(event) {
        if (!(event.target instanceof Element)) return;
        const scroller = event.target.closest('.dwe-path, .dwe-preview-tabs, .dwe-toolbar, [data-dwe-extension-area="file-footer"]');
        if (scroller) scrollHorizontally(event, scroller);
        else scrollSidebarTabs(event);
      }
      document.addEventListener('wheel', wheel, { passive: false, capture: true });
      const disposeReviews = reviews.install();
      const disposeFileOpener = installFileOpener();
      const disposeGuideComputer = installGuideComputerShortcut();
      const disposeConversationPathDrop = installConversationPathDrop(sidebar.mounted, getInput);
      let disposeMouseGestures;
      const motionAttribute = 'data-dwe-motion-off';
      const root = document.documentElement;
      function syncInteractionPreferences() {
        const motionOff = !preferences.get().motionEnabled;
        const wasOff = root.hasAttribute(motionAttribute);
        root.toggleAttribute(motionAttribute, motionOff);
        if (motionOff && !wasOff) floatDock.stopMotion();
        if (preferences.get().gesturesEnabled) {
          disposeMouseGestures ??= installMouseGestures(gestureAction, gestureBadgeBounds,
            direction => preferences.get().gestures[direction]);
        } else {
          disposeMouseGestures?.();
          disposeMouseGestures = undefined;
        }
      }
      syncInteractionPreferences();
      const disposePreferences = preferences.subscribe(syncInteractionPreferences);
      window.addEventListener('storage', preferences.onStorage);
      const drawer = installCompactDrawer(sidebar, () => sidebarWidth);
      compactDrawer = drawer;
      const disposeMotion = installSidebarMotion(sidebar, panel => {
        // Expansion alone need not publish a new tab inventory. Keep a
        // fallback for seats already released by the time mounted changes.
        if (!detached && !projecting && panel?.dataset.sidebarRightSession === presentedSession &&
            presentedSession && sidebar.mounted.getSnapshot() === presentedSession) {
          const visible = sidebar.isExpanded();
          if (visible !== expanded) {
            expanded = visible;
            notify();
          }
        }
        drawer.sync(panel);
        panelStack.sync(panel);
      });
      const disposeSidebarClose = installSidebarClose(sidebar, () => projecting || detached);
      const disposeSidebarRecovery = installEmptySidebarRecovery(sidebar, () => projecting || detached);
      const disposeSidebarFade = installSidebarFade(sidebar, tabKind);
      const disposeSidebarTabInteractions = installSidebarTabInteractions(sidebar.mounted, preferences, id => {
        if (!bindings.has(id)) return false;
        sidebar.close(id);
        return true;
      });
      const disposeSidebarHeaderControls = installSidebarHeaderControls(sidebar, preferences, floatDockHost, (sessionId, paneId) => {
        if (projecting || detached) return false;
        projecting = true;
        try {
          return mergeSidebarPane(sidebar, sessionId, paneId);
        } finally {
          projecting = false;
          syncTabs();
        }
      }, syncPreviewSidebar, drawer.sync, drawer.toggleMode);
      const disposeFloatBackdrop = floatDock.installBackdrop(() => ({
        sessionId: sidebar.mounted.getSnapshot(), layout: sidebar.mountedSurface?.()?.layout,
      }));
      const disposeFloatQuickMinimize = floatDock.installQuickMinimize(() => preferences.get().quickFloatMinimize);
      const disposeExtensions = installExtensionEffects(preferences);
      const disposeTabs = sidebar.openTabs.subscribe(syncTabs);
      const disposeDesktopDrop = installDesktopPreviewDrop(sidebar.mounted, openPreviewFiles);
      const disposeSwitch = sidebar.mounted.subscribe(() => {
        closeDepartingTabs();
        floatDock.refreshBackdrop();
      });
      // A click inside a reader or conversation cannot resize the native layout.
      let resizePointer;
      const trackResize = event => {
        if (event.target.closest?.('[data-side="rightbar"], [data-dockkit-divider], [data-dockkit-float-grip], [data-dockkit-float-resize], [data-dockkit-tab]')) {
          resizePointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }
      };
      const snapshotAfterResize = event => {
        if (event.pointerId !== resizePointer?.id) return;
        const { x, y } = resizePointer;
        resizePointer = undefined;
        if (Math.abs(event.clientX - x) < 4 && Math.abs(event.clientY - y) < 4) return;
        capturePresentation(presentedSession);
      };
      window.addEventListener('pointerdown', trackResize, true);
      window.addEventListener('pointerup', snapshotAfterResize, true);
      window.addEventListener('pointercancel', snapshotAfterResize, true);
      window.addEventListener('pagehide', saveLayout);
      return () => {
        stopMusic();
        disposeFileOpener();
        disposeReviews();
        disposeGuideComputer();
        disposeConversationPathDrop();
        disposePreferences();
        root.removeAttribute(motionAttribute);
        disposeMouseGestures?.();
        window.removeEventListener('storage', preferences.onStorage);
        disposeMotion();
        disposeHistory();
        disposeThumbs();
        disposeSidebarClose();
        disposeSidebarRecovery();
        disposeSidebarFade();
        disposeSidebarTabInteractions();
        disposeSidebarHeaderControls();
        drawer.dispose();
        compactDrawer = undefined;
        panelStack.dispose();
        disposeFloatQuickMinimize();
        disposeFloatBackdrop();
        floatDock.clearShortcutFlights();
        floatDockHost.remove();
        disposeExtensions();
        disposeTabs();
        disposeDesktopDrop();
        window.removeEventListener('pointerdown', trackResize, true);
        window.removeEventListener('pointerup', snapshotAfterResize, true);
        window.removeEventListener('pointercancel', snapshotAfterResize, true);
        window.removeEventListener('pagehide', saveLayout);
        clearTimeout(saveTimer);
        stopWaiting();
        disposeSwitch();
        notificationQueued = false;
        detached = false;
        finishHandoff();
        document.removeEventListener('wheel', wheel, true);
        parking.remove();
        surfaceParking.remove();
        style.remove();
      };
    });
    scope.inject(['layout'], layoutScope => {
      layoutScope.effect(() => {
        const width = installSidebarWidth(layoutScope.layout, document, preferences, () => presentedGroup);
        sidebarWidth = width;
        preferences.applySidebarWidth = width.applyCurrent;
        if (activeView?.target && !activeView.target.isFloating) width.initialize();
        return () => {
          sidebarWidth = undefined;
          delete preferences.applySidebarWidth;
          width.dispose();
        };
      });
    });
    for (const [name, key, component] of [
      ['shell.overlay', undefined, Keeper],
      ['sidebar.right.pane.tab', id, Anchor],
      ['sidebar.right.pane.tab.title', id, Title],
      ['sidebar.right.pane.tab', PREVIEW_KIND, StandalonePreview],
      ['sidebar.right.pane.tab.title', PREVIEW_KIND, PreviewTitle],
      ['sidebar.right.pane.tab', PREVIEW_WINDOW_KIND, StandalonePreview],
      ['sidebar.right.pane.tab.title', PREVIEW_WINDOW_KIND, PreviewTitle],
      ['sidebar.right.tab.guide.entry', id, ExplorerGuide],
    ]) {
      scope.effect(() => scope.slots.inject(name, () =>
        scope.slots.register(key ? { name, key } : { name, id }, component)));
    }
    // We hold our own kind and never claim `files`. A sibling sidebar plugin takes `files`
    // over for its own tree, and two providers racing for one kind makes whichever loses
    // log a registration error — so the `files` row is left to that plugin (or to the
    // built-in page when it steps aside), and file clicks still land on our page through
    // installFileOpener(), which patches the host's openResource whatever kind is in front.
    scope.effect(() => scope.sidebarRightTabs.register({
      id: PREVIEW_KIND, kind: PREVIEW_KIND, priority: 'extension', multiple: true, title: () => trExplorer('ui.filePreview'),
    }));
    scope.effect(() => scope.sidebarRightTabs.register({
      id: PREVIEW_WINDOW_KIND, kind: PREVIEW_WINDOW_KIND, priority: 'extension', title: () => trExplorer('ui.filePreview'),
    }));
    scope.effect(() => {
      // The tab strip and the guide row both read 电脑文件资源管理器.
      const label = () => trExplorer('ui.fileExplorer');
      const dispose = scope.sidebarRightTabs.register({
        id, kind: OWN_KIND, priority: 'extension', multiple: true, keepMounted: true, title: label,
        guide: [{
          // Guide entries sort by this number alone (registry `guide()` sorts `left.order - right.order`),
          // so a large negative value puts ours first whether or not a sibling sidebar plugin
          // contributes cards of its own.
          id: 'workspace', commandId: 'workspace.files', order: -1000000,
          title: label,
          description: () => trExplorer('ui.openAWorkspaceThenClickThe'),
          icon: CardIcon,
        }],
      });
      syncTabs();
      return () => dispose();
    });
  });
}

export { apply, inject };
