function Bar({ className }) {
  return <div className={`animate-pulse rounded bg-slate-200 dark:bg-slate-800 ${className}`} />;
}

/** Shimmer placeholder mirroring ResultView's layout, shown for the whole request. */
export default function Skeleton() {
  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4" aria-hidden="true">
      <Bar className="h-3 w-24" />
      <div className="space-y-2">
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-full" />
        <Bar className="h-3 w-2/3" />
      </div>

      <Bar className="h-3 w-28" />
      <div className="space-y-2">
        <Bar className="h-3 w-5/6" />
        <Bar className="h-3 w-3/4" />
      </div>

      <Bar className="h-3 w-24" />
      <div className="space-y-2">
        <Bar className="h-12 w-full" />
        <Bar className="h-12 w-full" />
      </div>
    </div>
  );
}
