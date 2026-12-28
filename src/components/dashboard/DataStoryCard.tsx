import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { storyInsightQuery, type StoryInsight } from "@/hooks/use-data-story";
import { readableInsight, savedDate } from "@/lib/insights";
import { hasDrawableChart, hasSingleChartRow, unitLabel } from "@/lib/analyst-result";
import { StoryKpi } from "./StoryKpi";
import { ResultChart } from "@/components/analyst/ResultChart";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { Button } from "@/components/ui/button";
import { StoryResultBoundary } from "./StoryResultBoundary";

interface Props {
  userId: string; datasetId: string; item: StoryInsight; locale: string;
  versions: { id: string; version_no: number }[] | undefined;
  currentVersionId: string | null | undefined;
  versionsFailed: boolean;
}
export function DataStoryCard({ userId, datasetId, item, locale, versions, currentVersionId, versionsFailed }: Props) {
  const query = useQuery(storyInsightQuery(userId, datasetId, item.id));
  const saved = query.data?.dataset_id === datasetId ? query.data : null;
  const answer = readableInsight(saved?.answer_json);
  const result = answer?.result;
  let drawable = false;
  let singleRow = false;
  let unit: string | null = null;
  let period: string | null = null;
  try {
    drawable = !!result && result.status === "ok" && hasDrawableChart(result);
    singleRow = !!result && result.status === "ok" && hasSingleChartRow(result);
    if ((drawable || singleRow) && result) { unit = unitLabel(result); period = result.display.date_range ?? null; }
  } catch { drawable = false; singleRow = false; /* Saved snapshots can be unreadable. */ }
  const versionId = result?.dataset_version_id ?? saved?.version_id ?? item.version_id;
  const version = versions?.find(value => value.id === versionId);
  const versionText = versionsFailed ? "Version could not be checked" : !versions ? "Loading version…"
    : version ? `Version ${version.version_no}` : "Version no longer available";
  const headline = answer?.answer?.headline ?? saved?.headline ?? item.headline;
  const kpi = drawable && result?.chart_spec.type === "kpi" ? result.display.kpi : null;
  const metadata = <div className="space-y-1 text-xs text-muted-foreground">
    {kpi?.period ?? period ? <p>{kpi?.period ?? period}</p> : null}
    {unit && !(kpi?.value.includes("%") && unit === "Unit: %") ? <p>{unit}</p> : null}
    <p>{versionText} · Saved on {savedDate(saved?.created_at ?? item.created_at, locale)}</p>
    {version && currentVersionId && version.id !== currentVersionId ? <p>From an older version</p> : null}
  </div>;
  const fallback = <div className="space-y-2"><p className="text-sm text-muted-foreground">This saved answer can't be drawn. Its saved takeaway is shown above.</p>
    <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry saved answer</Button></div>;
  return <article className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-4">
    <h4 className="break-words font-semibold text-foreground"><Link to="/insights/$insightId" params={{ insightId: item.id }} className="hover:text-teal hover:underline">{saved?.title ?? item.title}</Link></h4>
    {kpi ? <StoryResultBoundary key={query.dataUpdatedAt} fallback={fallback}><StoryKpi kpi={kpi} /></StoryResultBoundary> : null}
    {headline ? <p className="whitespace-pre-wrap break-words text-sm text-foreground">{headline}</p> : null}
    {kpi || singleRow ? metadata : <><p className="text-xs text-muted-foreground">{versionText} · Saved on {savedDate(saved?.created_at ?? item.created_at, locale)}</p>
      {version && currentVersionId && version.id !== currentVersionId ? <p className="text-xs text-muted-foreground">From an older version</p> : null}</>}
    {query.isPending ? <LoadingState label="Loading saved answer…" /> : query.isError ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      : drawable && answer && result ? !kpi ? <StoryResultBoundary key={query.dataUpdatedAt} fallback={fallback}>
        <ResultChart response={answer} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {unit ? <p>{unit}</p> : null}
          {period ? <p>{period}</p> : null}
        </div>
      </StoryResultBoundary> : null : singleRow ? null : fallback}
    {saved?.note ?? item.note ? <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{saved?.note ?? item.note}</p> : null}
  </article>;
}