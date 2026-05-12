import clsx from "clsx";

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
};

export default function Toggle<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-bg-hover border border-bg-border">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "px-2.5 py-1 text-xs rounded-md transition",
            value === o.value
              ? "bg-accent text-white shadow"
              : "text-ink-dim hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
