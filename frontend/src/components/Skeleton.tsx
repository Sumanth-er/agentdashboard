import clsx from "clsx";

/** Pulsing placeholder block. Composes well — use multiple for table rows etc. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse bg-bg-hover/80 rounded", className)} />;
}

/** Generic chart-shaped skeleton — fills its parent. Use inside ChartCard. */
export function ChartSkeleton() {
  return (
    <div className="h-full p-4 flex flex-col gap-3">
      <Skeleton className="h-3 w-24" />
      <div className="flex-1 relative overflow-hidden rounded">
        <Skeleton className="absolute inset-0" />
      </div>
      <div className="flex gap-2 justify-between">
        <Skeleton className="h-2 w-10" />
        <Skeleton className="h-2 w-10" />
        <Skeleton className="h-2 w-10" />
        <Skeleton className="h-2 w-10" />
      </div>
    </div>
  );
}

/** Skeleton for a KPI card — matches the real card's vertical rhythm. */
export function KPISkeleton() {
  return (
    <div className="card-pad relative overflow-hidden">
      <Skeleton className="h-2 w-16 mb-3" />
      <Skeleton className="h-7 w-28 mb-2" />
      <Skeleton className="h-3 w-32" />
      <div className="absolute bottom-0 right-0 left-0 h-12 opacity-50">
        <Skeleton className="h-full mx-2 mb-1" />
      </div>
    </div>
  );
}

/** Skeleton row for a table. */
export function RowSkeleton({ cols = 5 }: { cols?: number }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-5 py-3">
          <Skeleton className="h-3 w-full max-w-[120px]" />
        </td>
      ))}
    </tr>
  );
}
