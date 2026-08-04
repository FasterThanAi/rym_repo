import { useCallback, useEffect, useRef, useState } from 'react';
import { useSummaries } from './useSummaries.js';

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;
const UNDO_WINDOW_MS = 4000;

function insertAt(arr, index, value) {
  const copy = [...arr];
  copy.splice(Math.min(index, copy.length), 0, value);
  return copy;
}

/**
 * Owns every piece of state behind the History tab: paginated + searched
 * listing, load-more, and optimistic delete with a timed undo window.
 * Pulled out of HistoryView so that component only has to handle layout.
 * @param {string} deviceId
 */
export function useHistoryList(deviceId) {
  const { list, remove } = useSummaries(deviceId);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState(null);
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

  const loadMore = useCallback(async () => {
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
  }, [page, debouncedQuery, fetchPage]);

  const deleteItem = useCallback(
    (item, index) => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setPendingDelete({ item, index });
      undoTimerRef.current = setTimeout(() => {
        remove(item.id).catch(() => {
          setItems((prev) => insertAt(prev, index, item)); // put it back if the delete itself failed
        });
        setPendingDelete(null);
      }, UNDO_WINDOW_MS);
    },
    [remove],
  );

  const undoDelete = useCallback(() => {
    setPendingDelete((current) => {
      if (!current) return current;
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setItems((prev) => insertAt(prev, current.index, current.item));
      return null;
    });
  }, []);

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

  return {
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
  };
}
