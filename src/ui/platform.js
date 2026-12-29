import { filePlatform } from '../desktop-capability.js';
const platform = globalThis.navigator?.platform ?? '';
export const isMac = platform.startsWith('Mac');
export const isLinux = platform.startsWith('Linux');
export const supportedPlatform = isMac || isLinux || platform.startsWith('Win');
const host = globalThis[filePlatform];
const hostMac = host ? host === 'darwin' : isMac;
const hostLinux = host ? host === 'linux' : isLinux;
export const localHomeLabel = hostMac ? 'Mac 上的位置' : hostLinux ? 'Linux 上的位置' : '此电脑';
export const fileManagerLabel = hostMac ? '访达' : hostLinux ? '文件管理器' : '资源管理器';
export const trashLabel = hostMac ? '废纸篓' : '回收站';
export const pathPlaceholder = hostMac ? '例如 /Users/你的用户名/项目'
  : hostLinux ? '例如 /home/你的用户名/项目' : '例如 D:\\资料';

export function selectionModifier(event) {
  return isMac ? event.metaKey : event.ctrlKey;
}
