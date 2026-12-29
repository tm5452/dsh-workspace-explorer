export const desktopFilesCapability = '__DSH_WORKSPACE_EXPLORER_LOCAL_FILES__';

const loopbackHosts = /^(?:127\.0\.0\.1|localhost|\[::1\]|::1)$/iu;

export function isDesktopFilesPage({ protocol, hostname }) {
  // Older official shells can forward the directory API without carrying index injections.
  if (protocol === 'dsh-app:' && hostname === 'app') return true;
  return (protocol === 'http:' || protocol === 'https:') && loopbackHosts.test(hostname)
    && globalThis[desktopFilesCapability] === true;
}

export const remoteFilesCapability = '__DSH_WORKSPACE_EXPLORER_REMOTE_FILES__';

export function isRemoteWebUI(page) {
  return (page.protocol === 'http:' || page.protocol === 'https:') && !loopbackHosts.test(page.hostname)
    && globalThis[desktopFilesCapability] === true;
}

export function isRemoteFilesPage(page) {
  return isRemoteWebUI(page) && globalThis[remoteFilesCapability] === true;
}

export const webFilesCapability = '__DSH_WORKSPACE_EXPLORER_WEB_FILES__';
export const filePlatform = '__DSH_WORKSPACE_EXPLORER_FILE_PLATFORM__';

export function isStandaloneFilesPage(page) {
  return (page.protocol === 'http:' || page.protocol === 'https:') && globalThis[webFilesCapability] === true;
}
