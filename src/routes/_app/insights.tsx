import { insightsQuery } from "@/hooks/use-insights";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { useRouter } from "@tanstack/react-router";
import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { InsightsList } from "@/components/insights/InsightsList";

export const Route = createFileRoute("/_app/insights")({
  head: () => pageMeta("Insights", "Answers you have saved."),
  loader: async ({ context }) => { await context.queryClient.ensureInfiniteQueryData(insightsQuery(context.profileUserId)); },
  pendingComponent: () => <LoadingState label="Loading insights…" />,
  errorComponent: LoadError,
  notFoundComponent: () => <p>This insight no longer exists.</p>,
  component: InsightsList,
});

function LoadError() { const router = useRouter(); return <ErrorState message="We couldn't load your insights. Please try again." onRetry={() => void router.invalidate()} />; }
