import { readFileSync, mkdirSync, renameSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

const loopback = /^(?:127\.0\.0\.1|localhost|\[::1\])$/i;

// DSH authenticates the owner and checks trusted authorities before dispatch.
// Its HTTP bridge uses dsh.internal as the URL base, preserving the real Host.
// Never promote a forwarded request to a local settings change.
export function fileRequestKind(request) {
  const headers = request.headers;
  const site = headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin' && site !== 'none') return;
  const origin = headers.get('origin');
  const forwarded = ['forwarded', 'x-forwarded-host', 'x-forwarded-for', 'x-real-ip'].some(k => headers.has(k));
  try {
    const url = new URL(request.url);
    const raw = headers.get('host') ?? url.host;
    if (!raw || /[\/\\?#@\s,]/.test(raw)) return;
    const app = origin === 'dsh-app://app' || origin === 'dsh-app://app/';
    const source = origin !== null && !app ? new URL(origin) : null;
    if (source && (!['http:', 'https:'].includes(source.protocol) || source.origin !== origin)) return;
    const target = new URL((source?.protocol ?? 'http:') + '//' + raw);
    if (source && source.host !== target.host) return;
    if (url.hostname !== 'dsh.internal' && ['http:', 'https:'].includes(url.protocol) &&
        headers.has('host') && new URL(url.protocol + '//' + raw).host !== url.host) return;
    if (!forwarded && (loopback.test(target.hostname) ||
        (url.protocol === 'dsh-app:' && raw === 'app' && !source))) return 'local';
    // Only the in-app forwarder can supply an internal URL without an HTTP Host.
    if (!forwarded && !headers.has('host') && raw === 'dsh.internal' && !source && !site) return 'local';
    if (app || (!source && request.method === 'POST')) return;
    return 'remote';
  } catch { return; }
}

// Separate atomic files preserve the legacy desktop grant and avoid cross-process
// read-modify-write races. Read on admission so revocation needs no restart.
export function createRemoteAccess(home = process.env.DSH_HOME, mode = 'desktop', boundHost) {
  const customHome = home && isAbsolute(home);
  const dir = join(customHome ? home : homedir(), '.dsh-workspace-explorer');
  function file(channel) {
    if (channel === 'desktop') return join(dir, 'remote-access.json');
    if (channel === 'web') return join(dir, 'web-access.json');
    throw new TypeError('Invalid access channel');
  }
  // Standalone servers may never run the desktop app. Leave an editable
  // default on the host, never replacing a grant or a malformed file.
  if (mode === 'web') {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      writeFileSync(file('web'), '{"enabled":false}\n', { flag: 'wx', mode: 0o600 });
    } catch { /* Existing or read-only configuration. Reads still fail closed. */ }
  }
  function read(channel) {
    try { return JSON.parse(readFileSync(file(channel), 'utf8').replace(/^\uFEFF/, '')).enabled === true; }
    catch { return false; }
  }
  function kind(request) {
    if (mode === 'web' && (request.url.startsWith('dsh-app:') ||
        request.headers.get('origin')?.startsWith('dsh-app:') ||
        (!request.headers.has('host') && new URL(request.url).hostname === 'dsh.internal'))) return;
    return fileRequestKind(request);
  }
  return {
    mode, kind,
    canEdit(request) {
      return kind(request) === 'local' && (mode === 'desktop' || loopback.test(boundHost) || boundHost === '::1');
    },
    status(request) {
      const status = { desktop: read('desktop'), web: read('web'), canEdit: this.canEdit(request) };
      if (mode === 'web' && !status.canEdit) {
        // Avoid exposing the account name or the absolute server path.
        status.webConfig = (customHome ? 'DSH_HOME' : '~') + '/.dsh-workspace-explorer/web-access.json';
      }
      return status;
    },
    get enabled() { return read(mode); },
    set(value, channel = mode) {
      if (typeof value !== 'boolean') throw new TypeError('Invalid remote access setting');
      const target = file(channel);
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmp = join(dir, randomUUID() + '.tmp');
      writeFileSync(tmp, JSON.stringify({ enabled: value }), { flag: 'wx', mode: 0o600 });
      try { renameSync(tmp, target); }
      catch (error) { unlinkSync(tmp); throw error; }
    },
    allows(request) {
      const source = kind(request);
      return !!source && ((mode === 'desktop' && source === 'local') || read(mode));
    },
  };
}
