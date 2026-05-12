import { useState } from "react";
import { Calendar, X } from "lucide-react";
import clsx from "clsx";
import { presets } from "../lib/resolveRange";

export type DateValue = {
  year: number;
  month?: number;
  // When set, these win over year/month.
  start?: string; // YYYY-MM-DD
  end?: string;   // YYYY-MM-DD (exclusive)
};
type Props = { value: DateValue; onChange: (v: DateValue) => void };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const PRESET_BUTTONS: { label: string; build: () => DateValue }[] = [
  { label: "Last 7 days",  build: presets.last7 },
  { label: "Last 30 days", build: presets.last30 },
  { label: "This month",   build: presets.thisMonth },
  { label: "Last month",   build: presets.lastMonth },
];

export default function DateFilter({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(value.start ?? "");
  const [draftEnd, setDraftEnd] = useState(value.end ?? "");
  const now = new Date();
  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i);

  const label = value.start && value.end
    ? `${value.start} → ${value.end}`
    : value.month
      ? `${MONTHS[value.month - 1]} ${value.year}`
      : `${value.year}`;

  const applyPreset = (build: () => DateValue) => {
    const v = build();
    setDraftStart(v.start ?? "");
    setDraftEnd(v.end ?? "");
    onChange(v);
    setOpen(false);
  };

  const applyCustom = () => {
    if (draftStart && draftEnd) {
      onChange({ year: value.year, start: draftStart, end: draftEnd });
      setOpen(false);
    }
  };

  const clearCustom = () => {
    setDraftStart("");
    setDraftEnd("");
    onChange({ year: value.year, month: value.month });
  };

  return (
    <div className="relative">
      <button className="btn" onClick={() => setOpen((o) => !o)}>
        <Calendar className="w-4 h-4" />
        <span>{label}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 card p-4 z-30">
          <div className="pill mb-2">Quick presets</div>
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {PRESET_BUTTONS.map((p) => (
              <button
                key={p.label}
                onClick={() => applyPreset(p.build)}
                className="px-2.5 py-1.5 rounded-md text-xs border border-bg-border bg-bg-card text-ink-dim hover:text-ink hover:bg-bg-hover transition text-left"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="pill mb-2">Year</div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {years.map((y) => (
              <button
                key={y}
                onClick={() => onChange({ year: y, month: value.month })}
                className={clsx(
                  "px-2.5 py-1 rounded-md text-sm border",
                  value.year === y && !value.start
                    ? "bg-accent/20 border-accent/40 text-ink"
                    : "bg-bg-card border-bg-border text-ink-dim hover:text-ink",
                )}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="pill mb-2">Month</div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => onChange({ year: value.year })}
              className={clsx(
                "px-2 py-1 rounded-md text-xs border",
                !value.month && !value.start
                  ? "bg-accent/20 border-accent/40 text-ink"
                  : "bg-bg-card border-bg-border text-ink-dim hover:text-ink",
              )}
            >
              All year
            </button>
            {MONTHS.map((m, i) => (
              <button
                key={m}
                onClick={() => onChange({ year: value.year, month: i + 1 })}
                className={clsx(
                  "px-2 py-1 rounded-md text-xs border",
                  value.month === i + 1 && !value.start
                    ? "bg-accent/20 border-accent/40 text-ink"
                    : "bg-bg-card border-bg-border text-ink-dim hover:text-ink",
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-bg-border">
            <div className="flex items-center justify-between mb-2">
              <div className="pill">Custom range</div>
              {(value.start || draftStart || draftEnd) && (
                <button
                  onClick={clearCustom}
                  className="text-[11px] text-ink-dim hover:text-ink inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              )}
            </div>
            <div className="space-y-2">
              <div>
                <label className="text-[10px] text-ink-muted block mb-0.5 uppercase tracking-wider">From</label>
                <input
                  type="date"
                  value={draftStart}
                  onChange={(e) => setDraftStart(e.target.value)}
                  className="input w-full"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink-muted block mb-0.5 uppercase tracking-wider">To (exclusive)</label>
                <input
                  type="date"
                  value={draftEnd}
                  onChange={(e) => setDraftEnd(e.target.value)}
                  className="input w-full"
                />
              </div>
            </div>
            <div className="text-[11px] text-ink-muted mt-2">
              The end date is excluded — pick one day past your last day.
            </div>
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <button className="btn" onClick={() => setOpen(false)}>Close</button>
            <button
              className="btn-primary disabled:opacity-50"
              disabled={!draftStart || !draftEnd}
              onClick={applyCustom}
            >
              Apply range
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
