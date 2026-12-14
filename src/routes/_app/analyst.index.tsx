import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AnalystWorkspace } from "@/components/analyst/AnalystWorkspace";

export const Route = createFileRoute("/_app/analyst/")({
  head: () => pageMeta("AI Analyst", "Ask questions about your retail sales in RetailInsight AI."),
  component: Page,
});

function Page() {
  return <AnalystWorkspace conversationId={null} />;
}
