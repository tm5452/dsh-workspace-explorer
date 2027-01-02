import { t as trExplorer, localText, useExplorerLocale } from '../locales/index.js';
import { fileManagerLabel } from './platform.js';

const h = react.createElement;
export const RecoveryContext = react.createContext(null);

export function PreviewUnavailable({ error } = {}) {
    useExplorerLocale();
  const actions = react.useContext(RecoveryContext);
  const [feedback, setFeedback] = react.useState('');
  const unavailable = error?.status === 404;
  const denied = error?.status === 403;
  const oversized = error?.status === 413;
  const unsupported = error?.unsupported || /此格式没有可用|不支持此格式|不支持的格式/.test(error?.message ?? '');
  const reason = unavailable ? trExplorer('ui.fileMovedOrMissing') : denied ? trExplorer('ui.accessDeniedOrOutsideWorkspace')
    : unsupported ? trExplorer('ui.unsupportedPreviewFormat')
    : oversized ? error.message || trExplorer('ui.fileTooLargeToPreview')
    : error?.message || trExplorer('ui.cannotReadFileOrUnsupportedFormat');
  const button = (label, action) => action && h('button', { type: 'button', onClick: async () => {
    setFeedback('');
    try { await action(); } catch (e) { setFeedback(e.message || trExplorer('ui.operationIncomplete')); }
  } }, label);
  return h('div', { className: 'dwe-preview-hint dwe-preview-unavailable', role: 'status' },
    h('span', null, reason),
    actions && h('div', { className: 'dwe-recovery' },
      !oversized && !unsupported && !denied && button(trExplorer('ui.retry'), actions.retry),
      !denied && button(trExplorer('ui.showIn', { app: localText(fileManagerLabel) }), actions.locate),
      !denied && !unavailable && button(trExplorer('ui.openWithDefaultApp'), actions.open)),
    feedback && h('span', { role: 'alert', className: 'dwe-error' }, feedback));
}
