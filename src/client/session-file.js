import { localPath, pathName } from '../ui/navigation.js';

// Cordis rejects even optional get() calls on an undeclared service. Keep
// this dependency off the shell overlay so older hosts still mount Explorer.
export function bindWorkspaceFiles(scope, change) {
  scope.inject(['remote:workspaceFiles'], child => {
    child.effect(() => {
      change(child.remote.workspaceFiles);
      return () => change(undefined);
    });
  });
}

// 0.4 uses a WorkspaceLocation. Older gateways accept the path directly.
// Respect a failed authorization or missing file instead of probing the disk.
export async function statSessionFile(scope, sessionId, path, signal, modern) {
  if (!sessionId || !path || signal?.aborted) return;
  try {
    const files = modern ?? scope.remote.workspaceFiles;
    const result = await files.stat(sessionId, modern ? { path } : path, signal);
    if (!result?.ok || signal?.aborted) return;
    const absolute = localPath(result.value.absolutePath);
    if (absolute) return { absolute, name: pathName(absolute), size: result.value.bytes };
  } catch {
    // DSH's original opener handles inaccessible files and unsupported hosts.
  }
}

// A desktop chat click has the same Explorer access as the context menu.
// Use only DSH's resolved session address, never a title or visible link text.
export async function resolveChatClick(request, signal, statFile, locate) {
  const { sessionId, file } = request;
  if (signal.aborted) return;
  const absolute = localPath(file);
  if (!locate || !absolute || !sessionId || !request.desktopClick) {
    return statFile(sessionId, file, signal);
  }
  try {
    const found = await locate(absolute, signal);
    if (!signal.aborted && found.type === 'file' && localPath(found.path)) {
      return { absolute: found.path, name: found.name, size: found.size };
    }
  } catch {
    // Missing, denied and unavailable files stay with the native opener.
  }
}
