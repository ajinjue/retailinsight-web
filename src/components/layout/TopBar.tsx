import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountMenu } from "./AccountMenu";
import { DatasetSwitcher } from "./DatasetSwitcher";

export function TopBar({ onOpenMenu, businessName }: { onOpenMenu: () => void; businessName: string | null }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background px-4">
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={onOpenMenu}>
        <Menu className="h-5 w-5" />
      </Button>
      <span className="hidden font-semibold text-foreground sm:block md:hidden">RetailInsight AI</span>
      <div className="min-w-0 flex-1 items-center gap-3">
        <span title={businessName ?? undefined} className="block truncate text-sm text-muted-foreground">{businessName ?? "Business profile not set"}</span>
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <div className="hidden min-w-0 sm:block"><DatasetSwitcher /></div>
        <AccountMenu />
      </div>
    </header>
  );
}
