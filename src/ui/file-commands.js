import { t as trExplorer } from '../locales/index.js';
import { pathKey, pathName, parentOf, samePath, underPath, isWindowsBatch } from './navigation.js';
import { disks } from './workspace.js';

export const emptySelection = { keys: new Set(), anchor: null };
export function selectOne(path) {
  const key = pathKey(path);
  return { keys: new Set([key]), anchor: key };
}

export function selectEntries(current, entry, entries, range, additive) {
  const key = pathKey(entry.path);
  if (range) {
    const start = entries.findIndex(row => pathKey(row.path) === current.anchor);
    const end = entries.findIndex(row => pathKey(row.path) === key);
    if (start < 0 || end < 0) return selectOne(entry.path);
    const keys = new Set(additive ? current.keys : []);
    for (const row of entries.slice(Math.min(start, end), Math.max(start, end) + 1)) {
      if (row.type !== 'other') keys.add(pathKey(row.path));
    }
    return { keys, anchor: current.anchor, focus: key };
  }
  if (!additive) return selectOne(entry.path);
  const keys = new Set(current.keys);
  if (!keys.delete(key)) keys.add(key);
  return { keys, anchor: key };
}

export function pruneSelection(current, entries) {
  if (!current.keys.size && !current.anchor) return current;
  const available = new Set(entries.filter(row => row.type !== 'other').map(row => pathKey(row.path)));
  const keys = new Set([...current.keys].filter(key => available.has(key)));
  const anchor = available.has(current.anchor) ? current.anchor : null;
  return keys.size === current.keys.size && anchor === current.anchor ? current : { keys, anchor };
}

export function pasteDestination(path, target, searching) {
  if (searching) return null;
  return target?.type === 'directory' || target?.type === 'drive' ? target.path : path;
}

export function affectedSearch(root, changed, moved) {
  return Boolean(root && (changed.some(path => underPath(path, root)) || moved.some(path => underPath(root, path))));
}

// Most folders and shortcuts have unique names. Only compare parent
// paths within the small groups that actually share a basename.
export function distinctNames(paths) {
  const groups = new Map();
  const labels = paths.map((path, index) => {
    const name = pathName(path);
    if (!name) return '';
    const key = pathKey(name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(index);
    return name;
  });
  for (const indices of groups.values()) {
    if (indices.length === 1) continue;
    const peers = indices.map(index => paths[index]);
    indices.forEach((index, i) => { labels[index] = distinctName(paths[index], peers, i); });
  }
  return labels;
}

export function distinctName(path, paths, index) {
  const name = pathName(path);
  if (!name) return '';
  const peers = paths.filter(other => other && pathKey(pathName(other)) === pathKey(name));
  if (peers.length < 2) return name;
  const exact = peers.filter(other => samePath(other, path));
  const suffix = exact.length > 1 ? ' (' + paths.slice(0, index + 1).filter(other => samePath(other, path)).length + ')' : '';
  const others = peers.filter(other => !samePath(other, path));
  const parts = value => (parentOf(value) ?? '').split(/[\\/]/).filter(Boolean);
  const own = parts(path);
  if (!others.length) return name + suffix;
  for (let count = 1; count <= own.length; count++) {
    const tail = own.slice(-count).join('/');
    if (others.every(other => parts(other).slice(-count).join('/') !== tail)) return name + ' · ' + tail + suffix;
  }
  return name + ' · ' + (parentOf(path) ?? path) + suffix;
}

export function executablePath(path) {
  return /\.(?:exe|com|msi|bat|cmd|ps1|vbs|vbe|js|jse|wsf|wsh|scr|lnk|sh|command|desktop|appimage)$/i.test(path);
}

export async function openSystemFile(path, root, openLocal) {
  const file = await disks.locate(path, undefined, root);
  if (file.type !== 'file') throw new Error(trExplorer('ui.selectARegularFile'));
  if (executablePath(path) || executablePath(file.nativePath)) {
    if (!window.confirm(trExplorer('ui.thisFileMayRunAProgram') + path)) return;
  }
  if (isWindowsBatch(file.nativePath)) await disks.openBatch(path, root);
  else await openLocal(file.nativePath);
}
