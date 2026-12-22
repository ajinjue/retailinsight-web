import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePrepareSuggestions } from "@/hooks/use-prepare";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { ApiErrorNotice } from "./ApiErrorNotice";
import { CleanDataLocked } from "./CleanDataLocked";
import { CleanDataSteps } from "./CleanDataSteps";

export type CleanAccess = "pending" | "guest" | "demo" | "owner";

interface Props {
  datasetId: string;
  datasetName: string;
  versionId: string;
  access: CleanAccess;
  highlight: number | null;
  emptyColumns: string[];
  dateColumns: string[];
}

function Loading({ slow }: { slow: boolean }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">Loading cleaning suggestions…</span>
      <Skeleton className="h-5 w-3/4" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" />
      {slow ? <p className="text-sm text-muted-foreground">Waking up the server…</p> : null}
    </div>
  );
}

export function CleanDataCard({ datasetId, datasetName, versionId, access, highlight, emptyColumns, dateColumns }: Props) {
  // Guests and the sample dataset never call the prepare endpoints.
  const q = usePrepareSuggestions(datasetId, versionId, access === "owner");
  const loading = access === "pending" || (access === "owner" && !q.data && !q.isError);
  const slow = useSlowFlag(loading);
  return (
    <section id="clean-data" aria-labelledby="clean-data-title" className="scroll-mt-20 rounded-lg border border-border bg-card p-4">
      <h2 id="clean-data-title" className="mb-3 text-sm font-semibold text-foreground">Clean data</h2>
      {access === "guest" || access === "demo" ? <CleanDataLocked guest={access === "guest"} />
        : loading ? <Loading slow={slow} />
        : !q.data ? <ApiErrorNotice error={q.error} action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
        : q.data.steps.length === 0 ? <p className="text-sm text-muted-foreground">Your data looks clean: no cleaning steps are suggested.</p>
        : <CleanDataSteps datasetId={datasetId} datasetName={datasetName} suggestions={q.data} refreshing={q.isFetching} highlight={highlight}
            emptyColumns={emptyColumns} dateColumns={dateColumns} />}
    </section>
  );
}
