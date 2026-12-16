import { officeAssetsPath } from '../document-types.js';

async function resource(url, label, signal) {
  const response = await fetch(url, { signal, credentials: 'same-origin' });
  signal.throwIfAborted();
  if (!response.ok) {
    const error = new Error(label + '读取失败（' + response.status + '）');
    if (label === 'Office 文档') error.status = response.status;
    throw error;
  }
  return response;
}

// No paths, names or document bytes enter the HTML. Pass the Blob to the
// same-origin frame by structured clone only after its listener is installed.
export async function prepareOfficeFrame(source, signal) {
  signal.throwIfAborted();
  const asset = file => resource(officeAssetsPath + '?file=' + file, 'Office 阅读器', signal);
  const [template, engine, client, file] = await Promise.all([
    asset('viewer').then(r => r.text()), asset('engine').then(r => r.blob()),
    asset('client').then(r => r.blob()), resource(source.url, 'Office 文档', signal).then(r => r.blob()),
  ]);
  signal.throwIfAborted();
  if (!file.size || file.size !== source.size) throw new Error('Office 文件为空或读取不完整，请重试');
  if (!template.includes('id="office-view"') || !engine.size || !client.size)
    throw new Error('Office 阅读器资源不完整，请重新加载插件');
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
