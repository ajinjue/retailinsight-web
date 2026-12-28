import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/dashboard/DashboardPage";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => pageMeta("Dashboard", "Your retail business overview, datasets, recent conversations and saved insights."),
  component: Page,
});

function Page() {
  const { profileUserId, isGuest } = Route.useRouteContext();
  return <DashboardPage userId={profileUserId} isGuest={isGuest} />;
}
