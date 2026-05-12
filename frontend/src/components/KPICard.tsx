import { ArrowDown, ArrowUp } from "lucide-react";
import clsx from "clsx";
import { ResponsiveContainer, Area, AreaChart } from "recharts";
import { Skeleton } from "./Skeleton";

type Props = {
  label: string;
  value: string;
  delta?: number | null;
  spark?: { v: number }[];
  accent?: string;
  loading?: boolean;
};

export function DeltaPill({ value }: { value?: number | null }) {
  if (value == null) return null;
  const positive = value >= 0;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium",
        positive
          ? "text-emerald-600 dark:text-accent-green bg-emerald-500/10"
          : "text-rose-600 dark:text-pink-400 bg-rose-500/10",
      )}
    >
      {positive ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
      {Math.abs(value)}%
    </span>
  );
}

export default function KPICard({ label, value, delta, spark, accent = "#6366f1", loading }: Props) {
  // SVG fragment IDs can't contain spaces — url(#g-Total Cost) won't resolve.
  const gradId = `g-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  if (loading) {
    return (
      <div className="card-pad relative overflow-hidden">
        <div className="pill">{label}</div>
        <Skeleton className="h-7 w-28 mt-2 mb-2" />
        <Skeleton className="h-3 w-32" />
        <div className="absolute bottom-0 right-0 left-0 h-12 opacity-50">
          <Skeleton className="h-full mx-2 mb-1" />
        </div>
      </div>
    );
  }
  return (
    <div className="card-pad relative overflow-hidden">
      <div className="pill">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 flex items-center gap-2 text-xs h-5">
        <DeltaPill value={delta} />
        {delta != null && <span className="text-ink-muted">vs previous period</span>}
      </div>
      {spark && spark.length > 0 && (
        <div className="absolute bottom-0 right-0 left-0 h-12 pointer-events-none">
          <ResponsiveContainer>
            <AreaChart data={spark}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accent} stopOpacity={0.55} />
                  <stop offset="100%" stopColor={accent} stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={accent}
                strokeWidth={1.75}
                fill={`url(#${gradId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
