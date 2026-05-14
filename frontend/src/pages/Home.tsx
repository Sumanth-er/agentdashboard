import { useEffect, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import KPICard, { DeltaPill } from "../components/KPICard";
import ChartCard from "../components/ChartCard";
import Toggle from "../components/Toggle";
import ScaleToggle, { Scale, safeForLog, scaleProps } from "../components/ScaleToggle";
import { DateValue } from "../components/DateFilter";
import { fmtMoney, fmtNumber, fmtMs } from "../components/format";
import { PALETTE, tooltipStyle } from "../components/chartTheme";
import { ChartSkeleton, Skeleton } from "../components/Skeleton";
import EmptyState from "../components/EmptyState";
import {
  fetchOrgs, fetchProjects, fetchSummary, fetchTokenMix, fetchUsersBreakdown,
} from "../api/client";

type Metric = "cost" | "tokens";

/** Decides what to render inside a ChartCard: skeleton while loading, empty
 * state when there's no data, otherwise the chart itself. */
function ChartBody({
  loading, empty, children,
}: { loading: boolean; empty: boolean; children: React.ReactNode }) {
  if (loading) return <ChartSkeleton />;
  if (empty) return <EmptyState />;
  return <>{children}</>;
}

/** Renders a percent label centred inside each pie slice. Tiny slices are
 * skipped to avoid overlap. White text reads well on every PALETTE colour. */
function pieSliceLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="#ffffff" textAnchor="middle" dominantBaseline="central">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

export default function Home({ filter }: { filter: DateValue }) {
  const [summary, setSummary] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [tokenMix, setTokenMix] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const [projectMetric, setProjectMetric] = useState<Metric>("cost");
  const [userMetric, setUserMetric] = useState<Metric>("cost");
  const [orgMetric, setOrgMetric] = useState<Metric>("cost");

  const [trendScale, setTrendScale] = useState<Scale>("linear");
  const [projectScale, setProjectScale] = useState<Scale>("linear");
  const [userScale, setUserScale] = useState<Scale>("linear");
  const [orgScale, setOrgScale] = useState<Scale>("linear");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchSummary(filter), fetchProjects(filter), fetchUsersBreakdown(filter),
      fetchOrgs(filter), fetchTokenMix(filter),
    ]).then(([s, p, u, o, t]) => {
      setSummary(s);
      setProjects(p.rows || []);
      setUsers(u.rows || []);
      setOrgs(o.rows || []);
      setTokenMix(t || {});
    }).finally(() => setLoading(false));
  }, [filter.year, filter.month, filter.start, filter.end]);

  const trend = summary?.trend ?? [];
  const sparkCost = trend.map((d: any) => ({ v: Number(d.total_cost) }));
  const sparkTok = trend.map((d: any) => ({ v: Number(d.total_tokens) }));
  const sparkTrace = trend.map((d: any) => ({ v: Number(d.trace_count) }));

  const cur = summary?.current ?? {};
  const delta = summary?.delta_pct ?? {};

  const tokenMixData = [
    { name: "Input", value: Number(tokenMix.input_tokens || 0) },
    { name: "Output", value: Number(tokenMix.output_tokens || 0) },
    { name: "Cache read", value: Number(tokenMix.cache_tokens || 0) },
    { name: "Embedding", value: Number(tokenMix.embedding_tokens || 0) },
    { name: "Reasoning", value: Number(tokenMix.reasoning_tokens || 0) },
    { name: "Audio", value: Number(tokenMix.audio_tokens || 0) },
  ].filter((d) => d.value > 0);

  const projKey = projectMetric === "cost" ? "total_cost" : "total_tokens";
  const userKey = userMetric === "cost" ? "total_cost" : "total_tokens";
  const orgKey = orgMetric === "cost" ? "total_cost" : "total_tokens";

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard loading={loading} label="Total Cost" value={fmtMoney(cur.total_cost)} delta={delta.total_cost} spark={sparkCost} accent="#6366f1" />

        {/* Split card: shows both LLM and embedding cost, each with its own delta. */}
        <div className="card-pad">
          <div className="pill">LLM / Embedding</div>
          {loading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-24 mt-1" />
            </div>
          ) : (
            <>
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-ink-muted">LLM</div>
                    <div className="text-lg font-semibold leading-tight">{fmtMoney(cur.llm_cost)}</div>
                  </div>
                  <DeltaPill value={delta.llm_cost} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-ink-muted">Embedding</div>
                    <div className="text-lg font-semibold leading-tight">{fmtMoney(cur.embedding_cost)}</div>
                  </div>
                  <DeltaPill value={delta.embedding_cost} />
                </div>
              </div>
              <div className="mt-2 text-[11px] text-ink-muted">vs previous period</div>
            </>
          )}
        </div>

        <KPICard loading={loading} label="Total Tokens" value={fmtNumber(cur.total_tokens)} delta={delta.total_tokens} spark={sparkTok} accent="#10b981" />
        <KPICard loading={loading} label="Traces" value={fmtNumber(cur.trace_count)} delta={delta.trace_count} spark={sparkTrace} accent="#f59e0b" />
      </div>

      {/* Trend + token mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard
          title="Cost & token trend"
          subtitle="Daily"
          toolbar={<ScaleToggle value={trendScale} onChange={setTrendScale} />}
          className="lg:col-span-2 h-72"
        >
          <ChartBody loading={loading} empty={!loading && trend.length === 0}>
          <ResponsiveContainer>
            <AreaChart
              data={safeForLog(trend, ["total_cost", "total_tokens"], trendScale)}
              margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gCost" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gTok" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" tickFormatter={(v) => String(v).slice(5)} />
              <YAxis yAxisId="l" {...scaleProps(trendScale)} tickFormatter={(v) => fmtMoney(v)} />
              <YAxis yAxisId="r" orientation="right" {...scaleProps(trendScale)} tickFormatter={(v) => fmtNumber(v)} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area yAxisId="l" type="monotone" dataKey="total_cost" name="Cost ($)" stroke="#6366f1" fill="url(#gCost)" strokeWidth={2} />
              <Area yAxisId="r" type="monotone" dataKey="total_tokens" name="Tokens" stroke="#10b981" fill="url(#gTok)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>

        <ChartCard title="Token mix" subtitle="By type" className="h-72">
          <ChartBody loading={loading} empty={!loading && tokenMixData.length === 0}>
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={tokenMixData}
                dataKey="value"
                nameKey="name"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={2}
                label={pieSliceLabel}
                labelLine={false}
                isAnimationActive={false}
              >
                {tokenMixData.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtNumber(v as number)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>
      </div>

      {/* Per project / per user */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="By project"
          subtitle={projectMetric === "cost" ? "Cost per project" : "Token utilization per project"}
          toolbar={<div className="flex items-center gap-2">
            <Toggle options={[{ value: "cost", label: "Cost" }, { value: "tokens", label: "Tokens" }]} value={projectMetric} onChange={setProjectMetric} />
            <ScaleToggle value={projectScale} onChange={setProjectScale} />
          </div>}
          className="h-80"
        >
          <ChartBody loading={loading} empty={!loading && projects.length === 0}>
          <ResponsiveContainer>
            <BarChart data={safeForLog(projects, [projKey], projectScale)} margin={{ top: 20, right: 20, left: 0, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="project_name" angle={-20} textAnchor="end" height={50} />
              <YAxis {...scaleProps(projectScale)} tickFormatter={(v) => projectMetric === "cost" ? fmtMoney(v) : fmtNumber(v)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => projectMetric === "cost" ? fmtMoney(v as number) : fmtNumber(v as number)} />
              <Bar dataKey={projKey} fill="#6366f1" radius={[6, 6, 0, 0]}>
                <LabelList dataKey={projKey} position="top"
                  formatter={(v: any) => projectMetric === "cost" ? fmtMoney(Number(v)) : fmtNumber(Number(v))} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>

        <ChartCard
          title="By user"
          subtitle={userMetric === "cost" ? "Cost per user (top 10)" : "Token consumption per user (top 10)"}
          toolbar={<div className="flex items-center gap-2">
            <Toggle options={[{ value: "cost", label: "Cost" }, { value: "tokens", label: "Tokens" }]} value={userMetric} onChange={setUserMetric} />
            <ScaleToggle value={userScale} onChange={setUserScale} />
          </div>}
          className="h-80"
        >
          <ChartBody loading={loading} empty={!loading && users.length === 0}>
          <ResponsiveContainer>
            <BarChart data={safeForLog(users.slice(0, 10), [userKey], userScale)} layout="vertical" margin={{ top: 10, right: 70, left: 60, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" {...scaleProps(userScale)} tickFormatter={(v) => userMetric === "cost" ? fmtMoney(v) : fmtNumber(v)} />
              <YAxis type="category" dataKey="user_name" width={80} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => userMetric === "cost" ? fmtMoney(v as number) : fmtNumber(v as number)} />
              <Bar dataKey={userKey} fill="#06b6d4" radius={[0, 6, 6, 0]}>
                <LabelList dataKey={userKey} position="right"
                  formatter={(v: any) => userMetric === "cost" ? fmtMoney(Number(v)) : fmtNumber(Number(v))} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>
      </div>

      {/* Organization chart */}
      <ChartCard
        title="By organization"
        subtitle={orgMetric === "cost" ? "Agent usage per organization (cost)" : "Agent usage per organization (tokens)"}
        toolbar={<div className="flex items-center gap-2">
          <Toggle options={[{ value: "cost", label: "Cost" }, { value: "tokens", label: "Tokens" }]} value={orgMetric} onChange={setOrgMetric} />
          <ScaleToggle value={orgScale} onChange={setOrgScale} />
        </div>}
        className="h-80"
      >
        <ChartBody loading={loading} empty={!loading && orgs.length === 0}>
        <ResponsiveContainer>
          <BarChart data={safeForLog(orgs, [orgKey], orgScale)} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="organization" />
            <YAxis {...scaleProps(orgScale)} tickFormatter={(v) => orgMetric === "cost" ? fmtMoney(v) : fmtNumber(v)} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => orgMetric === "cost" ? fmtMoney(v as number) : fmtNumber(v as number)} />
            <Bar dataKey={orgKey} radius={[6, 6, 0, 0]}>
              {orgs.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              <LabelList dataKey={orgKey} position="top"
                formatter={(v: any) => orgMetric === "cost" ? fmtMoney(Number(v)) : fmtNumber(Number(v))} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </ChartBody>
      </ChartCard>

      {/* Top lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card">
          <div className="px-5 pt-4 pb-2">
            <h3 className="text-sm font-semibold">Top users by cost</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="text-ink-dim text-xs">
              <tr className="border-y border-bg-border">
                <th className="text-left px-5 py-2 font-normal">User</th>
                <th className="text-left px-2 py-2 font-normal">Org</th>
                <th className="text-right px-5 py-2 font-normal">Cost</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-5 py-2"><Skeleton className="h-3 w-24" /></td>
                    <td className="px-2 py-2"><Skeleton className="h-3 w-20" /></td>
                    <td className="px-5 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr><td colSpan={3} className="px-5 py-10 text-center text-ink-dim text-sm">No users for this range.</td></tr>
              ) : (
                users.slice(0, 5).map((u, i) => (
                  <tr key={i} className="hover:bg-bg-hover/50">
                    <td className="px-5 py-2">{u.user_name}</td>
                    <td className="px-2 py-2 text-ink-dim">{u.organization}</td>
                    <td className="px-5 py-2 text-right font-medium">{fmtMoney(u.total_cost)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="px-5 pt-4 pb-2 flex items-baseline justify-between">
            <h3 className="text-sm font-semibold">Quick stats</h3>
            <span className="text-xs text-ink-dim">{summary?.range?.start} → {summary?.range?.end}</span>
          </div>
          <div className="grid grid-cols-2 gap-4 px-5 pb-4">
            <QStat label="Active users" value={fmtNumber(cur.user_count)} loading={loading} />
            <QStat label="Active agents" value={fmtNumber(cur.agent_count)} loading={loading} />
            <QStat label="Avg latency" value={fmtMs(cur.avg_latency)} loading={loading} />
            <QStat
              label="Cost / 1k tokens"
              value={fmtMoney((Number(cur.total_cost || 0) / Math.max(Number(cur.total_tokens || 1), 1)) * 1000)}
              loading={loading}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function QStat({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  return (
    <div>
      <div className="pill">{label}</div>
      {loading
        ? <Skeleton className="h-5 w-16 mt-1" />
        : <div className="text-lg font-semibold">{value}</div>}
    </div>
  );
}
