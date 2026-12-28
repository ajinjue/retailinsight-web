import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { UploadDialog } from "@/components/data/UploadDialog";
import { Button } from "@/components/ui/button";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { useDatasets } from "@/hooks/use-datasets";

export function DashboardHeader({ userId, isGuest }: { userId: string; isGuest?: boolean }) {
  const profile = useQuery(businessProfileQuery(userId, isGuest));
  const datasets = useDatasets();
  const name = profile.data?.business_name;
  const ready = datasets.data?.some((dataset) => dataset.status === "ready") ?? false;
  const reason = datasets.data ? "You can ask questions once a dataset is ready."
    : datasets.isError && !datasets.isFetching ? "We couldn't check whether a dataset is ready."
    : "Checking your datasets…";
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
      <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere]">
        {isGuest ? "Welcome to the demo" : `Welcome back${name ? `, ${name}` : ""}`}
      </h1>
      <div className="shrink-0">
        <div className="flex flex-wrap gap-3">
          {ready ? (
            <Button asChild className="bg-navy text-navy-foreground hover:bg-navy/90">
              <Link to="/analyst"><MessageSquare aria-hidden />Ask a question</Link>
            </Button>
          ) : (
            <Button disabled aria-describedby="ask-question-reason" className="bg-navy text-navy-foreground"><MessageSquare aria-hidden />Ask a question</Button>
          )}
          {isGuest === false ? <UploadDialog /> : null}
        </div>
        {ready ? null : <p id="ask-question-reason" className="mt-2 text-sm text-muted-foreground">{reason}</p>}
      </div>
    </div>
  );
}
