import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { Lightbulb } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/insights")({
  head: () => pageMeta("Insights", "Review saved retail sales insights and reports."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Insights" description="Answers you have saved and exported." />
      <EmptyState icon={Lightbulb} title="No insights yet" message="Saved insights will appear here." />
    </>
  );
}
