import { createFileRoute } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/business-profile")({
  head: () => ({ meta: [{ title: "Business Profile — RetailInsight AI" }] }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Business Profile" description="Tell us about your business so answers fit your context." />
      <EmptyState icon={Building2} title="No business profile yet" message="The business profile form is coming soon." />
    </>
  );
}
