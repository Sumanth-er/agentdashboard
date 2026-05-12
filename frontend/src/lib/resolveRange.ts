import { DateValue } from "../components/DateFilter";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Resolves a DateValue to the actual [start, end) range that the backend will
 * query, plus a human-friendly label and the length in days. Used by both the
 * resolved-range pill in the header and the empty-state messaging.
 */
export function resolveRange(f: DateValue): { start: Date; end: Date; label: string; days: number } {
  if (f.start && f.end) {
    const start = new Date(`${f.start}T00:00:00`);
    const end = new Date(`${f.end}T00:00:00`);
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    return { start, end, label: `${f.start} → ${f.end}`, days };
  }
  if (f.month) {
    const start = new Date(f.year, f.month - 1, 1);
    const end = new Date(f.year, f.month, 1);
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    return { start, end, label: `${MONTHS[f.month - 1]} ${f.year}`, days };
  }
  const start = new Date(f.year, 0, 1);
  const end = new Date(f.year + 1, 0, 1);
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  return { start, end, label: `${f.year}`, days };
}

/** Presets used by DateFilter. Each returns a DateValue with start/end set. */
export const presets = {
  last7(): DateValue {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const end = new Date(today); end.setDate(end.getDate() + 1);
    const start = new Date(end); start.setDate(start.getDate() - 7);
    return { year: today.getFullYear(), start: toISO(start), end: toISO(end) };
  },
  last30(): DateValue {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const end = new Date(today); end.setDate(end.getDate() + 1);
    const start = new Date(end); start.setDate(start.getDate() - 30);
    return { year: today.getFullYear(), start: toISO(start), end: toISO(end) };
  },
  thisMonth(): DateValue {
    const today = new Date();
    return { year: today.getFullYear(), month: today.getMonth() + 1 };
  },
  lastMonth(): DateValue {
    const today = new Date();
    const m = today.getMonth(); // 0-11
    const year = m === 0 ? today.getFullYear() - 1 : today.getFullYear();
    const month = m === 0 ? 12 : m;
    return { year, month };
  },
};
