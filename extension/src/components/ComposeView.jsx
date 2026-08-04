import { useCallback, useEffect, useRef, useState } from 'react';
import { captureFromPage } from '../lib/capture.js';
import { storageGet, storageSet } from '../lib/storage.js';
import { streamSummaryRequest } from '../lib/streamSummary.js';
import { useSummaries } from '../hooks/useSummaries.js';
import ResultView from './ResultView.jsx';
import Skeleton from './Skeleton.jsx';
import ErrorBanner from './ErrorBanner.jsx';

const MIN_LEN = 50;
const MAX_LEN = 20000;
const DRAFT_DEBOUNCE_MS = 400;
const MAX_FILE_BYTES = 1024 * 1024; // 1MB
const ALLOWED_EXTENSIONS = ['.txt', '.md'];

/**
 * Owns the whole "new summary" flow: capture/paste -> generate -> result.
 * Chrome popups close the instant the user clicks away, so every field is
 * persisted to chrome.storage.local as a debounced draft and restored on
 * mount — losing typed notes is the single worst UX failure this app could
 * have.
 * @param {{ deviceId: string }} props
 */
export default function ComposeView({ deviceId }) {
  const [notes, setNotes] = useState('');
  const [title, setTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceType, setSourceType] = useState('manual');
  const [capturedFromHost, setCapturedFromHost] = useState(null);
  const [captureNotice, setCaptureNotice] = useState(null);
  const [result, setResult] = useState(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [fileNotice, setFileNotice] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [streamingText, setStreamingText] = useState(null);
  const draftTimer = useRef(null);
  const fileInputRef = useRef(null);

  const { create, loading, error, clearError } = useSummaries(deviceId);

  const applyCapture = useCallback((captured) => {
    if (captured.text) {
      setNotes(captured.text);
      setSourceType('selection');
    }
    if (captured.title) setTitle(captured.title);
    if (captured.url) {
      setSourceUrl(captured.url);
      try {
        setCapturedFromHost(new URL(captured.url).hostname);
      } catch {
        // unparsable URL — just skip the "captured from" pill
      }
    }
  }, []);

  const runCapture = useCallback(
    async ({ silent }) => {
      try {
        const captured = await captureFromPage();
        applyCapture(captured);
        if (!silent && !captured.text) {
          setCaptureNotice('No text selected on this page.');
        } else {
          setCaptureNotice(null);
        }
      } catch (err) {
        if (!silent) setCaptureNotice(err.message);
      }
    },
    [applyCapture],
  );

  const handleFile = useCallback((file) => {
    if (!file) return;
    const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setFileNotice('Only .txt and .md files are supported.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileNotice('That file is too large — keep uploads under 1MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setNotes(String(reader.result ?? ''));
      setTitle(file.name.replace(/\.(txt|md)$/i, ''));
      setSourceType('file');
      setSourceUrl('');
      setCapturedFromHost(null);
      setFileNotice(null);
    };
    reader.onerror = () => setFileNotice('Could not read that file. Try again.');
    reader.readAsText(file);
  }, []);

  function handleFileInputChange(event) {
    handleFile(event.target.files?.[0]);
    event.target.value = ''; // allow re-selecting the same file later
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragActive(false);
    handleFile(event.dataTransfer.files?.[0]);
  }

  // Restore any draft first; only auto-capture from the page if there's
  // nothing to restore, so a page-selection capture never clobbers notes
  // the user already had in progress.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { draftNotes, draftTitle } = await storageGet(['draftNotes', 'draftTitle']);
      if (cancelled) return;
      if (draftNotes) setNotes(draftNotes);
      if (draftTitle) setTitle(draftTitle);
      setDraftLoaded(true);
      if (!draftNotes) await runCapture({ silent: true });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!draftLoaded) return undefined;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      storageSet({ draftNotes: notes, draftTitle: title });
    }, DRAFT_DEBOUNCE_MS);
    return () => clearTimeout(draftTimer.current);
  }, [notes, title, draftLoaded]);

  const handleClear = useCallback(() => {
    setNotes('');
    setTitle('');
    setSourceUrl('');
    setSourceType('manual');
    setCapturedFromHost(null);
    setCaptureNotice(null);
    setFileNotice(null);
    storageSet({ draftNotes: '', draftTitle: '' });
  }, []);

  // Streams a live prose preview while the model writes, then swaps to the
  // full structured ResultView once the server persists the real result.
  // If the stream itself errors (network hiccup, upstream failure before
  // any structured retry), falls back to the plain non-streaming endpoint
  // rather than surfacing a dead end.
  async function handleGenerate() {
    clearError();
    setStreamingText('');
    try {
      await streamSummaryRequest({
        payload: { rawNotes: notes, title, sourceUrl, sourceType },
        deviceId,
        onChunk: (text) => setStreamingText((prev) => (prev ?? '') + text),
        onDone: (doc) => {
          setStreamingText(null);
          setResult(doc);
          storageSet({ draftNotes: '', draftTitle: '' });
        },
        onError: async () => {
          setStreamingText(null);
          try {
            const doc = await create({ rawNotes: notes, title, sourceUrl, sourceType });
            setResult(doc);
            storageSet({ draftNotes: '', draftTitle: '' });
          } catch {
            // surfaced via the useSummaries hook's `error` state
          }
        },
      });
    } catch {
      setStreamingText(null);
    }
  }

  function handleNewSummary() {
    setResult(null);
    clearError();
    handleClear();
  }

  if (streamingText !== null) {
    return (
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Summary</h2>
        <p className="text-sm leading-relaxed">
          {streamingText}
          <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-accent align-middle" aria-hidden="true" />
        </p>
      </div>
    );
  }

  if (loading) return <Skeleton />;

  if (result) {
    return <ResultView summary={result} deviceId={deviceId} onNewSummary={handleNewSummary} />;
  }

  const len = notes.length;
  const tooShort = len > 0 && len < MIN_LEN;
  const tooLong = len > MAX_LEN;
  const canGenerate = len >= MIN_LEN && len <= MAX_LEN;

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
      {error && <ErrorBanner error={error} onRetry={handleGenerate} />}

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => runCapture({ silent: false })}
            className="rounded-lg border border-accent px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/5"
          >
            Capture from page
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Upload file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={handleFileInputChange}
            className="hidden"
          />
        </div>
        {capturedFromHost && (
          <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Captured from {capturedFromHost}
          </span>
        )}
      </div>
      {captureNotice && <p className="text-xs text-slate-400">{captureNotice}</p>}
      {fileNotice && <p className="text-xs text-amber-500">{fileNotice}</p>}

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Meeting title (optional)"
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900"
      />

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        autoFocus
        placeholder="Paste your meeting notes here, capture from the page, or drop a .txt/.md file..."
        className={`min-h-[220px] flex-1 resize-none rounded-lg border p-3 font-mono text-xs leading-relaxed outline-none focus:border-accent dark:bg-slate-900 ${
          dragActive
            ? 'border-accent bg-accent/5 border-dashed'
            : 'border-slate-300 dark:border-slate-700'
        }`}
      />

      <div className="flex items-center justify-between text-xs">
        <span className={tooLong ? 'text-red-500' : tooShort ? 'text-amber-500' : 'text-slate-400'}>
          {len} / {MAX_LEN}
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          Clear
        </button>
      </div>

      <button
        type="button"
        onClick={handleGenerate}
        disabled={!canGenerate}
        title={!canGenerate ? `Add at least ${MIN_LEN} characters to generate a summary` : undefined}
        aria-busy={loading}
        className="w-full rounded-lg bg-accent px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
      >
        Generate Summary
      </button>
    </div>
  );
}
