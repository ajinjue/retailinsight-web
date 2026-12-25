import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Lightbulb, Pin } from "lucide-react";
import { useInsights, useInsightNames } from "@/hooks/use-insights";
import { useViewer } from "@/hooks/use-is-guest";
import { savedDate } from "@/lib/insights";
import { PageHeader } from "@/components/states/PageHeader";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { EmptyState } from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
import { InsightActions } from "./InsightActions";
export function InsightsList() {
  const { userId } = useViewer();
  const id = userId ?? "";
  const query = useInsights(id);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const rows = (query.data?.pages.flat() ?? []).filter(row => !gone.has(row.id));
  const { datasets } = useInsightNames(id, rows.flatMap(row => row.dataset_id ? [row.dataset_id] : []));
  return <>
    <PageHeader title="Insights" description="Answers you have saved." />
    {query.isPending ? <LoadingState label="Loading insights…" /> : query.isError && !query.data ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} /> : !rows.length ?
      <EmptyState icon={Lightbulb} title="No saved insights yet" message="No saved insights yet. Save an answer from a conversation to keep it here." action={<Button asChild variant="outline"><Link to="/analyst">Go to AI Analyst</Link></Button>} /> :
      <div className="space-y-3">{rows.map(item => <article key={item.id} className="rounded-lg border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0"><div className="flex items-start gap-2"><Link to="/insights/$insightId" params={{ insightId: item.id }} className="break-words font-semibold text-foreground hover:text-teal">{item.title}</Link>{item.pinned ? <Pin aria-label="Pinned" className="h-4 w-4 shrink-0 text-teal" /> : null}</div>
            {item.headline && item.headline !== item.title ? <p className="mt-1 truncate text-sm text-muted-foreground">{item.headline}</p> : null}
            {item.note ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">{item.note}</p> : null}
            <p className="mt-2 text-xs text-muted-foreground">{datasets.data?.find(dataset => dataset.id === item.dataset_id)?.name ?? "Dataset"} · {savedDate(item.created_at)}</p>
          </div><InsightActions item={item} userId={id} onGone={() => setGone(old => new Set([...old, item.id]))} />
        </div>
      </article>)}
      {query.hasNextPage ? <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "Loading…" : "Show more"}</Button> : null}
      </div>}
    {query.isError && query.data ? <ErrorState message={query.error.message} onRetry={() => void query.fetchNextPage()} /> : null}
    {datasets.isError ? <ErrorState message={datasets.error.message} onRetry={() => void datasets.refetch()} /> : null}
  </>;
}
