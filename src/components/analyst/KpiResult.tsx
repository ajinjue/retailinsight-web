import type { ResultDisplay } from "@/lib/api/client";

export function KpiResult({ kpi }: { kpi: NonNullable<ResultDisplay["kpi"]> }) {
  const comparisons = [
    ["Change", kpi.change], ["Percentage change", kpi.pct_change], ["Percent", kpi.percent],
    ["Period", kpi.period], ["Compared with", kpi.base_period],
  ].filter((item): item is [string, string] => typeof item[1] === "string" && item[1].length > 0);
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-5">
      <p className="text-3xl font-semibold tracking-tight text-foreground">{kpi.value}</p>
      {comparisons.length ? <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        {comparisons.map(([label, value]) => <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-foreground">{value}</dd>
        </div>)}
      </dl> : null}
    </div>
  );
}
