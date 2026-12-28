import { useEffect, useState } from "react";
import { guestPreference } from "@/lib/guest-session";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react";
import { ErrorState } from "@/components/states/ErrorState";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { ownDatasets, useDatasets } from "@/hooks/use-datasets";
import { questionAskedQuery } from "@/hooks/use-question-asked";

export function GettingStarted({ userId, isGuest = false }: { userId: string; isGuest?: boolean }) {
  const [explored, setExplored] = useState(false);
  useEffect(() => { setExplored(guestPreference("dataset-opened")); }, [userId]);
  const profile = useQuery(businessProfileQuery(userId, isGuest));
  const datasets = useDatasets();
  const asked = useQuery(questionAskedQuery(userId));
  const missing = [profile, datasets, asked].filter((query) => query.data === undefined);
  // Wait for every check, so established users never see this block flash.
  if (missing.some((query) => query.isFetching || query.isPending)) return null;

  const demo = datasets.data?.find((dataset) => dataset.is_demo);
  const steps = isGuest ? [
    { done: explored, link: demo ? <Link to="/data/$datasetId" params={{ datasetId: demo.id }} search={{ tab: "overview" }}>Explore the sample dataset</Link> : <Link to="/data">Explore the sample dataset</Link> },
    { done: asked.data === true, link: <Link to="/analyst">Ask your first question</Link> },
  ] : [
    { done: !!profile.data, link: <Link to="/business-profile">Add your business profile</Link> },
    { done: ownDatasets(datasets.data ?? [], userId).length > 0, link: <Link to="/data">Upload a dataset</Link> },
    { done: asked.data === true, link: <Link to="/analyst">Ask your first question</Link> },
  ];
  if (!missing.length && steps.every((step) => step.done)) return null;
  return (
    <section aria-labelledby="getting-started" className="mb-6 rounded-lg border border-border bg-card p-4">
      <h2 id="getting-started" className="mb-3 text-base font-semibold text-foreground">Getting started</h2>
      {missing.length ? (
        <ErrorState message="We couldn't check your progress. Please try again." onRetry={() => missing.forEach((query) => void query.refetch())} />
      ) : (
        <ol className="grid gap-3 text-sm lg:grid-cols-3">
          {steps.map((step, index) => (
            <li key={index} className="flex items-center gap-2">
              {step.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-teal" aria-hidden /> : <Circle className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />}
              <span className={`[&_a:hover]:underline ${step.done ? "text-muted-foreground" : "font-medium text-teal"}`}>
                {step.link}<span className="sr-only">{step.done ? " (done)" : " (to do)"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
