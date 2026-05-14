import { useEffect, useState } from "react";
import { ChevronLeft, User as UserIcon } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import ChartCard from "../components/ChartCard";
import ScaleToggle, { Scale, safeForLog, scaleProps } from "../components/ScaleToggle";
import { DateValue } from "../components/DateFilter";
import { fmtMoney, fmtNumber } from "../components/format";
import { PALETTE, tooltipStyle } from "../components/chartTheme";
import { ChartSkeleton, Skeleton } from "../components/Skeleton";
import EmptyState from "../components/EmptyState";
import { fetchUserDetail, fetchUserList } from "../api/client";

function ChartBody({
  loading, empty, children,
}: { loading: boolean; empty: boolean; children: React.ReactNode }) {
  if (loading) return <ChartSkeleton />;
  if (empty) return <EmptyState />;
  return <>{children}</>;
}

export default function Users({ filter }: { filter: DateValue }) {
  const [users, setUsers] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [detail, setDetail] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [scale, setScale] = useState<Scale>("linear");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchUserList(filter)
      .then((r) => setUsers(r.rows || []))
      .finally(() => setLoading(false));
  }, [filter.year, filter.month, filter.start, filter.end]);

  useEffect(() => {
    if (!selected) { setDetail([]); return; }
    setDetailLoading(true);
    fetchUserDetail(selected.user_id, filter)
      .then((r) => setDetail(r.rows || []))
      .finally(() => setDetailLoading(false));
  }, [selected, filter.year, filter.month, filter.start, filter.end]);

  const filtered = users.filter((u) => {
    const q = query.toLowerCase();
    return (
      (u.user_name || "").toLowerCase().includes(q) ||
      (u.organization || "").toLowerCase().includes(q)
    );
  });

  if (selected) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button className="btn" onClick={() => setSelected(null)}>
            <ChevronLeft className="w-4 h-4" /> All users
          </button>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-accent/15 grid place-items-center">
              <UserIcon className="w-4 h-4 text-accent-soft" />
            </div>
            <div>
              <div className="pill">{selected.organization}</div>
              <h2 className="text-lg font-semibold">{selected.user_name}</h2>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Stat label="Total cost" value={fmtMoney(selected.total_cost)} />
          <Stat label="Total tokens" value={fmtNumber(selected.total_tokens)} />
          <Stat label="Traces" value={fmtNumber(selected.trace_count)} />
        </div>
        <ChartCard
          title="Cost by agent"
          subtitle="Which agents this user has used"
          toolbar={<ScaleToggle value={scale} onChange={setScale} />}
          className="h-80"
        >
          <ChartBody loading={detailLoading} empty={!detailLoading && detail.length === 0}>
          <ResponsiveContainer>
            <BarChart data={safeForLog(detail, ["total_cost"], scale)} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="agent_name" />
              <YAxis {...scaleProps(scale)} tickFormatter={(v) => fmtMoney(v)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => fmtMoney(v as number)} />
              <Bar dataKey="total_cost" radius={[6, 6, 0, 0]}>
                {detail.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                <LabelList dataKey="total_cost" position="top"
                  formatter={(v: any) => fmtMoney(Number(v))} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          </ChartBody>
        </ChartCard>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Users</h3>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search user or organization..."
            className="bg-bg-hover border border-bg-border rounded-lg px-3 py-1.5 text-sm w-72 outline-none focus:border-accent/50"
          />
        </div>
        <table className="w-full text-sm">
          <thead className="text-ink-dim text-xs">
            <tr className="border-y border-bg-border">
              <th className="text-left px-5 py-2 font-normal">User</th>
              <th className="text-left px-2 py-2 font-normal">Organization</th>
              <th className="text-right px-2 py-2 font-normal">Traces</th>
              <th className="text-right px-2 py-2 font-normal">Tokens</th>
              <th className="text-right px-5 py-2 font-normal">Cost</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  <td className="px-5 py-2"><Skeleton className="h-3 w-24" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-28" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-12 ml-auto" /></td>
                  <td className="px-2 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                  <td className="px-5 py-2"><Skeleton className="h-3 w-16 ml-auto" /></td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-ink-dim text-sm">
                  {users.length === 0 ? "No users for this range." : "No users match your search."}
                </td>
              </tr>
            ) : (
              filtered.map((u, i) => (
                <tr key={i} className="hover:bg-bg-hover/50 cursor-pointer" onClick={() => setSelected(u)}>
                  <td className="px-5 py-2 font-medium">{u.user_name || u.user_id}</td>
                  <td className="px-2 py-2 text-ink-dim">{u.organization || "—"}</td>
                  <td className="px-2 py-2 text-right">{fmtNumber(u.trace_count)}</td>
                  <td className="px-2 py-2 text-right">{fmtNumber(u.total_tokens)}</td>
                  <td className="px-5 py-2 text-right font-medium">{fmtMoney(u.total_cost)}</td>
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
