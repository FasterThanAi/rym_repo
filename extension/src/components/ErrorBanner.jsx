/** Maps backend error codes to copy a non-technical user can act on. */
const ERROR_COPY = {
  LLM_RATE_LIMITED: 'The AI is busy. Try again in a moment.',
  LLM_UNAVAILABLE: "Couldn't reach the AI service. Check your connection.",
  LLM_TIMEOUT: 'The AI took too long to respond. Try again.',
  LLM_AUTH_FAILED: 'The AI service rejected our credentials.',
  LLM_INVALID_OUTPUT: 'The AI returned something unexpected. Try again.',
  NOTES_TOO_SHORT: 'Add a bit more detail — at least 50 characters.',
  NOTES_TOO_LONG: "That's too long — keep notes under 20,000 characters.",
  DEVICE_ID_REQUIRED: 'Something went wrong identifying this install. Try reloading the extension.',
  RATE_LIMITED: 'Too many requests. Try again in a few minutes.',
  NETWORK_ERROR: "Can't reach the server. Is the backend running?",
  TIMEOUT: 'The request took too long. Try again.',
};

/**
 * @param {{ error: import('../lib/api.js').ApiError|null, onRetry?: () => void }} props
 */
export default function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  const message = ERROR_COPY[error.code] ?? error.message ?? 'Something went wrong.';

  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-red-200/60 bg-red-50/70 p-3 text-sm text-red-800 backdrop-blur-md dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-200"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="mt-0.5 shrink-0"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
      <div className="flex-1">
        <p>{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 font-medium underline underline-offset-2 hover:no-underline"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
