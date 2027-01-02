import { disks } from './workspace.js';
import { t } from '../locales/index.js';
import { editorSelection, loadNativeText, saveNativeText, supportsTextEditing } from '../client/native-text.js';
import { usePreviewQuote } from './preview-quote.js';
import { hasUnifiedDiff } from './review-button.js';
import { TextFilePreview } from './text-preview.js';

const { createElement: h, useState, useEffect, useRef, useCallback } = react;

export function NativeTextPreview(props) {
  const { native, file, beforePresent, onReady, onQuote } = props;
  const { files, sessionId, drafts, renderFactorySlot } = native;
  const path = file.absolute;
  const root = useRef(props.root);
  root.current = props.root;
  const key = JSON.stringify([sessionId, path]);
  const surface = useRef(null);
  const editor = useRef(null);
  const [document, setDocument] = useState();
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState();
  const [failed, setFailed] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const fallback = h(TextFilePreview, props);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      await drafts.get(key)?.saving;
      if (signal.aborted) return;
      // The DSH gateway and Explorer's WebUI access switch are independent.
      const target = await disks.locate(path, signal, root.current);
      if (signal.aborted || target.type !== 'file') return setFailed(true);
      let disk;
      if (supportsTextEditing(files)) {
        disk = await loadNativeText(files, sessionId, path, signal).catch(() => undefined);
      }
      if (!disk && !signal.aborted) {
        // Older hosts provide the viewer independently of the write API.
        // Keep the paged reader for incomplete files and never edit a page.
        const page = await disks.readTextWindow(path, signal, root.current);
        if (page && !page.next && page.eof !== false) disk = { text: page.text };
      }
      if (signal.aborted) return;
      if (!disk || hasUnifiedDiff(disk.text)) return setFailed(true);
      await beforePresent?.();
      if (signal.aborted) return;
      // A preview can be discarded by the five-second cleanup or file switch.
      // Restore an orphaned draft only in its original session and path.
      const prior = drafts.get(key);
      if (disk.version && prior && !prior.owner && prior.draft != null) {
        setEditing(true);
        setDocument(prior);
      } else setDocument(disk);
    }
    load().catch(() => { if (!signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [files, sessionId, path, drafts, key, beforePresent]);

  const line = useRef(file.line);
  line.current = file.line;
  useEffect(() => {
    if (file.line > 0) editor.current?.revealLine?.(file.line);
  }, [file.line]);

  const scrollportRef = useCallback((node, handle) => {
    if (!node) {
      if (document?.owner === editor) {
        const doc = editor.current?.view?.state.doc;
        if (doc && document.dirty) document.draft = doc.toString();
        else if (!document.dirty) drafts.delete(key);
        document.owner = undefined;
      }
      editor.current = null;
      return;
    }
    // The DSH handle exposes CodeMirror's live view in 0.4.1. Without it
    // we cannot reliably quote virtualized text or preserve an edit.
    if (!handle?.view?.state?.doc || !handle.view.coordsAtPos || !handle.view.contentDOM) return setFailed(true);
    if (typeof handle.save !== 'function') setReadOnly(true);
    editor.current = handle;
    if (drafts.get(key) === document && document.draft != null && !document.owner) {
      const view = handle.view;
      document.owner = editor;
      const text = document.draft;
      document.draft = undefined;
      if (view.state.doc.toString() !== text) {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
      }
      document.dirty = text !== document.text;
      setDirty(document.dirty);
    }
    if (line.current > 0) handle.revealLine?.(line.current);
    onReady?.();
  }, [document, drafts, key, onReady]);

  const quote = usePreviewQuote(surface, !failed && onQuote, selection => {
    const view = editor.current?.view;
    if (!view || !view.contentDOM.contains(selection?.anchorNode)) return;
    const picked = editorSelection(view);
    if (!picked) return;
    const format = ([p0, p1]) => t('ui.lineColumn', { p0, p1 });
    const from = format(picked.start), to = format(picked.end);
    return { ...picked, location: from === to ? from : from + t('ui.to2') + to };
  }, undefined, document);

  if (failed) return fallback;
  if (!document) return h('p', { className: 'dwe-preview-hint', role: 'status' }, t('ui.readingText'));
  function onDirtyChange(value) {
    if (document.owner !== editor) return;
    document.dirty = value;
    setDirty(value);
    if (!value) setMessage(undefined);
  }
  const edit = readOnly || !document.version ? undefined : {
    editing, dirty, saving, loading: false, document,
    onEnterEdit() {
      if (drafts.has(key) && drafts.get(key) !== document) return setMessage('ui.editorBusy');
      document.owner = editor;
      drafts.set(key, document);
      setEditing(true);
      setMessage(undefined);
    },
    onDirtyChange,
    onExitEdit() {
      if (document.saving || (document.dirty && !window.confirm(t('ui.discardEdit')))) return;
      onDirtyChange(false);
      if (drafts.get(key) === document) drafts.delete(key);
      document.owner = undefined;
      setMessage(undefined);
      setEditing(false);
    },
    async onSave(text) {
      if (!editing || document.saving || document.owner !== editor) return false;
      setSaving(true);
      document.saving = disks.locate(path, undefined, root.current).then(target =>
        target.type === 'file' ? saveNativeText(files, sessionId, path, document, text) : 'ui.editFailed'
      ).catch(() => 'ui.editFailed');
      const error = await document.saving;
      document.saving = undefined;
      if (!error && !document.owner && document.draft === text && drafts.get(key) === document) drafts.delete(key);
      setSaving(false);
      setMessage(error);
      return !error;
    },
  };
  return h('div', { ref: surface, className: 'dwe-native-text', 'data-window-drag-exclude': '' },
    (message || dirty) && h('div', { className: 'dwe-editor-status', role: message ? 'alert' : 'status' },
      t(message || 'ui.unsavedEdit')),
    h('div', { className: 'dwe-native-editor' }, renderFactorySlot('code.viewer', {
      code: document.text, path, wrap: true, partial: false, edit, scrollportRef,
      onLoadFailure: () => setFailed(true),
    }, { fallback })),
    quote);
}
