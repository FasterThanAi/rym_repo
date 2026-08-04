export const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const TIMEOUT_MS = 60_000;

/** Typed error thrown by every api.* helper on a non-2xx response or network failure. */
export class ApiError extends Error {
  /** @param {string} code @param {string} message @param {number} status */
  constructor(code, message, status) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/**
 * @param {string} path
 * @param {{ method?: string, deviceId?: string, body?: unknown }} [opts]
 */
async function request(path, opts = {}) {
  const { method = 'GET', deviceId, body } = opts;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(deviceId ? { 'x-device-id': deviceId } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'The request took too long. Try again.', 0);
    }
    throw new ApiError('NETWORK_ERROR', "Can't reach the server. Is the backend running?", 0);
  }
  clearTimeout(timeout);

  if (res.status === 204) return null;

  let json;
  try {
    json = await res.json();
  } catch {
    throw new ApiError('BAD_RESPONSE', 'The server returned an unexpected response.', res.status);
  }

  if (!res.ok || json.success === false) {
    const err = json?.error ?? {};
    throw new ApiError(err.code ?? 'UNKNOWN_ERROR', err.message ?? 'Something went wrong.', res.status);
  }

  // Returns the full envelope (not just `.data`) because list responses
  // also carry `pagination` alongside `data`; callers that only want the
  // doc destructure `.data` themselves.
  return json;
}

/**
 * Fetches a binary response (PDF export) as a Blob. Separate from
 * request() since that always expects a JSON envelope.
 * @param {string} path @param {string} deviceId
 * @returns {Promise<Blob>}
 */
async function downloadBlob(path, deviceId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      signal: controller.signal,
      headers: deviceId ? { 'x-device-id': deviceId } : {},
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') throw new ApiError('TIMEOUT', 'The request took too long. Try again.', 0);
    throw new ApiError('NETWORK_ERROR', "Can't reach the server. Is the backend running?", 0);
  }
  clearTimeout(timeout);

  if (!res.ok) {
    let message = 'Could not download the PDF.';
    let code = 'UNKNOWN_ERROR';
    try {
      const json = await res.json();
      code = json?.error?.code ?? code;
      message = json?.error?.message ?? message;
    } catch {
      // response wasn't JSON (e.g. a stream error mid-write) — use the default copy
    }
    throw new ApiError(code, message, res.status);
  }

  return res.blob();
}

export const api = {
  get: (path, deviceId) => request(path, { deviceId }),
  post: (path, body, deviceId) => request(path, { method: 'POST', body, deviceId }),
  patch: (path, body, deviceId) => request(path, { method: 'PATCH', body, deviceId }),
  del: (path, deviceId) => request(path, { method: 'DELETE', deviceId }),
  downloadBlob,
};
