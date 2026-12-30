import { Link } from "@tanstack/react-router";
import { BrandIcon, NAV_ITEMS } from "./nav-items";

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex h-full flex-col bg-navy text-navy-foreground">
      <Link to="/" aria-label="RetailInsight AI home" onClick={onNavigate} className="flex h-14 items-center gap-2 border-b border-navy-foreground/10 px-5">
        <BrandIcon className="h-5 w-5 text-navy-foreground" aria-hidden />
        <span className="font-semibold">RetailInsight AI</span>
      </Link>
      <ul className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-navy-foreground/75 transition-colors hover:bg-white/5 hover:text-navy-foreground"
              activeProps={{ className: "bg-white/10 !text-navy-foreground font-medium" }}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
