import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AnalystWorkspace } from "@/components/analyst/AnalystWorkspace";

export const Route = createFileRoute("/_app/analyst/$conversationId")({
  head: () => pageMeta("Conversation", "Review your retail sales analysis conversation."),
  component: Page,
});

function Page() {
  const { conversationId } = Route.useParams();
  return <AnalystWorkspace conversationId={conversationId} />;
}
