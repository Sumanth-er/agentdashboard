import { Inbox } from "lucide-react";

type Props = {
  message?: string;
  hint?: string;
};

export default function EmptyState({
  message = "No data for this range",
  hint = "Try widening the date filter.",
}: Props) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center text-center px-4 py-6">
      <div className="w-9 h-9 rounded-full bg-bg-hover grid place-items-center mb-2">
        <Inbox className="w-4 h-4 text-ink-muted" />
      </div>
      <div className="text-sm text-ink-dim">{message}</div>
      {hint && <div className="text-xs text-ink-muted mt-1">{hint}</div>}
    </div>
  );
}
