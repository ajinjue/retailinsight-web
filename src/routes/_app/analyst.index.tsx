import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/analyst/")({
  head: () => pageMeta("AI Analyst", "Ask questions about your retail sales in RetailInsight AI."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="AI Analyst" description="Ask questions about your sales data." />
      <EmptyState icon={MessageSquare} title="No conversations yet" message="The AI Analyst becomes available once your data is connected." />
    </>
  );
}
