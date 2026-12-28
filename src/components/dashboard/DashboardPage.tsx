import { useQuery } from "@tanstack/react-query";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { BusinessProfileCard } from "./BusinessProfileCard";
import { DashboardHeader } from "./DashboardHeader";
import { DatasetsCard } from "./DatasetsCard";
import { GettingStarted } from "./GettingStarted";
import { RecentConversations } from "./RecentConversations";
import { DataStory } from "./DataStory";

export function DashboardPage({ userId, isGuest = false }: { userId: string; isGuest?: boolean }) {
  const locale = useQuery(businessProfileQuery(userId, isGuest)).data?.locale ?? "en-CA";
  return (
    <>
      <DashboardHeader isGuest={isGuest} userId={userId} />
      <GettingStarted isGuest={isGuest} userId={userId} />
      <DataStory userId={userId} locale={locale} isGuest={isGuest} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <BusinessProfileCard isGuest={isGuest} userId={userId} />
        <DatasetsCard userId={userId} locale={locale} isGuest={isGuest} />
        <div className="min-w-0 lg:col-span-2"><RecentConversations userId={userId} locale={locale} /></div>
      </div>
    </>
  );
}
