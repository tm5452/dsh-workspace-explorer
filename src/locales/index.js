import { zh } from './zh.js';
import { en } from './en.js';
import { ru } from './ru.js';
import { ja } from './ja.js';
import { de } from './de.js';
import { fr } from './fr.js';
import { es } from './es.js';
import { pt } from './pt.js';

export const dictionaries = { zh, en, ru, ja, de, fr, es, pt };
const namespace = 'dshWorkspaceExplorer';
const listeners = new Set();
let active = 'zh';
let bound;
let revision = 0;
const snapshot = () => revision;
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useExplorerLocale() {
  react.useSyncExternalStore?.(subscribe, snapshot, snapshot);
  return active;
}

export function currentLanguage() { return active; }

function update(value, force = false) {
  const id = String(value || 'en').toLowerCase().split(/[-_]/)[0];
  const next = Object.hasOwn(dictionaries, id) ? id : 'en';
  if (!force && next === active) return;
  active = next;
  revision++;
  for (const notify of listeners) notify();
}

export function installLocale(ctx) {
  const html = globalThis.document?.documentElement;
  let service;
  const sync = (force = false) => {
    const state = service?.getSnapshot?.();
    update(state?.active
      ?? (html?.lang || globalThis.navigator?.language || 'en'), force);
  };
  ctx.effect(() => {
    sync();
    const observer = html && typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => sync()) : null;
    observer?.observe(html, { attributes: true, attributeFilter: ['lang'] });
    return () => observer?.disconnect();
  });
  ctx.inject(['locale'], scope => {
    scope.effect(() => {
      service = scope.locale;
      const remove = service.register(namespace, dictionaries);
      bound = service.bind(namespace);
      sync(true);
      const unsubscribe = service.subscribe?.(() => sync(true));
      return () => {
        unsubscribe?.();
        bound = service = undefined;
        remove?.();
        sync(true);
      };
    });
  });
}

export function t(key, params) {
  const value = bound?.(key, params);
  if (typeof value === 'string' && value !== key && value !== namespace + '.' + key) return value;
  const text = dictionaries[active][key] ?? en[key] ?? key;
  return params ? text.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : token) : text;
}

// Translate only known host messages and static platform labels. Never scan file contents.
const known = new Map(Object.entries(zh).map(([key, value]) => [value, key]));
export function localText(message) {
  const key = known.get(message);
  if (key) return t(key);
  return message;
}

export function previewText(key, params) {
  return t('preview.' + key, params);
}
