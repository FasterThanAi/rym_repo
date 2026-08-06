/**
 * The capture/upload button row above the notes textarea, plus the
 * "Captured from <host>" pill and any capture/file notice text.
 * @param {{
 *   fileInputRef: import('react').RefObject<HTMLInputElement>,
 *   capturedFromHost: string|null,
 *   captureNotice: string|null,
 *   fileNotice: string|null,
 *   onCaptureClick: () => void,
 *   onFileInputChange: (event: Event) => void,
 * }} props
 */
export default function ComposeToolbar({
  fileInputRef,
  capturedFromHost,
  captureNotice,
  fileNotice,
  onCaptureClick,
  onFileInputChange,
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCaptureClick}
            className="rounded-lg border border-accent px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/5"
          >
            Capture from page
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Upload file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={onFileInputChange}
            className="hidden"
          />
        </div>
        {capturedFromHost && (
          <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Captured from {capturedFromHost}
          </span>
        )}
      </div>
      {captureNotice && <p className="text-xs text-slate-400">{captureNotice}</p>}
      {fileNotice && <p className="text-xs text-amber-500">{fileNotice}</p>}
    </>
  );
}
