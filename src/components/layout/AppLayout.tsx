import { useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { useBusinessProfile } from "@/hooks/use-business-profile";
import { BusinessProfileForm } from "@/components/business/BusinessProfileForm";
import { PageHeader } from "@/components/states/PageHeader";
import { Toaster } from "@/components/ui/sonner";
import { ActiveDatasetProvider } from "@/hooks/use-active-dataset";
import { AnalystControllerProvider } from "@/hooks/use-analyst-controller";

export function AppLayout({ children, userId }: { children: ReactNode; userId: string }) {
  const [open, setOpen] = useState(false);
  const { data: profile } = useBusinessProfile(userId);
  return (
    <ActiveDatasetProvider userId={userId}>
      <AnalystControllerProvider userId={userId}>
        <div className="flex min-h-screen flex-col bg-app-bg font-sans">
          <TopBar onOpenMenu={() => setOpen(true)} businessName={profile?.business_name ?? null} />
          <div className="flex min-w-0 flex-1">
            <aside className="sticky top-0 hidden h-screen w-60 shrink-0 md:block"><AppSidebar /></aside>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetContent side="left" className="w-64 border-0 p-0"><SheetTitle className="sr-only">Navigation</SheetTitle><AppSidebar onNavigate={() => setOpen(false)} /></SheetContent>
            </Sheet>
            <div className="flex min-w-0 flex-1 flex-col">
              <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
                {profile ? children : <><PageHeader title="Set up your business" description="Business Profile" /><BusinessProfileForm userId={userId} onDone={() => {}} /></>}
              </main>
            </div>
          </div>
          <Toaster />
        </div>
      </AnalystControllerProvider>
    </ActiveDatasetProvider>
  );
}
