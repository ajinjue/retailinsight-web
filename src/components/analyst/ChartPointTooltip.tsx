import type { ChartRow } from "@/lib/analyst-result";

interface ContentProps {
  row: ChartRow;
  valueTitle?: string | undefined;
  formatLabel?: ((value: string) => string) | undefined;
}

export function ChartPointTooltipContent({ row, formatLabel, valueTitle }: ContentProps) {
  return (
    <div className="max-w-64 space-y-1 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      {row.__name ? <p className="break-words font-medium text-foreground">{formatLabel ? formatLabel(row.__name) : row.__name}</p> : null}
      {valueTitle ? <p className="break-words text-muted-foreground">{valueTitle}</p> : null}
      <p className="whitespace-pre-wrap text-foreground">{row.__pointLabel ?? "—"}</p>
    </div>
  );
}

interface Props {
  valueTitle?: string | undefined;
  active?: boolean;
  payload?: { payload?: ChartRow }[];
  formatLabel?: ((value: string) => string) | undefined;
}

/** Direct content avoids the generic formatter dropping otherwise valid chart payloads. */
export function ChartPointTooltip({ active, payload, formatLabel, valueTitle }: Props) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return <ChartPointTooltipContent row={row} formatLabel={formatLabel} valueTitle={valueTitle} />;
}
