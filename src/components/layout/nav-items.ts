import { BarChart3, Building2, Database, LayoutDashboard, Lightbulb, MessageSquare, Settings } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/data", label: "Data", icon: Database },
  { to: "/analyst", label: "AI Analyst", icon: MessageSquare },
  { to: "/insights", label: "Insights", icon: Lightbulb },
  { to: "/business-profile", label: "Business Profile", icon: Building2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export const BrandIcon = BarChart3;
