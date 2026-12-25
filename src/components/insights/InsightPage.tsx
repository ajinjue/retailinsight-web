import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useViewer } from "@/hooks/use-is-guest";
import { insightQuery, useInsightNames } from "@/hooks/use-insights";
import { readableInsight, savedDate } from "@/lib/insights";
import { AnswerCard } from "@/components/analyst/AnswerCard";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { InsightActions } from "./InsightActions";
export function InsightPage({ insightId }: { insightId: string }) {
  const { userId } = useViewer();
  const id = userId ?? "";
  const query = useQuery({ ...insightQuery(id, insightId), enabled: !!userId });
  const item = query.data;
  const answer = readableInsight(item?.answer_json);
  const versionId = answer?.result?.dataset_version_id ?? item?.version_id ?? null;
  const { datasets, version } = useInsightNames(id, item?.dataset_id ? [item.dataset_id] : [], versionId);
  const navigate = useNavigate();
  if (query.isPending) return <LoadingState label="Loading insight…" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!item) return <div className="space-y-4"><p>This insight no longer exists.</p><Button asChild variant="outline"><Link to="/insights">Back to Insights</Link></Button></div>;
  const conversationId = answer?.conversation_id ?? item.conversation_id;
  return <div className="mx-auto max-w-[900px] space-y-4">
    <Link to="/insights" className="text-sm text-teal hover:underline">← Back to Insights</Link>
    <h1 className="break-words text-2xl font-semibold text-foreground">{item.title}</h1>
    {item.note ? <p className="whitespace-pre-wrap break-words text-sm text-foreground">{item.note}</p> : null}
    <p className="text-sm text-muted-foreground">{datasets.data?.find(dataset => dataset.id === item.dataset_id)?.name ?? "Dataset"} · {version.isFetching ? "Loading version…" : version.data ? `Version ${version.data.version_no}` : "Version no longer available"} · Saved on {savedDate(item.created_at)}</p>
    {datasets.isError ? <ErrorState message={datasets.error.message} onRetry={() => void datasets.refetch()} /> : null}
    {version.isError ? <ErrorState message={version.error.message} onRetry={() => void version.refetch()} /> : null}
    <div className="flex flex-wrap items-center gap-3"><InsightActions item={item} userId={id} onGone={() => void navigate({ to: "/insights" })} />
      {item.analysis_run_id !== null && conversationId ? <Button asChild variant="outline" size="sm"><Link to="/analyst/$conversationId" params={{ conversationId }}>Open conversation</Link></Button> : <span className="text-sm text-muted-foreground">Conversation deleted</span>}
    </div>
    {answer ? <AnswerCard response={answer} readOnly exportRunId={item.analysis_run_id} onOption={() => undefined} /> : <p className="text-sm text-muted-foreground">This saved answer can't be shown.</p>}
  </div>;
}
