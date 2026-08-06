import { formatRelativeTime } from '../lib/formatRelativeTime.js';

const SOURCE_LABEL = { selection: 'Page selection', manual: 'Manual', file: 'File upload' };

function SourceTypeIcon({ type }) {
  if (type === 'file') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
    );
  }
  if (type === 'selection') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51z" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  );
}

/**
 * One row in the history list: source-type icon, title, relative time,
 * action-item count badge, and a delete button revealed on hover.
 * @param {{ item: object, onOpen: () => void, onDelete: () => void }} props
 */
export default function HistoryRow({ item, onOpen, onDelete }) {
  return (
    <li className="group flex items-center gap-3 border-b border-slate-100 px-4 py-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900">
      <button type="button" onClick={onOpen} className="flex flex-1 items-center gap-3 text-left">
        <span
          title={SOURCE_LABEL[item.sourceType] ?? 'Manual'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        >
          <SourceTypeIcon type={item.sourceType} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item.title || 'Untitled meeting'}</span>
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            {formatRelativeTime(item.createdAt)}
            {item.actionItemCount > 0 && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
                {item.actionItemCount} action{item.actionItemCount === 1 ? '' : 's'}
              </span>
            )}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete "${item.title || 'Untitled meeting'}"`}
        className="shrink-0 rounded p-1 text-slate-300 opacity-0 hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 dark:hover:bg-red-950"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      </button>
    </li>
  );
}
