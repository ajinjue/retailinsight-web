import type { OutlierView } from "@/lib/analyst-outlier";

export function OutlierLegend({ view, hasUnusual }: { view: OutlierView; hasUnusual: boolean }) {
  return (
    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
      {view.focus ? <ul aria-label="Chart legend" className="space-y-1">
        <li className="flex items-start gap-2">
          <span aria-hidden className="mt-0.5 inline-flex h-3.5 w-5 shrink-0 items-center justify-center rounded-sm bg-chart-2/15"><span className="size-2 rounded-full bg-chart-2" /></span>
          <span className="min-w-0 break-words">Period you asked about{view.askedText ? `: ${view.askedText}` : ""}</span>
        </li>
        <li className="flex items-start gap-2">
          <span aria-hidden className="mt-0.5 inline-flex h-3.5 w-5 shrink-0 items-center justify-center"><span className="size-2 rounded-full border-[1.5px] border-muted-foreground" /></span>
          <span className="min-w-0 break-words">Earlier {view.unitPlural} used for comparison{view.baselineText ? `: ${view.baselineText}` : ""}</span>
        </li>
      </ul> : null}
      {hasUnusual ? <p>Outliers are marked with diamonds.</p> : null}
    </div>
  );
}
