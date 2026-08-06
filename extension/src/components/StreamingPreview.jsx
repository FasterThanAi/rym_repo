/**
 * Live-typing prose preview shown while POST /api/summaries/stream is
 * running. This is NOT the final structured result — see
 * server/src/services/llm/prompt.js buildStreamingPreviewPrompt for why
 * streaming uses a separate, prose-only prompt.
 * @param {{ text: string }} props
 */
export default function StreamingPreview({ text }) {
  return (
    <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Summary</h2>
      <div className="glass-card flex-1 rounded-xl p-3">
        <p className="text-sm leading-relaxed">
          {text}
          <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-accent align-middle" aria-hidden="true" />
        </p>
      </div>
    </div>
  );
}
