import { useCallback, useState } from 'react';
import { api, ApiError } from '../lib/api.js';

/**
 * Encapsulates every summaries API call behind create/list/getById/
 * toggleActionItem/remove, plus the loading/error state of whichever call
 * ran most recently. Components should never import lib/api.js directly.
 * @param {string|null} deviceId
 */
export function useSummaries(deviceId) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (fn) => {
    setLoading(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(
        err instanceof ApiError ? err : new ApiError('UNKNOWN_ERROR', err.message ?? 'Something went wrong.', 0),
      );
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const create = useCallback(
    (payload) => run(async () => (await api.post('/api/summaries', payload, deviceId)).data),
    [run, deviceId],
  );

  // Returns the full { data, pagination } envelope — the only one of these
  // callers that needs more than just the doc(s).
  const list = useCallback(
    (queryString = '') => run(() => api.get(`/api/summaries${queryString}`, deviceId)),
    [run, deviceId],
  );

  const getById = useCallback(
    (id) => run(async () => (await api.get(`/api/summaries/${id}`, deviceId)).data),
    [run, deviceId],
  );

  const toggleActionItem = useCallback(
    (id, index, done) =>
      run(async () => (await api.patch(`/api/summaries/${id}/action-items/${index}`, { done }, deviceId)).data),
    [run, deviceId],
  );

  const remove = useCallback(
    (id) => run(() => api.del(`/api/summaries/${id}`, deviceId)),
    [run, deviceId],
  );

  /** @returns {Promise<Blob>} */
  const exportPdf = useCallback(
    (id) => run(() => api.downloadBlob(`/api/summaries/${id}/export`, deviceId)),
    [run, deviceId],
  );

  return {
    create,
    list,
    getById,
    toggleActionItem,
    remove,
    exportPdf,
    loading,
    error,
    clearError: () => setError(null),
  };
}
