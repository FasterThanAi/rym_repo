import { useState } from 'react';
import { useSummaries } from '../hooks/useSummaries.js';
import { useHistoryList } from '../hooks/useHistoryList.js';
import ResultView from './ResultView.jsx';
import HistoryRow from './HistoryRow.jsx';

function SkeletonRow() {
  return (
    <div className="glass-card mx-2 mb-1.5 flex items-center gap-3 rounded-xl px-3 py-3" aria-hidden="true">
      <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-white/50 dark:bg-white/10" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/50 dark:bg-white/10" />
        <div className="h-2.5 w-1/3 animate-pulse rounded bg-white/50 dark:bg-white/10" />
      </div>
    </div>
  );
}

/** @param {{ deviceId: string }} props */
export default function HistoryView({ deviceId }) {
  const { getById } = useSummaries(deviceId);
  const {
    items,
    pagination,
    page,
    query,
    setQuery,
    debouncedQuery,
    initialLoading,
    loadingMore,
    listError,
    loadMore,
    pendingDelete,
    deleteItem,
    undoDelete,
  } = useHistoryList(deviceId);

  const [selectedSummary, setSelectedSummary] = useState(null);

  async function handleOpen(id) {
    try {
      setSelectedSummary(await getById(id));
    } catch {
      // a list-row click failing to open just no-ops rather than blowing up the list
    }
  }

  if (selectedSummary) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="border-b border-white/40 px-4 py-2 dark:border-white/10">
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
      <div className="border-b border-white/40 p-3 dark:border-white/10">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search summaries..."
          className="glass-input w-full rounded-xl px-3 py-1.5 text-sm"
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
        <div className="mx-2 mt-2 flex items-center justify-between rounded-xl border border-amber-200/60 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 backdrop-blur-md dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-200">
          <span>Summary deleted.</span>
          <button type="button" onClick={undoDelete} className="font-medium underline hover:no-underline">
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
        <ul className="pt-2">
          {items.map((item, index) => (
            <HistoryRow
              key={item.id}
              item={item}
              onOpen={() => handleOpen(item.id)}
              onDelete={() => deleteItem(item, index)}
            />
          ))}
        </ul>
      )}

      {!initialLoading && pagination && page < pagination.totalPages && (
        <div className="p-3">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="glass-btn w-full rounded-xl py-2 text-sm font-medium disabled:opacity-50"
          >
            {loadingMore ? 'Loading...' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}
