import { ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartRow } from "@/lib/analyst-result";

export function ChartPointTooltip() {
  return (
    <ChartTooltip
      content={<ChartTooltipContent
        hideLabel
        formatter={(_value, _name, item) => {
          const row = item.payload as ChartRow;
          return (
            <div className="max-w-64 space-y-1">
              {row.__name ? <p className="break-words font-medium text-foreground">{row.__name}</p> : null}
              <p className="whitespace-pre-wrap text-foreground">{row.__pointLabel ?? "—"}</p>
            </div>
          );
        }}
      />}
    />
  );
}
