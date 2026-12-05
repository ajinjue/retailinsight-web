import { AlertTriangle, Info } from "lucide-react";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasetProfile } from "@/hooks/use-dataset-api";
import { TabError } from "./TabError";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-xl font-semibold text-foreground">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export function OverviewTab({ datasetId }: { datasetId: string }) {
  const q = useDatasetProfile(datasetId);
  if (q.isPending) return <LoadingState label="Loading profile…" />;
  if (q.isError) return <TabError error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data.profile;
  const dated = p.columns.filter((c) => c.date_range);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Rows" value={String(p.row_count)} />
        <Stat label="Columns" value={String(p.column_count)} />
        <Stat label="Duplicate rows" value={String(p.duplicate_rows)} sub={`${p.duplicate_pct}%`} />
        <Stat label="File type" value={p.source.file_type.toUpperCase()} />
        {dated.map((c) => (
          <Stat key={c.name} label={`Date range: ${c.name}`} value={`${c.date_range!.min} – ${c.date_range!.max}`} />
        ))}
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-foreground">Quality warnings</h2>
        {p.warnings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No quality warnings.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {p.warnings.map((w, i) => (
              <li key={i} className="flex gap-3 p-3 text-sm">
                {w.severity === "warning"
                  ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label="Warning" />
                  : <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-label="Info" />}
                <div className="min-w-0">
                  <p className="text-foreground">{w.message}</p>
                  {w.column || w.count != null ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {w.column ? `Column: ${w.column}` : ""}{w.column && w.count != null ? " · " : ""}{w.count != null ? `Count: ${w.count}` : ""}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
