export const fmtMoney = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  if (v >= 1000) return `$${(v / 1000).toFixed(2)}k`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(4)}`;
};

export const fmtNumber = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return `${Math.round(v)}`;
};

export const fmtMs = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  if (v < 1) return `${(v * 1000).toFixed(0)} ms`;
  return `${v.toFixed(2)} s`;
};
