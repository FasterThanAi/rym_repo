import { useCallback, useState } from 'react';
import { captureFromPage } from '../lib/capture.js';

/**
 * Wraps captureFromPage() with the state ComposeView needs to render it:
 * the "Captured from <hostname>" pill and an inline notice for failures
 * (page couldn't be read, or no text was selected).
 * @param {(captured: { text: string, title: string, url: string }) => void} onCapture
 *   Called with the raw capture result on success — ComposeView decides how
 *   to apply it (fill notes/title, set sourceType, etc).
 */
export function useCapture(onCapture) {
  const [capturedFromHost, setCapturedFromHost] = useState(null);
  const [captureNotice, setCaptureNotice] = useState(null);

  const runCapture = useCallback(
    async ({ silent }) => {
      try {
        const captured = await captureFromPage();
        onCapture(captured);
        if (captured.url) {
          try {
            setCapturedFromHost(new URL(captured.url).hostname);
          } catch {
            // unparsable URL — just skip the "captured from" pill
          }
        }
        setCaptureNotice(!silent && !captured.text ? 'No text selected on this page.' : null);
      } catch (err) {
        if (!silent) setCaptureNotice(err.message);
      }
    },
    [onCapture],
  );

  const resetCapture = useCallback(() => {
    setCapturedFromHost(null);
    setCaptureNotice(null);
  }, []);

  return { capturedFromHost, captureNotice, runCapture, resetCapture };
}
