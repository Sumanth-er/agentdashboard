import { useEffect, useState } from "react";
import { Bot, ChevronLeft } from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import ChartCard from "../components/ChartCard";
import Toggle from "../components/Toggle";
import ScaleToggle, { Scale, safeForLog, scaleProps } from "../components/ScaleToggle";
import { DateValue } from "../components/DateFilter";
import { fmtMoney, fmtMs, fmtNumber } from "../components/format";
import { PALETTE, tooltipStyle } from "../components/chartTheme";
import { ChartSkeleton, Skeleton } from "../components/Skeleton";
import EmptyState from "../components/EmptyState";
import { fetchAgentDetail, fetchAgentList } from "../api/client";

type Metric = "cost" | "tokens";

function ChartBody({
  loading, empty, children,
}: { loading: boolean; empty: boolean; children: React.ReactNode }) {
  if (loading) return <ChartSkeleton />;
  if (empty) return <EmptyState />;
  return <>{children}</>;
}

export default function Agents({ filter }: { filter: DateValue }) {
  const [agents, setAgents] = useState<any[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<any[]>([]);
  const [metric, setMetric] = useState<Metric>("cost");
  const [scale, setScale] = useState<Scale>("linear");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchAgentList(filter)
      .then((r) => setAgents(r.rows || []))
      .finally(() => setLoading(false));
  }, [filter.year, filter.month, filter.start, filter.end]);

  useEffect(() => {
    if (!selected) { setDetail([]); return; }
    setDetailLoading(true);
    fetchAgentDetail(selected, filter)
      .then((r) => setDetail(r.rows || []))
      .finally(() => setDetailLoading(false));
  }, [selected, filter.year, filter.month, filter.start, filter.end]);

  const metricKey = metric === "cost" ? "total_cost" : "total_tokens";
  const fmtMetric = (v: any) => metric === "cost" ? fmtMoney(Number(v)) : fmtNumber(Number(v));

  if (selected) {
    const agent = agents.find((a) => a.agent_name === selected);
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button className="btn" onClick={() => setSelected(null)}>
            <ChevronLeft className="w-4 h-4" /> All agents
          </button>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-accent/15 grid place-items-center"><Bot className="w-4 h-4 text-accent-soft" /></div>
            <div>
              <div className="pill">Agent</div>
              <h2 className="text-lg font-semibold">{selected}</h2>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Stat label="Total cost" value={fmtMoney(agent?.total_cost)} />
          <Stat label="Total tokens" value={fmtNumber(agent?.total_tokens)} />
          <Stat label="Calls" value={fmtNumber(agent?.call_count)} />
          <Stat label="Avg / P95 latency" value={`${fmtMs(agent?.avg_latency)} / ${fmtMs(agent?.p95_latency)}`} />
        </div>
        <ChartCard
          title="Daily activity"
          toolbar={<div className="flex items-center gap-2">
            <Toggle options={[{ value: "cost", label: "Cost" }, { value: "tokens", label: "Tokens" }]} value={metric} onChange={setMetric} />
            <ScaleToggle value={scale} onChange={setScale} />
          </div>}
          className="h-80"
        >
          <ChartBody loading={detailLoading} empty={!detailLoading && detail.length === 0}>
          <ResponsiveContainer>
            <AreaChart data={safeForLog(detail, [metricKey], scale)} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gAgent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" tickFormatter={(v) => String(v).slice(5)} />
              <YAxis {...scaleProps(scale)} tickFormatter={(v) => fmtMetric(v)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtMetric(v)} />
              <Area type="monotone" dataKey={metricKey} stroke="#6366f1" fill="url(#gAgent)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>
        <ChartCard
          title="Latency trend"
          toolbar={<ScaleToggle value={scale} onChange={setScale} />}
          className="h-72"
        >
          <ChartBody loading={detailLoading} empty={!detailLoading && detail.length === 0}>
          <ResponsiveContainer>
            <LineChart data={safeForLog(detail, ["avg_latency"], scale)} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" tickFormatter={(v) => String(v).slice(5)} />
              <YAxis {...scaleProps(scale)} tickFormatter={(v) => fmtMs(v)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtMs(v as number)} />
              <Line type="monotone" dataKey="avg_latency" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ChartCard
        title="All agents"
        subtitle="Click a bar or row to drill into one agent"
        toolbar={<div className="flex items-center gap-2">
          <Toggle options={[{ value: "cost", label: "Cost" }, { value: "tokens", label: "Tokens" }]} value={metric} onChange={setMetric} />
          <ScaleToggle value={scale} onChange={setScale} />
        </div>}
        className="h-80"
      >
        <ChartBody loading={loading} empty={!loading && agents.length === 0}>
        <ResponsiveContainer>
          <BarChart data={safeForLog(agents, [metricKey], scale)} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="agent_name" />
            <YAxis {...scaleProps(scale)} tickFormatter={(v) => fmtMetric(v)} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtMetric(v)} />
            <Bar dataKey={metricKey} radius={[6, 6, 0, 0]} onClick={(d: any) => setSelected(d.agent_name)} style={{ cursor: "pointer" }}>
              {agents.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              <LabelList dataKey={metricKey} position="top" formatter={(v: any) => fmtMetric(v)} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </ChartBody>
      </ChartCard>

      <div className="card overflow-hidden">
        <div className="px-5 pt-4 pb-2"><h3 className="text-sm font-semibold">Agent list</h3></div>
        <table className="w-full text-sm">
          <thead className="text-ink-dim text-xs">
            <tr className="border-y border-bg-border">
              <th className="text-left px-5 py-2 font-normal">Agent</th>
              <th className="text-right px-2 py-2 font-normal">Calls</th>
              <th className="text-right px-2 py-2 font-normal">Tokens</th>
              <th className="text-right px-2 py-2 font-normal">Avg latency</th>
              <th className="text-right px-2 py-2 font-normal">P95</th>
              <th className="text-right px-5 py-2 font-normal">Cost</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td className="px-5 py-2"><Skeleton className="h-3 w-24" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-12 ml-auto" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-12 ml-auto" /></td>
                  <td className="px-5 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                </tr>
              ))
            ) : agents.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-ink-dim text-sm">No agents for this range.</td></tr>
            ) : (
              agents.map((a, i) => (
                <tr key={i} className="hover:bg-bg-hover/50 cursor-pointer" onClick={() => setSelected(a.agent_name)}>
                  <td className="px-5 py-2 font-medium">{a.agent_name}</td>
                  <td className="px-2 py-2 text-right">{fmtNumber(a.call_count)}</td>
                  <td className="px-2 py-2 text-right">{fmtNumber(a.total_tokens)}</td>
                  <td className="px-2 py-2 text-right">{fmtMs(a.avg_latency)}</td>
                  <td className="px-2 py-2 text-right">{fmtMs(a.p95_latency)}</td>
                  <td className="px-5 py-2 text-right font-medium">{fmtMoney(a.total_cost)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-pad">
      <div className="pill">{label}</div>
      <div className="text-xl font-semibold mt-1">{value}</div>
    </div>
  );
}
