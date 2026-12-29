import { preferencesCss } from './styles.js';
import { t as trExplorer, localText, useExplorerLocale } from '../locales/index.js';
import { disks } from './workspace.js';
import { bottomPreviewModes, buttonDisplays, conversationFileViews, fileDoubleClickActions, fileGutterRange, fileOpenPresets, matchingFileOpenPreset, gestureActions, gestureDirections,
  quickFloatMinimizeActions, sidebarPixelRange, tabScopes } from '../client/preferences.js';
import { previewFloatBlurPercent } from '../client/preview-float-size.js';
import { localHomeLabel } from './platform.js';
import { icon } from './interface-icon.js';

const { createElement: h, useId, useSyncExternalStore } = react;
const scopeDescriptions = {
  get global() { return trExplorer('ui.keepTabsAndLocationWhenSwitching'); },
  get workspace() { return trExplorer('ui.shareTabsWithinEachWorkspaceAnd'); },
  get session() { return trExplorer('ui.keepSeparateTabsAndLocationsFor'); },
};

function PreferenceLabel({ id, label, illustration, description }) {
  return h('div', { className: 'dwe-preference-copy' },
    h('label', { htmlFor: id }, label,
      illustration && h('span', { className: 'dwe-preference-icon', 'aria-hidden': true }, icon(illustration, 22))),
    description && h('p', { id: id + '-description', className: 'dwe-preference-description' }, description));
}

function PreferenceRow({ disabled, label, illustration, description, value, options, range, change }) {
  const id = useId();
  const displayValue = range && value + (range.unit ?? '%');
  const control = { id, 'aria-describedby': description ? id + '-description' : undefined };
  const slider = range && h('input', { ...control, type: 'range', min: range.min, max: range.max,
    step: range.step ?? 1, value, 'aria-valuetext': displayValue, onChange: event => change(event.target.valueAsNumber) });
  return h('div', { className: 'dwe-preference-row' },
    h(PreferenceLabel, { id, label, illustration, description }),
    range ? h('div', { className: 'dwe-preference-range' },
      range.major ? h('div', { className: 'dwe-width-scale' }, slider,
        h('div', { className: 'dwe-width-ticks', 'aria-hidden': true },
          Array.from({ length: (range.max - range.min) / range.step + 1 }, (_, index) => {
            const px = range.min + index * range.step;
            return h('span', { key: px }, (index === 0 || px % range.major === 0) && h('b', null, px));
          }))) : slider,
      h('output', { htmlFor: id }, displayValue))
      : options ? h('div', { className: 'dwe-preference-select' },
      h('select', { ...control, value, onChange: event => change(event.target.value) },
        Object.entries(options).map(([id, text]) => h('option', { key: id, value: id }, text))),
      h('span', { className: 'dwe-preference-chevron', 'aria-hidden': true }))
      : h('button', {
        ...control, disabled, type: 'button', role: 'switch', className: 'dwe-preference-switch',
        'aria-checked': value, onClick: () => change(!value),
      }, h('svg', { viewBox: '0 0 58 32', 'aria-hidden': true, focusable: 'false' },
        h('rect', { className: 'dwe-preference-switch-track', width: 58, height: 32, rx: 16 }),
        h('circle', { className: 'dwe-preference-switch-thumb', cx: 16, cy: 16, r: 13 }))));
}

function RemoteAccessSetting() {
  const [status, setStatus] = react.useState(null);
  const [pending, setPending] = react.useState(true);
  const [error, setError] = react.useState('');
  async function sync(channel, value, signal) {
    setPending(true);
    setError('');
    try {
      const result = await disks.accessSettings(channel, value, signal);
      if (!signal?.aborted) setStatus(result);
    } catch (e) {
      if (!signal?.aborted) setError(e.message);
    } finally {
      if (!signal?.aborted) setPending(false);
    }
  }
  react.useEffect(() => {
    const controller = new AbortController();
    sync(undefined, undefined, controller.signal);
    return () => controller.abort();
  }, []);
  return h('details', { className: 'dwe-advanced' },
    h('summary', null, trExplorer('ui.remoteAccess')),
    h('div', { className: 'dwe-preference-rows' },
      ...['desktop', 'web'].map(channel => h(PreferenceRow, {
        key: channel,
        label: channel === 'desktop' ? trExplorer('ui.desktopRemoteControl') : trExplorer('ui.standaloneWeb'),
        value: status?.[channel] === true, disabled: pending || !status?.canEdit,
        change: next => sync(channel, next),
      })),
      h('p', { className: 'dwe-preference-description' }, trExplorer('ui.offByDefaultAuthorizedDSHUsers')),
      status && !status.canEdit && (status.webConfig
        ? h('div', { className: 'dwe-preference-description' },
          h('p', null, trExplorer('ui.webHostConfig')),
          h('code', { style: { overflowWrap: 'anywhere', userSelect: 'text' } }, status.webConfig),
          h('p', null, trExplorer('ui.webHostToggle')))
        : h('p', { role: 'status' }, trExplorer('ui.editAccessLocally'))),
      error && h('div', { role: 'alert' }, error, ' ', h('button', { type: 'button', onClick: () => sync() }, trExplorer('ui.reload')))));
}

export function ExplorerPreferences({ preferences }) {
    useExplorerLocale();
  const state = useSyncExternalStore(preferences.subscribe, preferences.get);
  const [widthFeedback, setWidthFeedback] = react.useState('');
  const fixed = state.sidebarWidthMode === 'fixed';
  const widthValue = fixed ? state.initialSidebarPixels + ' px' : state.initialSidebarPercent + '%';
  function widthSetting(name, label, options, detail) {
    return h(PreferenceRow, { key: name, label, options, value: state[name], ...detail,
      change: next => { setWidthFeedback(''); preferences.update({ [name]: next }); } });
  }
  const toolbarHeading = useId();
  const navigationHeading = useId();
  const presetGroup = useId();
  const currentPreset = matchingFileOpenPreset(state);
  const { tabScope, gesturesEnabled, gestures, bottomPreviewMode, workspaceTabsAutoCollapse,
    favoritesDisplay, workspaceButtonDisplay, conversationFileView, fileDoubleClick, motionEnabled } = state;
  const setting = (name, label, value, options, detail) => h(PreferenceRow, {
    label, value, options, ...detail, change: next => preferences.update({ [name]: next }),
  });
  return h('div', { className: 'dwe-preferences' },
    h('fieldset', null,
      h('legend', null, trExplorer('ui.fileOpeningPresets'), !currentPreset && trExplorer('ui.custom')),
      h('div', { className: 'dwe-preference-presets' }, fileOpenPresets.map(preset =>
        h('label', { key: preset.label, className: 'dwe-preference-preset' },
          h('input', { type: 'radio', name: presetGroup, checked: currentPreset === preset,
            onChange: () => preferences.update(preset.settings) }),
          h('span', null, h('strong', null, preset.label), h('small', null, preset.description),
            h('small', null, trExplorer('ui.bottomPreview') + bottomPreviewModes[preset.settings.bottomPreviewMode])))),
        h('div', { className: 'dwe-preference-motion' },
          h(PreferenceRow, {
            label: trExplorer('ui.reduceMotion'), description: trExplorer('ui.fadeTheSidebarAndDisableFly'), value: !motionEnabled,
            change: disabled => preferences.update({ motionEnabled: !disabled }),
          }))),
      h('section', { className: 'dwe-advanced' }, h('h3', null, trExplorer('ui.customActions')),
        h('div', { className: 'dwe-preference-rows' },
          h(PreferenceRow, {
            label: trExplorer('ui.togglePreviewOnFileClick'), value: bottomPreviewMode === 'click',
            description: trExplorer('ui.clickAFileToOpenThe'), change: enabled => preferences.update({ bottomPreviewMode: enabled ? 'click' : 'closed' }),
          }),
          setting('workspaceTabsAutoCollapse', trExplorer('ui.collapseInactiveWorkspaceTabs'), workspaceTabsAutoCollapse, undefined,
            { illustration: 'file-folder-workspace' }),
          setting('conversationFileView', trExplorer('ui.clickAFileInChat'), conversationFileView, conversationFileViews),
          setting('fileDoubleClick', trExplorer('ui.doubleClickAFileOrPress'), fileDoubleClick, fileDoubleClickActions)))),
    h('details', { className: 'dwe-advanced' },
      h('summary', null, trExplorer('ui.mouseGestures')),
      h('div', { className: 'dwe-preference-rows' },
        setting('gesturesEnabled', trExplorer('ui.enableRightButtonGestures'), gesturesEnabled),
        gesturesEnabled && h('div', { className: 'dwe-preference-subgroup' },
          gestureDirections.map(([direction, label]) => h(PreferenceRow, {
            key: direction, label: localText(label), value: gestures[direction], options: gestureActions,
            change: action => preferences.update({ gestures: { ...preferences.get().gestures, [direction]: action } }),
          }))))),
    h(RemoteAccessSetting),
    h('fieldset', null,
      h('legend', null, trExplorer('ui.layout')),
      h('div', { className: 'dwe-preference-rows' },
        widthSetting('sidebarWidthMode', trExplorer('ui.rightSidebarWidth'), { ratio: trExplorer('ui.proportional'), fixed: trExplorer('ui.fixedWidth') }),
        fixed ? widthSetting('initialSidebarPixels', trExplorer('ui.defaultWidth'), undefined, {
          range: { ...sidebarPixelRange, unit: ' px', major: 300 },
          description: trExplorer('ui.dshLimitsTheWidthToAvailable'),
        }) : widthSetting('initialSidebarPercent', trExplorer('ui.sidebarShareOfWindowWidth'), undefined,
          { range: { min: 15, max: 80 }, description: trExplorer('ui.theRatioIsRestoredAfterResizing') }),
        h('div', { className: 'dwe-apply-width' },
          h('button', { type: 'button', onClick: () => setWidthFeedback(preferences.applySidebarWidth?.()
            ? trExplorer('ui.applied') + widthValue : trExplorer('ui.openTheFileSidebarOutsideFull')) }, trExplorer('ui.applyToCurrentSidebar')),
          h('span', { role: 'status' }, widthFeedback)),
        setting('fileGutter', trExplorer('ui.fileBrowserMargins'), state.fileGutter, undefined,
          { range: { ...fileGutterRange, unit: ' px' },
            description: trExplorer('ui.adjustBothMarginsInListAnd') + fileGutterRange.defaultValue + ' px。' }),
        h('div', null,
          h('div', { id: toolbarHeading, className: 'dwe-preference-row' }, trExplorer('ui.addressBar')),
          h('div', { role: 'group', 'aria-labelledby': toolbarHeading, className: 'dwe-preference-subgroup' },
            setting('favoritesDisplay', trExplorer('ui.favoritesButton'), favoritesDisplay, buttonDisplays, { illustration: 'favorites' }),
            setting('workspaceButtonDisplay', trExplorer('ui.workspaceOnlyButton'), workspaceButtonDisplay, buttonDisplays, { illustration: 'workspace-scope' }))),
        h('div', null,
          h('div', { id: navigationHeading, className: 'dwe-preference-row' }, trExplorer('ui.toolbar')),
          h('div', { role: 'group', 'aria-labelledby': navigationHeading, className: 'dwe-preference-subgroup' },
            setting('showComputerButton', trExplorer('ui.showReturnTo') + localText(localHomeLabel) + trExplorer('ui.button'), state.showComputerButton, undefined,
              { illustration: 'home', description: trExplorer('ui.unavailableInWorkspaceOnlyMode') }),
            setting('showWorkspaceButton', trExplorer('ui.showBackToWorkspaceButton'), state.showWorkspaceButton, undefined,
              { illustration: 'workspace' }))))),
    h('fieldset', null,
      h('legend', null, trExplorer('ui.conversationsAndFloatingWindows')),
      h('div', { className: 'dwe-preference-rows' },
        setting('tabScope', trExplorer('ui.fileTabsAcrossConversations'), tabScope, tabScopes, { description: scopeDescriptions[tabScope] }),
        setting('quickFloatMinimize', trExplorer('ui.minimizeAllFloatingWindows'), state.quickFloatMinimize, quickFloatMinimizeActions),
        setting('previewFloatPercent', trExplorer('ui.initialWindowSize'), state.previewFloatPercent, undefined,
          { range: { min: 10, max: 100 },
            description: trExplorer('ui.dockedWindowsDoNotCountBackground') + previewFloatBlurPercent + trExplorer('ui.ofDSHItAlsoStartsWhen') }))),
    preferences.registry.features.length > 0 && h('fieldset', null,
      h('legend', null, trExplorer('ui.extensions')),
      h('div', { className: 'dwe-preference-rows' }, preferences.registry.features.map(({ id, setting }) => h(PreferenceRow, {
        key: id, label: setting.label, description: setting.description, options: setting.options,
        value: preferences.registry.read(id, state.extensions), change: next => preferences.setExtension(id, next),
      })))),
    h('style', null, preferencesCss));
}
