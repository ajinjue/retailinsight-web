import { Link } from "@tanstack/react-router";
import { Database } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasets } from "@/hooks/use-datasets";
import { DeleteDatasetButton } from "./DeleteDatasetButton";

export function DatasetList({ userId, isGuest }: { userId: string | null; isGuest: boolean }) {
  const q = useDatasets();
  if (q.isPending) return <LoadingState label="Loading datasets…" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyState icon={Database} title="No datasets yet" message={isGuest ? "The demo isn't available right now. Please try again later." : "Upload a sales file to get started."} />;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {q.data.map((d) => (
        <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
          <div className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link to="/data/$datasetId" params={{ datasetId: d.id }} search={{ tab: "overview" }} className="truncate font-medium text-foreground hover:text-teal hover:underline">
                {d.name}
              </Link>
              {d.is_demo ? <Badge className="bg-teal/10 text-teal hover:bg-teal/10">Sample</Badge> : null}
              <Badge variant="outline">{d.status}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {d.version?.row_count ?? "—"} rows · {d.version?.column_count ?? "—"} columns · added {d.created_at.slice(0, 10)}
            </p>
          </div>
          {!d.is_demo && !isGuest && d.user_id === userId ? <DeleteDatasetButton id={d.id} name={d.name} /> : <span />}
        </li>
      ))}
    </ul>
  );
}
