import { extensions } from '../extensions/index.js';
import { fileManagerLabel } from '../ui/platform.js';
import { previewFloatBlurPercent } from './preview-float-size.js';

const preferenceKey = 'dsh-workspace-explorer.preferences';

export const tabScopes = {
  global: '完全独立',
  workspace: '按工作区切换',
  session: '按会话切换',
};

export const sidebarPixelRange = { min: 300, max: 1500, step: 50, defaultValue: 500 };
export const fileGutterRange = { min: 0, max: 48, defaultValue: 24 };

export const buttonDisplays = {
  expanded: '常态展开',
  auto: '自动折叠',
  collapsed: '常态折叠',
};

export const conversationFileViews = {
  split: '定位文件并在底部预览',
  full: '在右侧栏阅读',
  window: '使用小窗打开',
  maximized: '最大化预览',
};

export const fileDoubleClickActions = {
  native: '用默认应用打开',
  preview: '使用小窗打开',
  sidebar: '使用右侧栏打开',
  fullscreen: '最大化预览',
  shortcut: '添加到侧列快捷键',
  reveal: '在' + fileManagerLabel + '中显示',
};

export const bottomPreviewModes = {
  click: '自动展开', closed: '手动开关',
};

const defaultFileOpenSettings = {
  conversationFileView: 'window', fileDoubleClick: 'preview', bottomPreviewMode: 'click',
};

export const fileOpenPresets = [
  {
    label: '默认',
    description: '适合大多数工作和文件内容都在dsh中完成的用户。',
    settings: defaultFileOpenSettings,
  },
  {
    label: '浏览后细看',
    description: '适合大多数文件内容不需要在dsh里查看的用户。',
    settings: { conversationFileView: 'split', fileDoubleClick: 'native', bottomPreviewMode: 'click' },
  },
  {
    label: '会话旁阅读',
    description: '点会话文件或双击列表文件，都在右侧栏阅读。',
    settings: { conversationFileView: 'full', fileDoubleClick: 'sidebar', bottomPreviewMode: 'closed', manualPreviewOpen: true },
  },
  {
    label: '全屏阅读',
    description: '点会话文件或双击列表文件，都直接最大化预览。',
    settings: { conversationFileView: 'maximized', fileDoubleClick: 'fullscreen', bottomPreviewMode: 'closed', manualPreviewOpen: true },
  },
];

export function matchingFileOpenPreset(state) {
  return fileOpenPresets.find(({ settings }) => Object.entries(settings).every(([key, value]) => key === 'manualPreviewOpen' || state[key] === value));
}

export const quickFloatMinimizeActions = {
  blank: '双击对话框空白处',
  anywhere: '任意区域三击',
  composer: '对话框双击',
  none: '无',
};

export const gestureDirections = [
  ['left', '向左'],
  ['right', '向右'],
  ['up', '向上'],
  ['down', '向下'],
];

export const gestureActions = {
  back: '后退',
  forward: '前进',
  up: '返回上一级',
  none: '无',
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
    favoritesDisplay: Object.hasOwn(buttonDisplays, value?.favoritesDisplay) ? value.favoritesDisplay : 'auto',
    workspaceButtonDisplay: Object.hasOwn(buttonDisplays, value?.workspaceButtonDisplay) ? value.workspaceButtonDisplay : 'auto',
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
