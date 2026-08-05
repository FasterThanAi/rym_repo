import { AppError } from '../../utils/AppError.js';

/**
 * Maps SDK/HTTP failures from any LLM provider to typed AppErrors, so
 * callers never see raw upstream errors leak to the client. Generic across
 * providers since 401/429/timeout mean the same thing regardless of vendor.
 * @param {unknown} err
 * @returns {AppError}
 */
export function mapUpstreamError(err) {
  const status = err?.status ?? err?.code ?? err?.response?.status;
  const msg = String(err?.message ?? '');

  if (err?.name === 'AbortError' || msg.includes('timeout')) {
    return AppError.serviceUnavailable('LLM_TIMEOUT', 'The AI took too long to respond.');
  }
  if (status === 401 || status === 403 || msg.includes('API key') || msg.includes('API_KEY')) {
    return AppError.internal('LLM_AUTH_FAILED', 'The AI service rejected our credentials.');
  }
  if (status === 429 || status === 'RESOURCE_EXHAUSTED' || msg.includes('429') || msg.includes('Quota exceeded')) {
    return AppError.tooManyRequests('LLM_RATE_LIMITED', 'The AI rate limit was reached. Please wait a minute and try again.');
  }
  return AppError.serviceUnavailable('LLM_UNAVAILABLE', "Couldn't reach the AI service.");
}
