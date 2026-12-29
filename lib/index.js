import { createRemoteAccess } from '../src/host/remote-access.js';
import { desktopFilesCapability, remoteFilesCapability, webFilesCapability, filePlatform } from '../src/desktop-capability.js';
import { isDesktopHost, registerDesktopFiles } from '../src/host/files.js';

export function apply(ctx) {
  if (!['win32', 'linux', 'darwin'].includes(process.platform)) return;
  const desktop = isDesktopHost() && ctx.get?.('profileContext')?.name !== 'web';
  // Wait for the official Web app. A connection alone can also belong to a CLI.
  ctx.inject(desktop ? ['connection'] : ['connection', 'webApp'], (scope) => {
    const access = createRemoteAccess(process.env.DSH_HOME, desktop ? 'desktop' : 'web',
      desktop ? undefined : scope.get?.('webServer')?.host);
    registerDesktopFiles(scope, access);
    scope.effect(() => scope.on('webserver/index-inject', (table) => {
      const expose = (name, value = true) => table.push({ kind: 'global', name, value });
      if (desktop) expose(desktopFilesCapability);
      const enabled = access.enabled;
      if (enabled) expose(desktop ? remoteFilesCapability : webFilesCapability);
      if (desktop || enabled) expose(filePlatform, process.platform);
    }));
  });
}
