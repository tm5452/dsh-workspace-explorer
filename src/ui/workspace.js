import { t as trExplorer, localText } from '../locales/index.js';
const endpoint = '/api/dsh.workspaceExplorer';
const fileSelection = paths => paths.length === 1 ? paths[0] : paths;

async function request(operation, path, signal, workspace, fields) {
  const response = await fetch(endpoint, {
    method: 'POST', signal, cache: 'no-store',
    keepalive: operation === 'release-preview' || operation === 'release-search',
    headers: { 'content-type': 'application/json', 'x-dsh-workspace-explorer': '1' },
    body: JSON.stringify({ operation, path, workspace: workspace ?? undefined, ...fields }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = new Error(localText(body?.error) || trExplorer('ui.localFileServiceUnavailable') + response.status + '）');
    error.unsupported = /此格式没有可用|不支持此格式|不支持的格式/.test(body?.error ?? '');
    error.status = response.status;
    throw error;
  }
  return operation === 'bytes'
    ? new Uint8Array(await response.arrayBuffer()) : response.json();
}

export const disks = {
  accessSettings: (channel, enabled, signal) => request('access-settings', undefined, signal, undefined, { channel, enabled }),
  list: (path, signal, root, limit) => request('list', path, signal, root, { limit }),
  locate: (path, signal, root) => request('locate', path, signal, root),
  locateAttachment: (ref, signal) => request('locate-attachment', ref, signal),
  openBatch: (path, root) => request('open-batch', path, undefined, root),
  read: (path, signal, root) => request('text', path, signal, root),
  readTextWindow: (path, signal, root, cursor, line) => request('text-window', path, signal, root, { cursor, line }),
  readBytes: (path, signal, root) => request('bytes', path, signal, root),
  documentPreview: (path, signal, root) => request('document-preview', path, signal, root),
  officePreview: (path, signal, root) => request('office-preview', path, signal, root),
  imagePreview: (path, signal, root) => request('image-preview', path, signal, root),
  releasePreview: ticket => request('release-preview', ticket).catch(() => {}),
  thumbnail: (path, signal, root) => request('thumbnail', path, signal, root),
  playback: (path, signal, root) => request('playback', path, signal, root),
  stage: (paths, cut, root) => request(cut ? 'cut' : 'copy', fileSelection(paths), undefined, root),
  paste: (path, root, retry) => request('paste', path, undefined, root, { retry }),
  createFolder: (path, root, name) => request('create-folder', path, undefined, root, { name }),
  rename: (path, name, root) => request('rename', path, undefined, root, { name }),
  recycle: (paths, root) => request('recycle', fileSelection(paths), undefined, root),
  search: (path, query, signal, workspace, page) => request('search', path, signal, workspace, { query, ...page }),
  releaseSearch: cursor => request('release-search', undefined, undefined, undefined, { cursor }).catch(() => {}),
};
