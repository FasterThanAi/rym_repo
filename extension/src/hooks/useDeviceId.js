import { useEffect, useState } from 'react';
import { storageGet, storageSet } from '../lib/storage.js';

/**
 * Returns a stable per-install device id, generating and persisting one on
 * first use. This is what scopes a user's history server-side without
 * requiring real accounts.
 * @returns {{ deviceId: string|null, loading: boolean }}
 */
export function useDeviceId() {
  const [deviceId, setDeviceId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const { deviceId: existing } = await storageGet('deviceId');
        if (existing) {
          if (!cancelled) setDeviceId(existing);
          return;
        }
        const fresh = crypto.randomUUID();
        await storageSet({ deviceId: fresh });
        if (!cancelled) setDeviceId(fresh);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { deviceId, loading };
}
