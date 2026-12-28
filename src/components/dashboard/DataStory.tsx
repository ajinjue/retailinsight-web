import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useActiveDataset } from "@/hooks/use-active-dataset";
import { chooseStoryInsights, dataStoryQuery, sortStoryInsights, storyPart, storyVersionsQuery } from "@/hooks/use-data-story";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { DataStoryCard } from "./DataStoryCard";
import { OtherStoryCard } from "./OtherStoryCard";

const PARTS = ["Key numbers", "What changed over time", "What drives the results", "Worth a closer look", "Other saved answers"];
export function DataStory({ userId, locale, isGuest = false }: { userId: string; locale: string; isGuest?: boolean }) {
  const active = useActiveDataset();
  const dataset = active.activeDataset;
  const query = useQuery(dataStoryQuery(userId, dataset?.id ?? ""));
  const versions = useQuery(storyVersionsQuery(userId, dataset?.id ?? ""));
  const chosen = chooseStoryInsights(query.data ?? []);
  return <section aria-labelledby="data-story-title" className="mb-6 min-w-0 space-y-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
      <div className="min-w-0"><h2 id="data-story-title" className="text-xl font-semibold text-foreground">Your data story</h2>
        <p className="mt-1 break-words text-sm text-muted-foreground">{dataset ? `${dataset.name} · Built from your saved insights` : "Built from your saved insights"}</p></div>
      <Link to="/insights" aria-label="View all insights" className="text-sm font-medium text-teal hover:underline">View all</Link>
    </div>
    {active.loading ? <LoadingState label="Loading datasets…" /> : active.error ? <ErrorState message={active.error.message} onRetry={active.retry} />
      : !dataset ? <div className="rounded-lg border border-border bg-card p-4 text-sm"><p>{isGuest ? "The demo isn't available right now. Please try again later." : "Choose a dataset at the top of the page or upload one to build your data story."}</p><Link to="/data" className="mt-2 inline-block text-teal hover:underline">Go to Data</Link></div>
      : query.isPending ? <LoadingState label="Loading your data story…" /> : query.isError ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      : !query.data?.length ? <div className="rounded-lg border border-border bg-card p-4 text-sm"><p>Save answers from AI Analyst to build your data story.</p>
        {active.readyDatasets.some(value => value.id !== dataset.id) ? <p className="mt-2">Or choose another dataset at the top of the page.</p> : null}
        <Link to="/analyst" className="mt-2 inline-block text-teal hover:underline">Go to AI Analyst</Link></div>
      : !chosen.length ? <div className="rounded-lg border border-border bg-card p-4 text-sm"><p>Your saved insights for this dataset can't be shown here.</p>
        <Link to="/insights" className="mt-2 inline-block text-teal hover:underline">Go to Insights</Link></div>
      : <>
        {versions.isError ? <ErrorState message={versions.error.message} onRetry={() => void versions.refetch()} /> : null}
        {PARTS.map(part => {
          const items = sortStoryInsights(chosen.filter(item => storyPart(item) === part), part);
          if (!items.length) return null;
          return <div key={part} className="space-y-3"><h3 className="text-base font-semibold text-foreground">{part}</h3>
            <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${part === "Key numbers" ? ({ 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 xl:grid-cols-3", 4: "sm:grid-cols-2 xl:grid-cols-4" }[items.length] ?? "") : items.length > 1 ? "lg:grid-cols-2" : ""}`}>
              {items.map(item => part === "Other saved answers" ? <OtherStoryCard key={`${dataset.id}:${item.id}`} item={item} locale={locale}
                versions={versions.data?.versions} currentVersionId={versions.data?.currentVersionId} versionsFailed={versions.isError} />
                : <DataStoryCard key={`${dataset.id}:${item.id}`} userId={userId} datasetId={dataset.id} item={item} locale={locale}
                  versions={versions.data?.versions} currentVersionId={versions.data?.currentVersionId} versionsFailed={versions.isError} />)}
            </div>
          </div>;
        })}
      </>}
  </section>;
}