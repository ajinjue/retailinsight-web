import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { Database } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/data/")({
  head: () => pageMeta("Data", "Manage sales datasets in your RetailInsight AI workspace."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Data" description="Upload and manage your sales datasets." />
      <EmptyState icon={Database} title="No datasets yet" message="Dataset upload is coming soon." />
    </>
  );
}
