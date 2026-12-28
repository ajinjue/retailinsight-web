import { useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { AppSidebar } from "./AppSidebar";
import { GuestBanner } from "./GuestBanner";
import { TopBar } from "./TopBar";
import { useBusinessProfile } from "@/hooks/use-business-profile";
import { BusinessProfileForm } from "@/components/business/BusinessProfileForm";
import { PageHeader } from "@/components/states/PageHeader";
import { ErrorState } from "@/components/states/ErrorState";
import { DEMO_UNAVAILABLE_MESSAGE } from "@/lib/guest-session";
import { Toaster } from "@/components/ui/sonner";
import { ActiveDatasetProvider } from "@/hooks/use-active-dataset";
import { AnalystControllerProvider } from "@/hooks/use-analyst-controller";

export function AppLayout({ children, userId, isGuest = false }: { children: ReactNode; userId: string; isGuest?: boolean }) {
  const [open, setOpen] = useState(false);
  const { data: profile, refetch } = useBusinessProfile(userId, isGuest);
  const pathname = useLocation({ select: (location) => location.pathname });
  const analyst = pathname.startsWith("/analyst");
  const workspace = analyst && !!profile;
  return (
    <ActiveDatasetProvider userId={userId}>
      <AnalystControllerProvider userId={userId}>
        <div className={`flex flex-col bg-app-bg font-sans ${workspace ? "h-dvh overflow-hidden" : "min-h-screen"}`}>
          <TopBar onOpenMenu={() => setOpen(true)} businessName={profile?.business_name ?? null} />
          <GuestBanner key={userId} userId={userId} isGuest={isGuest} />
          <div className={`flex min-w-0 flex-1 ${workspace ? "min-h-0" : ""}`}>
            <aside className={`sticky top-0 hidden w-60 shrink-0 md:block ${workspace ? "h-full" : "h-screen"}`}><AppSidebar /></aside>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetContent side="left" className="w-64 border-0 p-0"><SheetTitle className="sr-only">Navigation</SheetTitle><AppSidebar onNavigate={() => setOpen(false)} /></SheetContent>
            </Sheet>
            <div className="flex min-w-0 flex-1 flex-col">
              <main className={workspace ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden p-2 sm:p-3" : "mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8"}>
                {analyst ? <h1 className="sr-only">AI Analyst</h1> : null}
                {profile ? children : isGuest ? <ErrorState message={DEMO_UNAVAILABLE_MESSAGE} retryLabel="Retry" onRetry={() => void refetch()} /> : <><PageHeader title="Set up your business" description="Business Profile" /><BusinessProfileForm userId={userId} onDone={() => {}} /></>}
              </main>
            </div>
          </div>
          <Toaster />
        </div>
      </AnalystControllerProvider>
    </ActiveDatasetProvider>
  );
}
