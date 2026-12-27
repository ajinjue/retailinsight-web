import { useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { ChartPointTooltipContent } from "./ChartPointTooltip";
import type { ChartRow } from "@/lib/analyst-result";

interface Props {
  rows: ChartRow[];
  valueTitle?: string | undefined;
  formatLabel?: ((value: string) => string) | undefined;
  children: ReactNode;
}

/** Recharts keyboard navigation is horizontal-only, so line and vertical bar charts share this path. */
export function KeyboardChartTooltip({ rows, formatLabel, valueTitle, children }: Props) {
  const [index, setIndex] = useState<number | null>(null);
  const row = index === null ? undefined : rows[index];

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!rows.length) return;
    const current = index ?? 0;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? Math.min(current + 1, rows.length - 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? Math.max(current - 1, 0)
      : event.key === "Home" ? 0
      : event.key === "End" ? rows.length - 1
      : event.key === "Escape" ? null
      : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setIndex(next);
  };

  const blur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIndex(null);
  };

  return (
    <div className="relative" onFocus={() => setIndex((current) => current ?? 0)} onBlur={blur} onKeyDown={navigate} onMouseMove={() => setIndex(null)} onMouseLeave={() => setIndex(null)}>
      {children}
      {row ? <div className="pointer-events-none absolute left-2 top-2 z-10" role="status">
        <ChartPointTooltipContent row={row} formatLabel={formatLabel} valueTitle={valueTitle} />
      </div> : null}
    </div>
  );
}
