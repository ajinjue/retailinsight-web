import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

const HEADER_LINKS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/data", label: "Data" },
  { to: "/business-profile", label: "Business profile" },
] as const;

export function HeaderNavigation() {
  return (
    <nav aria-label="Header" className="hidden items-center gap-1 lg:flex">
      {HEADER_LINKS.map(({ to, label }) => (
        <Button key={to} variant="ghost" asChild>
          <Link to={to} className="text-muted-foreground"
            activeProps={{ className: "bg-teal/10 text-teal font-semibold", "aria-current": "page" }}>
            {label}
          </Link>
        </Button>
      ))}
    </nav>
  );
}