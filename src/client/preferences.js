import { t as trExplorer, localText } from '../locales/index.js';
import { extensions } from '../extensions/index.js';
import { fileManagerLabel } from '../ui/platform.js';
import { previewFloatBlurPercent } from './preview-float-size.js';

const preferenceKey = 'dsh-workspace-explorer.preferences';

export const tabScopes = {
  get global() { return trExplorer('ui.independent'); },
  get workspace() { return trExplorer('ui.byWorkspace'); },
  get session() { return trExplorer('ui.byConversation'); },
};

export const sidebarPixelRange = { min: 50, max: 1500, step: 50, defaultValue: 500 };
export const fileGutterRange = { min: 0, max: 48, defaultValue: 24 };

export const buttonDisplays = {
  get expanded() { return trExplorer('ui.alwaysExpanded'); },
  get auto() { return trExplorer('ui.autoCollapse'); },
  get collapsed() { return trExplorer('ui.alwaysCollapsed'); },
  get more() { return trExplorer('ui.moveToMore'); },
};

export const conversationFileViews = {
  get split() { return trExplorer('ui.locateAndPreviewBelow'); },
  get window() { return trExplorer('ui.openInFloatingWindow'); },
  get maximized() { return trExplorer('ui.maximizePreview'); },
};

export const fileDoubleClickActions = {
  get native() { return trExplorer('ui.openWithDefaultApp'); },
  get preview() { return trExplorer('ui.openInFloatingWindow'); },
  get fullscreen() { return trExplorer('ui.maximizePreview'); },
  get shortcut() { return trExplorer('ui.pinToSidebar'); },
  get reveal() { return trExplorer('ui.showIn', { app: localText(fileManagerLabel) }); },
};

export const bottomPreviewModes = {
  get click() { return trExplorer('ui.automatic'); }, get closed() { return trExplorer('ui.manual'); },
};

const defaultFileOpenSettings = {
  conversationFileView: 'window', fileDoubleClick: 'preview', bottomPreviewMode: 'click',
};

export const fileOpenPresets = [
  {
    get label() { return trExplorer('ui.default'); },
    get description() { return trExplorer('ui.forWorkingWithMostFilesInside'); },
    settings: defaultFileOpenSettings,
  },
  {
    get label() { return trExplorer('ui.browseFirst'); },
    get description() { return trExplorer('ui.forBrowsingFilesInDSHAnd'); },
    settings: { conversationFileView: 'split', fileDoubleClick: 'native', bottomPreviewMode: 'click' },
  },
  {
    get label() { return trExplorer('ui.fullScreenReading'); },
    get description() { return trExplorer('ui.clickAFileInChatOr'); },
    settings: { conversationFileView: 'maximized', fileDoubleClick: 'fullscreen', bottomPreviewMode: 'closed', manualPreviewOpen: true },
  },
];

export function matchingFileOpenPreset(state) {
  return fileOpenPresets.find(({ settings }) => Object.entries(settings).every(([key, value]) => key === 'manualPreviewOpen' || state[key] === value));
}

export const quickFloatMinimizeActions = {
  get blank() { return trExplorer('ui.doubleClickEmptyChatSpace'); },
  get anywhere() { return trExplorer('ui.tripleClickAnywhere'); },
  get composer() { return trExplorer('ui.doubleClickTheComposer'); },
  get none() { return trExplorer('ui.none'); },
};

export const gestureDirections = [
  ['left', trExplorer('ui.left')],
  ['right', trExplorer('ui.right')],
  ['up', trExplorer('ui.up')],
  ['down', trExplorer('ui.down')],
];

export const gestureActions = {
  get back() { return trExplorer('ui.back'); },
  get forward() { return trExplorer('ui.forward'); },
  get up() { return trExplorer('ui.upOneLevel'); },
  get none() { return trExplorer('ui.none'); },
};

const defaultGestures = { left: 'back', right: 'forward', up: 'up', down: 'none' };

function normalize(value) {
  const previewFloatPercent = Number(value?.previewFloatPercent);
  const fileGutter = value?.fileGutter;
  const pixels = Number(value?.initialSidebarPixels);
  const { min, max, step, defaultValue } = sidebarPixelRange;
  return {
    tabScope: Object.hasOwn(tabScopes, value?.tabScope) ? value.tabScope : 'global',
    conversationFileView: Object.hasOwn(conversationFileViews, value?.conversationFileView) ? value.conversationFileView : defaultFileOpenSettings.conversationFileView,
    previewFloatPercent: Number.isInteger(previewFloatPercent) && previewFloatPercent >= 10 && previewFloatPercent <= 100
      ? previewFloatPercent : previewFloatBlurPercent,
    fileDoubleClick: Object.hasOwn(fileDoubleClickActions, value?.fileDoubleClick)
      ? value.fileDoubleClick : defaultFileOpenSettings.fileDoubleClick,
    quickFloatMinimize: Object.hasOwn(quickFloatMinimizeActions, value?.quickFloatMinimize) ? value.quickFloatMinimize : 'blank',
    motionEnabled: value?.motionEnabled !== false,
    sidebarWidthMode: value?.sidebarWidthMode === 'fixed' ? 'fixed' : 'ratio',
    initialSidebarPixels: pixels >= min && pixels <= max && (pixels - min) % step === 0 ? pixels : defaultValue,
    initialSidebarPercent: Number.isInteger(Number(value?.initialSidebarPercent)) && Number(value.initialSidebarPercent) >= 15 && Number(value.initialSidebarPercent) <= 80
      ? Number(value.initialSidebarPercent) : 30,
    fileGutter: Number.isInteger(fileGutter) && fileGutter >= fileGutterRange.min && fileGutter <= fileGutterRange.max
      ? fileGutter : fileGutterRange.defaultValue,
    bottomPreviewMode: ['closed', 'open'].includes(value?.bottomPreviewMode) ? 'closed' : defaultFileOpenSettings.bottomPreviewMode,
    manualPreviewOpen: value?.bottomPreviewMode === 'open' || value?.manualPreviewOpen === true,
    workspaceTabsAutoCollapse: value?.workspaceTabsAutoCollapse !== false,
    favoritesDisplay: Object.hasOwn(buttonDisplays, value?.favoritesDisplay) ? value.favoritesDisplay : 'more',
    workspaceButtonDisplay: Object.hasOwn(buttonDisplays, value?.workspaceButtonDisplay) ? value.workspaceButtonDisplay : 'more',
    showComputerButton: value?.showComputerButton === true,
    showWorkspaceButton: value?.showWorkspaceButton === true,
    gesturesEnabled: value?.gesturesEnabled !== false,
    extensions: Object.freeze(Object.fromEntries(Object.entries(value?.extensions ?? {}).filter(
      ([id, option]) => /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) && (typeof option === 'boolean' || typeof option === 'string'),
    ))),
    gestures: Object.fromEntries(gestureDirections.map(([direction]) => {
      const action = value?.gestures?.[direction];
      return [direction, Object.hasOwn(gestureActions, action) ? action : defaultGestures[direction]];
    })),
  };
}

function decode(raw) {
  try { return normalize(JSON.parse(raw)); }
  catch { return normalize(null); }
}

export function createPreferences(registry = extensions) {
  let raw;
  try { raw = localStorage.getItem(preferenceKey); } catch { /* Storage may be unavailable. */ }
  let value = decode(raw);
  const listeners = new Set();

  function replace(next) {
    value = next;
    for (const listener of listeners) listener();
  }

  function update(patch) {
    const next = normalize({ ...value, ...patch });
    try { localStorage.setItem(preferenceKey, JSON.stringify(next)); }
    catch { /* Keep the choice for this window. */ }
    replace(next);
  }

  return {
    registry,
    get: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    update,
    setExtension(id, option) {
      if (!registry.accepts(id, option)) return false;
      update({ extensions: { ...value.extensions, [id]: option } });
      return true;
    },
    onStorage(event) {
      if (event.storageArea === localStorage && event.key === preferenceKey) replace(decode(event.newValue));
    },
  };
}
