import { ReactNode } from "react";

type Props = {
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function ChartCard({ title, subtitle, toolbar, children, className }: Props) {
  return (
    <div className={`card flex flex-col ${className ?? ""}`}>
      <div className="flex items-start justify-between px-5 pt-4 pb-2">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle && <div className="text-xs text-ink-dim mt-0.5">{subtitle}</div>}
        </div>
        {toolbar && <div>{toolbar}</div>}
      </div>
      <div className="px-2 pb-3 flex-1 min-h-0">{children}</div>
    </div>
  );
}
