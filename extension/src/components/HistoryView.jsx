import { useCallback, useEffect, useRef, useState } from 'react';
import { useSummaries } from '../hooks/useSummaries.js';
import ResultView from './ResultView.jsx';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const UNDO_WINDOW_MS = 4000;

const SOURCE_LABEL = { selection: 'Page selection', manual: 'Manual', file: 'File upload' };

/** No date library — a dozen lines covers every case this UI needs. */
function formatRelativeTime(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60000);
  const diffHour = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHour / 24);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  if (diffHour < 24) return `${diffHour} hour${diffHour === 1 ? '' : 's'} ago`;
  if (diffDay < 7) return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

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

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800" aria-hidden="true">
      <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-2.5 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

/** @param {{ deviceId: string }} props */
export default function HistoryView({ deviceId }) {
  const { list, remove, getById } = useSummaries(deviceId);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState(null);
  const [selectedSummary, setSelectedSummary] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const searchDebounceRef = useRef(null);
  const undoTimerRef = useRef(null);

  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(searchDebounceRef.current);
  }, [query]);

  const fetchPage = useCallback(
    async (pageNum, q) => {
      const qs = new URLSearchParams({ page: String(pageNum), limit: String(PAGE_SIZE) });
      if (q) qs.set('q', q);
      return list(`?${qs.toString()}`);
    },
    [list],
  );

  // (Re)load from page 1 whenever the debounced search term changes.
  useEffect(() => {
    let cancelled = false;
    setInitialLoading(true);
    setListError(null);
    (async () => {
      try {
        const res = await fetchPage(1, debouncedQuery);
        if (cancelled) return;
        setItems(res.data);
        setPagination(res.pagination);
        setPage(1);
      } catch (err) {
        if (!cancelled) setListError(err);
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, fetchPage]);

  async function handleLoadMore() {
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await fetchPage(nextPage, debouncedQuery);
      setItems((prev) => [...prev, ...res.data]);
      setPagination(res.pagination);
      setPage(nextPage);
    } catch (err) {
      setListError(err);
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleOpen(id) {
    try {
      const doc = await getById(id);
      setSelectedSummary(doc);
    } catch {
      // getById already surfaces via useSummaries' own error state if needed;
      // for a list-row click we just no-op rather than blowing up the list.
    }
  }

  function handleDeleteClick(item, index) {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    setPendingDelete({ item, index });
    undoTimerRef.current = setTimeout(() => {
      remove(item.id).catch(() => {
        // if the delete itself fails, put the row back so nothing silently vanishes
        setItems((prev) => insertAt(prev, index, item));
      });
      setPendingDelete(null);
    }, UNDO_WINDOW_MS);
  }

  function handleUndo() {
    if (!pendingDelete) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setItems((prev) => insertAt(prev, pendingDelete.index, pendingDelete.item));
    setPendingDelete(null);
  }

  // If the user navigates away from History entirely, commit any pending
  // delete immediately rather than leaving it in limbo.
  useEffect(
    () => () => {
      if (pendingDelete && undoTimerRef.current) {
        clearTimeout(undoTimerRef.current);
        remove(pendingDelete.item.id).catch(() => {});
      }
    },
    [pendingDelete, remove],
  );

  if (selectedSummary) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="border-b border-slate-200 px-4 py-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSelectedSummary(null)}
            className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            ← Back to history
          </button>
        </div>
        <ResultView summary={selectedSummary} deviceId={deviceId} readOnly />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="border-b border-slate-200 p-3 dark:border-slate-800">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search summaries..."
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-accent dark:border-slate-700 dark:bg-slate-900"
        />
        {debouncedQuery && !initialLoading && (
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>
              {pagination?.total ?? 0} result{pagination?.total === 1 ? '' : 's'} for &ldquo;{debouncedQuery}&rdquo;
            </span>
            <button type="button" onClick={() => setQuery('')} className="underline hover:no-underline">
              Clear search
            </button>
          </div>
        )}
      </div>

      {pendingDelete && (
        <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <span>Summary deleted.</span>
          <button type="button" onClick={handleUndo} className="font-medium underline hover:no-underline">
            Undo
          </button>
        </div>
      )}

      {initialLoading ? (
        <div>
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      ) : listError ? (
        <div className="p-4 text-sm text-red-600 dark:text-red-400">Couldn&apos;t load history. Pull down to retry.</div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 p-6 text-center text-slate-500 dark:text-slate-400">
          {debouncedQuery ? (
            <>
              <p className="text-sm font-medium">No results found</p>
              <p className="text-xs">Try a different search term.</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium">No summaries yet</p>
              <p className="text-xs">Capture some notes to get started.</p>
            </>
          )}
        </div>
      ) : (
        <ul>
          {items.map((item, index) => (
            <li
              key={item.id}
              className="group flex items-center gap-3 border-b border-slate-100 px-4 py-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => handleOpen(item.id)}
                className="flex flex-1 items-center gap-3 text-left"
              >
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
                onClick={() => handleDeleteClick(item, index)}
                aria-label={`Delete "${item.title || 'Untitled meeting'}"`}
                className="shrink-0 rounded p-1 text-slate-300 opacity-0 hover:bg-red-50 hover:text-red-500 group-hover:opacity-100 dark:hover:bg-red-950"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!initialLoading && pagination && page < pagination.totalPages && (
        <div className="p-3">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="w-full rounded-lg border border-slate-300 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {loadingMore ? 'Loading...' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}

function insertAt(arr, index, value) {
  const copy = [...arr];
  copy.splice(Math.min(index, copy.length), 0, value);
  return copy;
}
