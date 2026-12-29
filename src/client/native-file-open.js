import { t as trExplorer } from '../locales/index.js';
export function createNativeFileOpener(ctx) {
  const openers = new Map();

  function register(namespace, method) {
    ctx.inject(['remote', 'remote.' + namespace], scope => {
      const service = scope.remote[namespace];
      if (typeof service?.[method] !== 'function') return;
      const open = request => service[method](request);
      scope.effect(() => {
        openers.set(namespace, open);
        return () => {
          if (openers.get(namespace) === open) openers.delete(namespace);
        };
      });
    });
  }

  register('desktopFiles', 'open');
  register('session', 'openWorkspacePath');

  return async (path, action) => {
    const open = openers.get('desktopFiles') ?? openers.get('session');
    if (!open) throw new Error(trExplorer('ui.thisVersionOfDSHCannotOpen'));
    const result = await open({ path, action });
    if (!result.ok) throw result.error;
  };
}
