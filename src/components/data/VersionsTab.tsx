import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasetVersions } from "@/hooks/use-datasets";

export function VersionsTab({ datasetId, currentVersionNo }: { datasetId: string; currentVersionNo: number | null }) {
  const q = useDatasetVersions(datasetId);
  if (q.isPending) return <LoadingState label="Loading versions…" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {q.data.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
            <span className="font-medium">v{v.version_no}</span>
            {v.version_no === currentVersionNo ? <Badge className="bg-teal/10 text-teal hover:bg-teal/10">Current</Badge> : null}
            <Badge variant="outline">{v.kind}</Badge>
            <Badge variant="outline">{v.status}</Badge>
            <span className="text-muted-foreground">{v.row_count ?? "—"} rows · {v.created_at.slice(0, 10)}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Cleaning and enrichment create new versions (coming later).</p>
    </div>
  );
}
