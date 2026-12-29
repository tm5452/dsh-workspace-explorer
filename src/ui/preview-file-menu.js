import { copyPathText } from '../browser-tools.js';
import { t as trExplorer, localText } from '../locales/index.js';
import { openSystemFile } from './file-commands.js';
import { FileMenu, RenameDialog } from './file-menu.js';
import { icon } from './interface-icon.js';
import { disks } from './workspace.js';
import { fileManagerLabel } from './platform.js';

const h = react.createElement;

export function usePreviewFileMenu(sessionId, { openNative, openLocal, send, renamed }) {
  const [menu, setMenu] = react.useState();
  const [renaming, setRenaming] = react.useState();
  const [error, setError] = react.useState('');
  const close = react.useCallback(() => setMenu(undefined), []);
  react.useEffect(() => {
    close();
    setRenaming(undefined);
    setError('');
  }, [sessionId, close]);

  async function reveal({ file, root }) {
    setError('');
    try {
      const target = await disks.locate(file.absolute, undefined, root);
      await openLocal(target.path, 'reveal');
    } catch (error) { setError(error?.message || String(error)); }
  }

  function show(event, item) {
    if (!sessionId) return;
    event.preventDefault();
    event.stopPropagation();
    setMenu({ item, origin: event.currentTarget, x: event.clientX, y: event.clientY });
  }

  async function invoke(id, item = menu.item) {
    const { file, root } = item;
    setError('');
    close();
    try {
      if (id === 'reveal') await reveal(item);
      else if (id === 'system') await openSystemFile(file.absolute, root, openLocal);
      else if (id === 'native') await openNative(file, root);
      else if (id === 'path') {
        await copyPathText(file.absolute);
        window.dispatchEvent(new Event('dwe-clipboard-change'));
      }
      else if (id === 'rename') setRenaming(item);
      else await send([{ path: file.absolute, name: file.name, size: file.size }], id === 'composer-path' ? 'reference' : 'attachment', root);
    } catch (error) { setError(error?.message || String(error)); }
  }

  function actions(item) {
    return { invoke: id => invoke(id, item), groups: [
      { label: trExplorer('ui.chatActions'), items: [
        { id: 'composer-path', label: trExplorer('ui.referenceInChat'), icon: icon('path') },
        { id: 'composer-attach', label: trExplorer('ui.attachFile'), icon: icon('copy') },
      ] },
      { label: trExplorer('ui.manageFiles'), items: [
        { id: 'system', label: trExplorer('ui.openWithDefaultApp'), icon: icon('external') },
        { id: 'native', label: trExplorer('ui.openInDSHDocumentViewer'), icon: icon('preview-native') },
        { id: 'reveal', label: trExplorer('ui.showIn', { app: localText(fileManagerLabel) }), icon: icon('reveal') },
        { id: 'path', label: trExplorer('ui.copyPath'), icon: icon('path') },
        { id: 'rename', label: trExplorer('ui.rename'), icon: icon('edit') },
      ] },
    ] };
  }

  return { show, actions, openSystem: item => invoke('system', item), reveal, render: h(react.Fragment, null,
    menu && h(FileMenu, { menu, close, ...actions(menu.item) }),
    renaming && h(RenameDialog, {
      entry: { ...renaming.file, type: 'file' }, close: () => setRenaming(undefined),
      async rename(name) {
        const { file, root } = renaming;
        const result = await disks.rename(file.absolute, name, root);
        renamed(file.absolute, result.path);
        setRenaming(undefined);
      },
    }),
    error && h('p', { className: 'dwe-preview-action-error dwe-error', role: 'alert' }, error)),
  };
}
