import { useQuery } from "@tanstack/react-query";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { BusinessProfileCard } from "./BusinessProfileCard";
import { DashboardHeader } from "./DashboardHeader";
import { DatasetsCard } from "./DatasetsCard";
import { GettingStarted } from "./GettingStarted";
import { RecentConversations } from "./RecentConversations";
import { RecentInsights } from "./RecentInsights";

export function DashboardPage({ userId }: { userId: string }) {
  const locale = useQuery(businessProfileQuery(userId)).data?.locale ?? "en-CA";
  return (
    <>
      <DashboardHeader userId={userId} />
      <GettingStarted userId={userId} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <BusinessProfileCard userId={userId} />
        <DatasetsCard userId={userId} locale={locale} />
        <RecentConversations userId={userId} locale={locale} />
        <RecentInsights userId={userId} locale={locale} />
      </div>
    </>
  );
}
