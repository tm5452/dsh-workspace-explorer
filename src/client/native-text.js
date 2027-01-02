// Older DSH builds already have code.viewer but no versioned write RPC.
export function supportsTextEditing(files) {
  try {
    return typeof files?.readBytes === 'function' && typeof files.writeBytes === 'function';
  } catch {
    return false;
  }
}

// Use the same versioned replace operation as DSH's document preview.
// No direct filesystem write, create or force-save fallback.
export async function loadNativeText(files, sessionId, path, signal) {
  const result = await files.readBytes(sessionId, { path }, {}, signal);
  if (!result?.ok || signal.aborted) return;
  const { data, offset, eof, bytes, version } = result.value;
  if (offset !== 0 || !eof || !version || data?.size !== bytes) return;
  const raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await data.arrayBuffer());
  if (signal.aborted || raw.includes('\0')) return;
  const bom = raw.startsWith('\uFEFF') ? '\uFEFF' : '';
  const crlf = raw.includes('\r\n') && !/(^|[^\r])\n/.test(raw);
  const text = raw.slice(bom.length);
  return { text: crlf ? text.replaceAll('\r\n', '\n') : text, bom, crlf, version };
}

function encode(text, document) {
  const bytes = new TextEncoder().encode(document.bom + (document.crlf ? text.replaceAll('\n', '\r\n') : text));
  if (bytes.toBase64) return bytes.toBase64();
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary);
}

export async function saveNativeText(files, sessionId, path, document, text) {
  const result = await files.writeBytes(sessionId, { path }, encode(text, document),
    { kind: 'replace', baseVersion: document.version }, new AbortController().signal);
  if (!result?.ok || !result.value?.version) {
    return result?.error?.code === 'workspace-file/conflict' ? 'ui.editConflict' : 'ui.editFailed';
  }
  document.version = result.value.version;
  document.text = text;
}

// CodeMirror virtualizes the DOM. Its document offsets also cover selections
// crossing lines that are currently outside the rendered viewport.
export function editorSelection(view) {
  const state = view?.state;
  const range = state?.selection?.main;
  if (!range || range.from === range.to) return;
  const { from, to, head } = range;
  const rect = view.coordsAtPos(head, head === to ? -1 : 1);
  if (!rect) return;
  const point = pos => {
    const line = state.doc.lineAt(pos);
    return [line.number, pos - line.from + 1];
  };
  return { text: state.sliceDoc(from, to), start: point(from), end: point(to - 1),
    rect: { left: rect.left, top: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top } };
}
