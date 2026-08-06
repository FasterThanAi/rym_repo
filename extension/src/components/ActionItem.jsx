const PRIORITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' };

/**
 * One action-item row: checkbox, task text, owner/due-date chips, and a
 * priority dot. Pulled out of ResultView so that component stays focused
 * on layout rather than per-row markup.
 * @param {{ item: object, readOnly: boolean, onToggle: () => void }} props
 */
export default function ActionItem({ item, readOnly, onToggle }) {
  return (
    <li className="flex items-start gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800">
      <input
        type="checkbox"
        checked={item.done}
        disabled={readOnly}
        onChange={onToggle}
        aria-label={`Mark "${item.task}" done`}
        className="mt-0.5"
      />
      <div className="flex-1">
        <p className={`text-sm ${item.done ? 'text-slate-400 line-through' : ''}`}>{item.task}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">{item.owner}</span>
          {item.dueDate && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">{item.dueDate}</span>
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
