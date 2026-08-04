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
    (payload) => run(() => api.post('/api/summaries', payload, deviceId)),
    [run, deviceId],
  );

  const list = useCallback(
    (queryString = '') => run(() => api.get(`/api/summaries${queryString}`, deviceId)),
    [run, deviceId],
  );

  const getById = useCallback(
    (id) => run(() => api.get(`/api/summaries/${id}`, deviceId)),
    [run, deviceId],
  );

  const toggleActionItem = useCallback(
    (id, index, done) => run(() => api.patch(`/api/summaries/${id}/action-items/${index}`, { done }, deviceId)),
    [run, deviceId],
  );

  const remove = useCallback(
    (id) => run(() => api.del(`/api/summaries/${id}`, deviceId)),
    [run, deviceId],
  );

  return {
    create,
    list,
    getById,
    toggleActionItem,
    remove,
    loading,
    error,
    clearError: () => setError(null),
  };
}
