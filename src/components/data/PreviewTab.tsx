import { LoadingState } from "@/components/states/LoadingState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDatasetPreview } from "@/hooks/use-dataset-api";
import { TabError } from "./TabError";

export function PreviewTab({ datasetId }: { datasetId: string }) {
  const q = useDatasetPreview(datasetId);
  if (q.isPending) return <LoadingState label="Loading preview…" />;
  if (q.isError) return <TabError error={q.error} onRetry={() => void q.refetch()} />;
  const { columns, rows, row_count } = q.data;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">Showing the first {Math.min(rows.length, 50)} of {row_count} rows</p>
      <div className="rounded-lg border border-border bg-card">
        <Table scrollLabel="Dataset preview table">
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.name} className="whitespace-nowrap align-bottom">
                  <div className="font-semibold text-foreground">{c.name}</div>
                  <div className="text-[11px] font-normal text-muted-foreground">{c.inferred_type}</div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 50).map((r, i) => (
              <TableRow key={i}>
                {r.map((v, j) => (
                  <TableCell key={j} className={`whitespace-nowrap ${v === null ? "bg-muted" : ""}`}>{v === null ? "" : String(v)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
