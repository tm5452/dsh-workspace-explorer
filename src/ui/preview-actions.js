import { t as trExplorer } from '../locales/index.js';
// Preview toolbar and conversation menu share labels and artwork.
export const previewActions = {
  get float() { return [trExplorer('ui.openInFloatingWindow2'), 'preview-open-window']; },
  get fullscreen() { return [trExplorer('ui.maximizePreview'), 'float-maximize']; },
  get shortcut() { return [trExplorer('ui.pinToSidebar2'), 'preview-add-shortcut']; },
};
