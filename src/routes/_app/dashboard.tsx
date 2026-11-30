import { createFileRoute } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — RetailInsight AI" }] }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Dashboard" description="An overview of your business and active dataset." />
      <EmptyState icon={LayoutDashboard} title="Nothing to show yet" message="Your dashboard will fill in once you upload a dataset." />
    </>
  );
}
