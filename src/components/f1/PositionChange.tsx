import { ChevronDown, ChevronUp, Minus } from "lucide-react";

export function PositionChange({ change }: { change: number | null }) {
  if (change === null) return <span className="text-dim">–</span>;
  if (change === 0)
    return (
      <span className="inline-flex items-center text-dim" aria-label="No change">
        <Minus className="size-3.5" />
      </span>
    );
  const up = change > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular ${up ? "text-up" : "text-down"}`}
      aria-label={`${up ? "Up" : "Down"} ${Math.abs(change)} place${Math.abs(change) > 1 ? "s" : ""}`}
    >
      {up ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      {Math.abs(change)}
    </span>
  );
}
