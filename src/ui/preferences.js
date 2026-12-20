import { bottomPreviewModes, buttonDisplays, conversationFileViews, fileDoubleClickActions, fileGutterRange, fileOpenPresets, matchingFileOpenPreset, gestureActions, gestureDirections,
  quickFloatMinimizeActions, tabScopes } from '../client/preferences.js';
import { previewFloatBlurPercent } from '../client/preview-float-size.js';
import { localHomeLabel } from './platform.js';
import { icon } from './interface-icon.js';

const { createElement: h, useId, useSyncExternalStore } = react;
const scopeDescriptions = {
  global: '切换会话时沿用当前文件浏览标签和浏览位置。',
  workspace: '同一工作区的会话共享标签，切换工作区时恢复各自的浏览位置。',
  session: '每个会话都有自己的标签和浏览位置。',
};

function PreferenceLabel({ id, label, illustration, description }) {
  return h('div', { className: 'dwe-preference-copy' },
    h('label', { htmlFor: id }, label,
      illustration && h('span', { className: 'dwe-preference-icon', 'aria-hidden': true }, icon(illustration, 22))),
    description && h('p', { id: id + '-description', className: 'dwe-preference-description' }, description));
}

function PreferenceRow({ label, illustration, description, value, options, range, change }) {
  const id = useId();
  const displayValue = range && value + (range.unit ?? '%');
  const control = { id, 'aria-describedby': description ? id + '-description' : undefined };
  return h('div', { className: 'dwe-preference-row' },
    h(PreferenceLabel, { id, label, illustration, description }),
    range ? h('div', { className: 'dwe-preference-range' },
      h('input', { ...control, type: 'range', min: range.min, max: range.max, step: 1, value,
        'aria-valuetext': displayValue, onChange: event => change(event.target.valueAsNumber) }),
      h('output', { htmlFor: id }, displayValue))
      : options ? h('div', { className: 'dwe-preference-select' },
      h('select', { ...control, value, onChange: event => change(event.target.value) },
        Object.entries(options).map(([id, text]) => h('option', { key: id, value: id }, text))),
      h('span', { className: 'dwe-preference-chevron', 'aria-hidden': true }))
      : h('button', {
        ...control, type: 'button', role: 'switch', className: 'dwe-preference-switch',
        'aria-checked': value, onClick: () => change(!value),
      }, h('svg', { viewBox: '0 0 58 32', 'aria-hidden': true, focusable: 'false' },
        h('rect', { className: 'dwe-preference-switch-track', width: 58, height: 32, rx: 16 }),
        h('circle', { className: 'dwe-preference-switch-thumb', cx: 16, cy: 16, r: 13 }))));
}

export function ExplorerPreferences({ preferences }) {
  const state = useSyncExternalStore(preferences.subscribe, preferences.get);
  const [widthFeedback, setWidthFeedback] = react.useState('');
  const toolbarHeading = useId();
  const navigationHeading = useId();
  const presetGroup = useId();
  const currentPreset = matchingFileOpenPreset(state);
  const { tabScope, gesturesEnabled, gestures, bottomPreviewMode, workspaceTabsAutoCollapse,
    favoritesDisplay, workspaceButtonDisplay, conversationFileView, initialSidebarPercent, fileDoubleClick, motionEnabled } = state;
  const setting = (name, label, value, options, detail) => h(PreferenceRow, {
    label, value, options, ...detail, change: next => preferences.update({ [name]: next }),
  });
  return h('div', { className: 'dwe-preferences' },
    h('fieldset', null,
      h('legend', null, '文件打开预设', !currentPreset && ' · 自定义'),
      h('div', { className: 'dwe-preference-presets' }, fileOpenPresets.map(preset =>
        h('label', { key: preset.label, className: 'dwe-preference-preset' },
          h('input', { type: 'radio', name: presetGroup, checked: currentPreset === preset,
            onChange: () => preferences.update(preset.settings) }),
          h('span', null, h('strong', null, preset.label), h('small', null, preset.description),
            h('small', null, '底部预览 · ' + bottomPreviewModes[preset.settings.bottomPreviewMode]))))),
      h('section', { className: 'dwe-advanced' }, h('h3', null, '自定义打开方式'),
        h('div', { className: 'dwe-preference-rows' },
          setting('conversationFileView', '点击会话文件', conversationFileView, conversationFileViews),
          setting('fileDoubleClick', '双击文件或按 Enter', fileDoubleClick, fileDoubleClickActions),
          setting('bottomPreviewMode', '底部预览窗格设置', bottomPreviewMode, bottomPreviewModes,
            { description: {
              open: '新建标签或切换目录时自动展开底部预览。',
              closed: '点击右下角按钮可临时展开，切换目录、前进、后退或新建标签时收起。',
              click: '选中或定位文件时展开预览，没有文件选中时收起。',
            }[bottomPreviewMode] }))),
      h('div', { className: 'dwe-preference-motion' },
        h(PreferenceRow, {
          label: '减少动态效果', description: '右侧栏开关改用淡化，关闭点击飞行动画、鼠标手势轨迹和循环动效。拖放动画保持开启。', value: !motionEnabled,
          change: disabled => preferences.update({ motionEnabled: !disabled }),
        }))),
    h('fieldset', null,
      h('legend', null, '通用布局'),
      h('div', { className: 'dwe-preference-rows' },
        setting('initialSidebarPercent', '初始侧栏占窗口宽度', initialSidebarPercent, undefined,
          { range: { min: 15, max: 80 }, description: '首次使用时生效。已调整过的侧栏宽度会随布局保存。' }),
        h('div', { className: 'dwe-apply-width' },
          h('button', { type: 'button', onClick: () => setWidthFeedback(preferences.applySidebarWidth?.()
            ? '已应用 ' + initialSidebarPercent + '%' : '请先打开非全屏的文件侧栏') }, '应用到当前侧栏'),
          h('span', { role: 'status' }, widthFeedback)),
        setting('fileGutter', '文件浏览两侧安全区', state.fileGutter, undefined,
          { range: { ...fileGutterRange, unit: ' px' },
            description: '同步调整文件列表和网格左右两侧的留白，每侧默认 ' + fileGutterRange.defaultValue + ' px。' }),
        setting('workspaceTabsAutoCollapse', '工作区标签页未选中时自动折叠', workspaceTabsAutoCollapse, undefined,
          { illustration: 'file-folder-workspace' }),
        h('div', null,
          h('div', { id: toolbarHeading, className: 'dwe-preference-row' }, '地址栏'),
          h('div', { role: 'group', 'aria-labelledby': toolbarHeading, className: 'dwe-preference-subgroup' },
            setting('favoritesDisplay', '收藏夹按钮', favoritesDisplay, buttonDisplays, { illustration: 'favorites' }),
            setting('workspaceButtonDisplay', '仅浏览工作区按钮', workspaceButtonDisplay, buttonDisplays, { illustration: 'workspace-scope' }))),
        h('div', null,
          h('div', { id: navigationHeading, className: 'dwe-preference-row' }, '工具栏'),
          h('div', { role: 'group', 'aria-labelledby': navigationHeading, className: 'dwe-preference-subgroup' },
            setting('showComputerButton', '显示「回到' + localHomeLabel + '」按钮', state.showComputerButton, undefined,
              { illustration: 'home', description: '开启「仅浏览工作区」时，此按钮不可用。' }),
            setting('showWorkspaceButton', '显示「回到工作区」按钮', state.showWorkspaceButton, undefined,
              { illustration: 'workspace' }))))),
    h('fieldset', null,
      h('legend', null, '会话与小窗'),
      h('div', { className: 'dwe-preference-rows' },
        setting('tabScope', '文件浏览标签与会话的关系', tabScope, tabScopes, { description: scopeDescriptions[tabScope] }),
        setting('quickFloatMinimize', '快速收回所有小窗', state.quickFloatMinimize, quickFloatMinimizeActions),
        setting('previewFloatPercent', '小窗打开大小', state.previewFloatPercent, undefined,
          { range: { min: 10, max: 100 },
            description: '按 DSH 窗口面积计算。可见小窗合计覆盖超过 ' + previewFloatBlurPercent + '% 时，背景会模糊。直接点击会话文件打开小窗，或小窗打开时占满可用宽度或高度，也会触发模糊。点击背景取消或手动调整大小后，恢复按面积判断。' }))),
    h('details', { className: 'dwe-advanced' },
      h('summary', null, '右键手势'),
      h('div', { className: 'dwe-preference-rows' },
        setting('gesturesEnabled', '启用右键手势', gesturesEnabled),
        gesturesEnabled && h('div', { className: 'dwe-preference-subgroup' },
          gestureDirections.map(([direction, label]) => h(PreferenceRow, {
            key: direction, label, value: gestures[direction], options: gestureActions,
            change: action => preferences.update({ gestures: { ...preferences.get().gestures, [direction]: action } }),
          }))))),
    preferences.registry.features.length > 0 && h('fieldset', null,
      h('legend', null, '扩展功能'),
      h('div', { className: 'dwe-preference-rows' }, preferences.registry.features.map(({ id, setting }) => h(PreferenceRow, {
        key: id, label: setting.label, description: setting.description, options: setting.options,
        value: preferences.registry.read(id, state.extensions), change: next => preferences.setExtension(id, next),
      })))));
}
