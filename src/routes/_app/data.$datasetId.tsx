import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { Database } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/data/$datasetId")({
  head: () => pageMeta("Dataset", "Review the profile and preparation of your retail sales dataset."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Dataset" description="Profile, columns, cleaning and enrichment." />
      <EmptyState icon={Database} title="Dataset details are coming soon" message="This page will show your dataset once uploads are available." />
    </>
  );
}
