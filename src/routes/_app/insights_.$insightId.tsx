import { insightQuery } from "@/hooks/use-insights";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { Link, useRouter } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/lib/page-meta";
import { InsightPage } from "@/components/insights/InsightPage";
export const Route = createFileRoute("/_app/insights_/$insightId")({
  head: () => pageMeta("Saved insight", "Review a saved retail sales answer."),
  loader: async ({ context, params }) => { await context.queryClient.ensureQueryData(insightQuery(context.profileUserId, params.insightId)); },
  pendingComponent: () => <LoadingState label="Loading insight…" />,
  errorComponent: LoadError,
  notFoundComponent: () => <div>This insight no longer exists. <Link to="/insights">Back to Insights</Link></div>,
  component: Page,
});
function Page() { const { insightId } = Route.useParams(); return <InsightPage insightId={insightId} />; }

function LoadError() { const router = useRouter(); return <ErrorState message="We couldn't load this insight. Please try again." onRetry={() => void router.invalidate()} />; }
