import { Link } from "@tanstack/react-router";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSessionUser } from "@/hooks/use-session-user";
import { useSignOut } from "@/hooks/use-sign-out";
import { DatasetSwitcher } from "./DatasetSwitcher";
import { HeaderNavigation } from "./HeaderNavigation";
import { BrandIcon } from "./nav-items";

export function TopBar({ onOpenMenu, businessName }: { onOpenMenu: () => void; businessName: string | null }) {
  const user = useSessionUser();
  const signOut = useSignOut();
  const identity = user?.is_anonymous ? "Guest" : user?.email ?? "";
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <Link to="/" aria-label="RetailInsight AI home" className="flex shrink-0 items-center gap-2 font-semibold text-foreground">
          <BrandIcon className="h-5 w-5 text-teal" aria-hidden />
          <span>RetailInsight AI</span>
        </Link>
        <HeaderNavigation />
        <Button variant="ghost" size="icon" className="ml-auto lg:hidden" aria-label="Open navigation" onClick={onOpenMenu}>
          <Menu className="h-5 w-5" />
        </Button>
        <div className="flex w-full min-w-0 items-center justify-end gap-3 lg:ml-auto lg:w-auto lg:max-w-xs">
          <span title={identity} className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{identity}</span>
          <Button variant="outline" className="shrink-0" onClick={() => void signOut()}><LogOut className="h-4 w-4" />Sign out</Button>
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3 border-t border-border px-4 py-2 sm:px-6">
        <span title={businessName ?? undefined} className="min-w-0 truncate text-sm text-muted-foreground">{businessName ?? "Business profile not set"}</span>
        <div className="hidden min-w-0 sm:block"><DatasetSwitcher /></div>
      </div>
    </header>
  );
}
