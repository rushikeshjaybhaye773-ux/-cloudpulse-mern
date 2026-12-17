export const SkeletonCard = () => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse">
    <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
    <div className="mt-3 h-8 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
  </div>
);

export const SkeletonTable = ({ rows = 5 }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
    ))}
  </div>
);
