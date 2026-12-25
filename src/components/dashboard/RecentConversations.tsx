import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { recentConversationsQuery } from "@/hooks/use-conversations";
import { savedDate } from "@/lib/insights";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardSection } from "./DashboardSection";

export function RecentConversations({ userId, locale }: { userId: string; locale: string }) {
  const query = useQuery(recentConversationsQuery(userId));
  return (
    <DashboardSection title="Recent conversations" loadingLabel="Loading conversations…" query={query}>
      {(conversations) => conversations.length ? (
        <ul className="divide-y divide-border">
          {conversations.map((conversation) => (
            <li key={conversation.id} className="px-4 py-3">
              <Link to="/analyst/$conversationId" params={{ conversationId: conversation.id }} className="line-clamp-2 text-sm font-medium text-foreground [overflow-wrap:anywhere] hover:text-teal hover:underline">{conversation.title}</Link>
              <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{conversation.dataset?.name ?? "Dataset"} · {savedDate(conversation.updated_at, locale)}</p>
            </li>
          ))}
        </ul>
      ) : <DashboardEmpty message="Questions you ask about your data will appear here." link={<Link to="/analyst">Go to AI Analyst</Link>} />}
    </DashboardSection>
  );
}
