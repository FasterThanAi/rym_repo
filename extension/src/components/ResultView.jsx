import { useState } from 'react';
import { useSummaries } from '../hooks/useSummaries.js';
import ActionItem from './ActionItem.jsx';

function toMarkdown({ title, summary, keyDecisions, actionItems }) {
  const lines = [`# ${title || 'Meeting Summary'}`, '', '## Summary', summary, '', '## Key Decisions'];
  lines.push(...(keyDecisions?.length ? keyDecisions.map((d) => `- ${d}`) : ['_None recorded._']));
  lines.push('', '## Action Items');
  lines.push(
    ...(actionItems?.length
      ? actionItems.map(
          (it) => `- [${it.done ? 'x' : ' '}] ${it.task} (${it.owner}${it.dueDate ? `, ${it.dueDate}` : ''}, ${it.priority})`,
        )
      : ['_None recorded._']),
  );
  return lines.join('\n');
}

function slugify(title) {
  return (
    (title || 'meeting-summary')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'meeting-summary'
  );
}

/** Waits for a chrome.downloads item to finish, then revokes its object URL. */
function revokeAfterDownload(url, downloadId) {
  function onChanged(delta) {
    if (delta.id !== downloadId) return;
    if (delta.state?.current === 'complete' || delta.state?.current === 'interrupted') {
      URL.revokeObjectURL(url);
      chrome.downloads.onChanged.removeListener(onChanged);
    }
  }
  chrome.downloads.onChanged.addListener(onChanged);
}

/**
 * @param {{ summary: object, deviceId: string, onNewSummary?: () => void, readOnly?: boolean }} props
 */
export default function ResultView({ summary, deviceId, onNewSummary, readOnly = false }) {
  const { toggleActionItem, exportPdf } = useSummaries(deviceId);
  const [items, setItems] = useState(summary.actionItems ?? []);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  async function handleToggle(index) {
    const next = !items[index].done;
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, done: next } : it)));
    try {
      await toggleActionItem(summary.id, index, next);
    } catch {
      // revert the optimistic update on failure
      setItems((prev) => prev.map((it, i) => (i === index ? { ...it, done: !next } : it)));
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(toMarkdown({ ...summary, actionItems: items }));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleExportPdf() {
    setExportError(false);
    setExporting(true);
    try {
      const blob = await exportPdf(summary.id);
      const url = URL.createObjectURL(blob);
      chrome.downloads.download({ url, filename: `${slugify(summary.title)}.pdf` }, (downloadId) => {
        if (chrome.runtime.lastError || downloadId === undefined) {
          URL.revokeObjectURL(url);
          return;
        }
        revokeAfterDownload(url, downloadId);
      });
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Summary</h2>
        <p className="text-sm leading-relaxed">{summary.summary}</p>
      </section>

      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Key Decisions</h2>
        {summary.keyDecisions?.length ? (
          <ul className="space-y-1">
            {summary.keyDecisions.map((decision, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span aria-hidden="true" className="text-emerald-500">
                  ✓
                </span>
                <span>{decision}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">No decisions were recorded in these notes.</p>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Action Items</h2>
        {items.length ? (
          <ul className="space-y-2">
            {items.map((item, i) => (
              <ActionItem key={i} item={item} readOnly={readOnly} onToggle={() => handleToggle(i)} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">No action items were found in these notes.</p>
        )}
      </section>

      <div className="mt-auto flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        {exportError && <p className="text-xs text-red-500">Couldn&apos;t generate the PDF. Try again.</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {copied ? 'Copied!' : 'Copy as Markdown'}
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {exporting ? 'Exporting…' : 'Export PDF'}
          </button>
        </div>
        {!readOnly && onNewSummary && (
          <button
            type="button"
            onClick={onNewSummary}
            className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            New summary
          </button>
        )}
      </div>
    </div>
  );
}
