import { createFileRoute } from "@tanstack/react-router";
import { BusinessProfilePage } from "@/components/business/BusinessProfilePage";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/_app/business-profile")({
  head: () => pageMeta("Business Profile", "View and edit your retail business details and regional preferences."),
  component: Page,
});

function Page() {
  const { profileUserId, isGuest } = Route.useRouteContext();
  return <BusinessProfilePage userId={profileUserId} isGuest={isGuest} />;
}
