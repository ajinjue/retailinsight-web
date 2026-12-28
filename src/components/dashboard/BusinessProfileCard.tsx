import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardSection } from "./DashboardSection";

export function BusinessProfileCard({ userId, isGuest = false }: { userId: string; isGuest?: boolean }) {
  const query = useQuery(businessProfileQuery(userId, isGuest));
  return (
    <DashboardSection title="Business profile" loadingLabel="Loading business profile…" query={query}
      action={query.data && !isGuest ? <Link to="/business-profile" aria-label="Edit business profile" className="text-sm font-medium text-teal hover:underline">Edit</Link> : null}>
      {(profile) => {
        if (!profile) return <DashboardEmpty message="Your business details set your region, currency and date format." link={<Link to="/business-profile">Add your business details</Link>} />;
        const details = [
          ["Name", profile.business_name],
          ["Type", profile.business_type],
          ["Location", [profile.region, profile.country].filter(Boolean).join(", ")],
          ["Currency", profile.currency],
          ["Time zone", profile.timezone],
        ];
        return (
          <dl className="divide-y divide-border px-4 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium text-foreground [overflow-wrap:anywhere]">{value || "Not set"}</dd>
              </div>
            ))}
          </dl>
        );
      }}
    </DashboardSection>
  );
}
