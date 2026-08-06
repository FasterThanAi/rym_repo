const PRIORITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' };

/**
 * One action-item row: checkbox, task text, owner/due-date chips, and a
 * priority dot. Pulled out of ResultView so that component stays focused
 * on layout rather than per-row markup.
 * @param {{ item: object, readOnly: boolean, onToggle: () => void }} props
 */
export default function ActionItem({ item, readOnly, onToggle }) {
  return (
    <li className="glass-card flex items-start gap-2 rounded-xl p-2.5 transition hover:bg-white/50 dark:hover:bg-white/10">
      <input
        type="checkbox"
        checked={item.done}
        disabled={readOnly}
        onChange={onToggle}
        aria-label={`Mark "${item.task}" done`}
        className="mt-0.5 accent-accent"
      />
      <div className="flex-1">
        <p className={`text-sm ${item.done ? 'text-slate-400 line-through' : ''}`}>{item.task}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span className="rounded-full border border-white/40 bg-white/40 px-1.5 py-0.5 text-xs backdrop-blur-sm dark:border-white/10 dark:bg-white/10">{item.owner}</span>
          {item.dueDate && (
            <span className="rounded-full border border-white/40 bg-white/40 px-1.5 py-0.5 text-xs backdrop-blur-sm dark:border-white/10 dark:bg-white/10">{item.dueDate}</span>
          )}
          <span
            className={`h-2 w-2 rounded-full ${PRIORITY_DOT[item.priority] ?? PRIORITY_DOT.medium}`}
            role="img"
            aria-label={`${item.priority} priority`}
          />
        </div>
      </div>
    </li>
  );
}
