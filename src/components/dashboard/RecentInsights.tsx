import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pin } from "lucide-react";
import { recentInsightsQuery } from "@/hooks/use-insights";
import { savedDate } from "@/lib/insights";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardSection } from "./DashboardSection";

export function RecentInsights({ userId, locale }: { userId: string; locale: string }) {
  const query = useQuery(recentInsightsQuery(userId));
  return (
    <DashboardSection title="Recent insights" loadingLabel="Loading insights…" query={query}
      action={query.data?.length ? <Link to="/insights" aria-label="View all insights" className="text-sm font-medium text-teal hover:underline">View all</Link> : null}>
      {(insights) => insights.length ? (
        <ul className="divide-y divide-border">
          {insights.map((insight) => (
            <li key={insight.id} className="px-4 py-3">
              <div className="flex items-start gap-2">
                <Link to="/insights/$insightId" params={{ insightId: insight.id }} className="line-clamp-2 min-w-0 text-sm font-medium text-foreground [overflow-wrap:anywhere] hover:text-teal hover:underline">{insight.title}</Link>
                {insight.pinned ? <Pin aria-label="Pinned" className="h-4 w-4 shrink-0 text-teal" /> : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{savedDate(insight.created_at, locale)}</p>
            </li>
          ))}
        </ul>
      ) : <DashboardEmpty message="Save an answer from a conversation to keep it here." link={<Link to="/analyst">Go to AI Analyst</Link>} />}
    </DashboardSection>
  );
}
