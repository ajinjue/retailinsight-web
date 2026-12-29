import { useEffect, useRef, useState } from "react";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasetProfile } from "@/hooks/use-dataset-api";
import { usePrepareSuggestions } from "@/hooks/use-prepare";
import { warningStepIndex } from "@/lib/prepare";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { CleanDataCard, type CleanAccess } from "./CleanDataCard";
import { QualityWarningList } from "./QualityWarningList";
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

export function OverviewTab({ datasetId, datasetName, access, locale, focusClean = 0 }: { datasetId: string; datasetName: string; access: CleanAccess; locale: string; focusClean?: number }) {
  const q = useDatasetProfile(datasetId);
  const suggestions = usePrepareSuggestions(datasetId, q.data?.version_id, access === "owner");
  const [highlight, setHighlight] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (q.isPending) return <LoadingState label="Loading profile…" />;
  if (q.isError) return <TabError error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data.profile;
  const dated = p.columns.filter((c) => c.date_range);
  const steps = suggestions.data?.steps.filter((step) => step.group === "clean") ?? [];
  const derived = new Set((q.data.columns ?? []).filter((column) => column.is_derived).map((column) => column.column_name));
  /** Scrolls to the Clean data card and highlights the matching step for two seconds. */
  const fix = (index: number) => {
    setHighlight(index);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHighlight(null), 2000);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("clean-data")?.scrollIntoView?.({ behavior: calm ? "auto" : "smooth", block: "start" });
  };
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Rows" value={formatRowCount(p.row_count, locale)} />
        <Stat label="Columns" value={String(p.column_count)} />
        <Stat label="Duplicate rows" value={formatRowCount(p.duplicate_rows, locale)} sub={`${p.duplicate_pct}%`} />
        <Stat label="File type" value={p.source.file_type.toUpperCase()} />
        {dated.map((c) => (
          <Stat key={c.name} label={`Date range: ${c.name}`} value={`${c.date_range!.min} – ${c.date_range!.max}`} />
        ))}
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-foreground">Quality warnings</h2>
        <QualityWarningList warnings={p.warnings} fixIndex={(w) => warningStepIndex(w, steps)} onFix={fix} />
      </section>
      <CleanDataCard datasetId={datasetId} datasetName={datasetName} versionId={q.data.version_id} access={access} highlight={highlight} locale={locale} focusRequest={focusClean}
        emptyColumns={p.columns.filter((c) => c.null_count > 0 && !derived.has(c.name)).map((c) => c.name)}
        dateColumns={p.columns.filter((c) => (c.inferred_type === "date" || c.inferred_type === "datetime") && !derived.has(c.name)).map((c) => c.name)} />
    </div>
  );
}
