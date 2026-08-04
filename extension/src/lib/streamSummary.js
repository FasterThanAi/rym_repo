import { BASE_URL, ApiError } from './api.js';

/**
 * Streams a summary from POST /api/summaries/stream. EventSource can't send
 * the x-device-id header, so this parses server-sent-event frames by hand
 * off a regular fetch's ReadableStream body.
 *
 * @param {{
 *   payload: { rawNotes: string, title?: string, sourceUrl?: string, sourceType?: string },
 *   deviceId: string,
 *   onChunk: (text: string) => void,
 *   onDone: (summary: object) => void,
 *   onError: (err: ApiError) => void,
 * }} params
 */
export async function streamSummaryRequest({ payload, deviceId, onChunk, onDone, onError }) {
  let res;
  try {
    res = await fetch(`${BASE_URL}/api/summaries/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-id': deviceId },
      body: JSON.stringify(payload),
    });
  } catch {
    onError(new ApiError('NETWORK_ERROR', "Can't reach the server. Is the backend running?", 0));
    return;
  }

  if (!res.ok || !res.body) {
    // Validation/rate-limit failures happen before the stream starts, so
    // they still come back as a normal JSON error response.
    try {
      const json = await res.json();
      onError(new ApiError(json?.error?.code ?? 'UNKNOWN_ERROR', json?.error?.message ?? 'Something went wrong.', res.status));
    } catch {
      onError(new ApiError('UNKNOWN_ERROR', 'Something went wrong.', res.status));
    }
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        const line = frame.trim();
        if (!line.startsWith('data:')) continue;

        let event;
        try {
          event = JSON.parse(line.slice(5).trim());
        } catch {
          continue; // skip a malformed frame rather than aborting the whole stream
        }

        if (event.type === 'chunk') onChunk(event.text);
        else if (event.type === 'done') onDone(event.summary);
        else if (event.type === 'error') onError(new ApiError(event.code, event.message, res.status));
      }
    }
  } catch {
    onError(new ApiError('NETWORK_ERROR', 'The connection was interrupted.', 0));
  }
}
