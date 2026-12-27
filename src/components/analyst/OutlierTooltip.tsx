import type { ChartRow } from "@/lib/analyst-result";

interface Props {
  valueTitle?: string | undefined;
  active?: boolean;
  payload?: { payload?: ChartRow }[];
  formatDate: (value: unknown) => string;
}

export function OutlierTooltip({ active, payload, formatDate, valueTitle }: Props) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="max-w-64 space-y-1 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      {row.__name ? <p className="font-medium text-foreground">{formatDate(row.__name)}</p> : null}
      {valueTitle ? <p className="break-words text-muted-foreground">{valueTitle}</p> : null}
      <p className="whitespace-pre-wrap text-foreground">{row.__pointLabel ?? "—"}</p>
      {row.__unusual ? <p className="font-medium text-destructive">{row.__unusual === "high" ? "Unusually high" : row.__unusual === "low" ? "Unusually low" : "Unusual value"}</p> : null}
    </div>
  );
}
