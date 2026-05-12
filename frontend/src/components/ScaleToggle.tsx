import Toggle from "./Toggle";

export type Scale = "linear" | "log";
type Props = { value: Scale; onChange: (v: Scale) => void };

export default function ScaleToggle({ value, onChange }: Props) {
  return (
    <Toggle
      options={[
        { value: "linear", label: "Linear" },
        { value: "log", label: "Log" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

/**
 * Recharts log scale needs a positive domain — zero values break it.
 * These helpers compute a safe domain and clamp zero data points to a small
 * floor when log is active, so charts don't disappear during spikes.
 */
export function scaleProps(scale: Scale) {
  if (scale === "log") {
    return {
      scale: "log" as const,
      domain: [0.001, "auto"] as [number, "auto"],
      allowDataOverflow: true as const,
    };
  }
  return {
    scale: "auto" as const,
    domain: [0, "auto"] as [number, "auto"],
    allowDataOverflow: false as const,
  };
}

export function safeForLog<T extends Record<string, any>>(
  rows: T[],
  fields: (keyof T)[],
  scale: Scale,
): T[] {
  if (scale !== "log") return rows;
  const floor = 0.001;
  return rows.map((r) => {
    const out: any = { ...r };
    for (const f of fields) {
      const v = Number(r[f] ?? 0);
      out[f] = v > 0 ? v : floor;
    }
    return out;
  });
}
