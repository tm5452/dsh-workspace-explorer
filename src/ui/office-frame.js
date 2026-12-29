import { t as trExplorer } from '../locales/index.js';
import { officeAssetsPath } from '../document-types.js';

async function resource(url, label, signal, documentFile = false) {
  const response = await fetch(url, { signal, credentials: 'same-origin' });
  signal.throwIfAborted();
  if (!response.ok) {
    const error = new Error(label + trExplorer('ui.readFailed') + response.status + '）');
    if (documentFile) error.status = response.status;
    throw error;
  }
  return response;
}

// No paths, names or document bytes enter the HTML. Pass the Blob to the
// same-origin frame by structured clone only after its listener is installed.
export async function prepareOfficeFrame(source, signal) {
  signal.throwIfAborted();
  const asset = file => resource(officeAssetsPath + '?file=' + file, trExplorer('ui.officeReader'), signal);
  const [template, engine, client, file] = await Promise.all([
    asset('viewer').then(r => r.text()), asset('engine').then(r => r.blob()),
    asset('client').then(r => r.blob()), resource(source.url, trExplorer('ui.officeDocument'), signal, true).then(r => r.blob()),
  ]);
  signal.throwIfAborted();
  if (!file.size || file.size !== source.size) throw new Error(trExplorer('ui.emptyOrIncompleteOfficeFileTry'));
  if (!template.includes('id="office-view"') || !engine.size || !client.size)
    throw new Error(trExplorer('ui.officeReaderIncompleteReloadThePlugin'));
  const urls = [];
  const dispose = () => { for (const url of urls.splice(0)) URL.revokeObjectURL(url); };
  try {
    for (const script of [engine, client]) {
      urls.push(URL.createObjectURL(script.slice(0, script.size, 'text/javascript')));
    }
    const policy = "default-src 'none'; script-src blob:; worker-src blob:; style-src 'unsafe-inline'; " +
      "img-src data: blob:; media-src blob:; font-src data: blob:; connect-src blob:; base-uri 'none'; form-action 'none'";
    const document = template.replace('<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
      .replace(/src="\?file=engine[^"]*"/, 'src="' + urls[0] + '"')
      .replace('src="?file=client"', 'src="' + urls[1] + '"');
    return { document, file, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

// Pointer events do not bubble across the preview frame boundary.
export function installOutlineDismissal(doc, host) {
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const close = () => doc.querySelector('.de-outline .de-outline-head button')?.click();
  doc.addEventListener('pointerdown', event => {
    if (!event.target.closest?.('.de-outline, .de-outline-toggle')) close();
  }, options);
  host.addEventListener('pointerdown', close, options);
  doc.defaultView.addEventListener('blur', close, { signal: controller.signal });
  return () => controller.abort();
}
