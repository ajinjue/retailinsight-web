import type { BusinessProfile } from "@/lib/business-profile";
import { locales } from "@/lib/business-options";

export function ProfileSummary({ profile }: { profile: BusinessProfile }) {
  const details = [
    ["Business name", profile.business_name], ["Business type", profile.business_type],
    ["Industry", profile.industry], ["Sales channels", profile.sales_channels.join(", ")],
    ["Country", profile.country], ["Province / state", profile.region],
    ["Currency", profile.currency], ["Number and date format", locales.find((v) => v.value === profile.locale)?.label ?? profile.locale],
    ["Time zone", profile.timezone], ["Product categories", profile.product_categories.join(", ")],
    ["Goals", profile.goals],
  ];
  return <dl className="grid max-w-3xl gap-x-8 sm:grid-cols-2">{details.map(([label, value]) => <div key={label} className={`min-w-0 border-b border-border py-4 ${label === "Goals" ? "sm:col-span-2" : ""}`}>
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="mt-1 whitespace-pre-wrap text-sm font-medium text-foreground [overflow-wrap:anywhere]">{value || "Not set"}</dd>
  </div>)}</dl>;
}
