import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePrepareSuggestions } from "@/hooks/use-prepare";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { ApiErrorNotice } from "./ApiErrorNotice";
import { CleanDataLocked } from "./CleanDataLocked";
import { CleanDataSteps } from "./CleanDataSteps";
import { EnrichDataSteps } from "./EnrichDataSteps";

export type CleanAccess = "pending" | "guest" | "demo" | "owner";

interface Props {
  datasetId: string;
  datasetName: string;
  versionId: string;
  access: CleanAccess;
  highlight: number | null;
  emptyColumns: string[];
  dateColumns: string[];
  locale: string;
  focusRequest?: number;
}

function Loading({ slow }: { slow: boolean }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">Loading cleaning suggestions…</span>
      <Skeleton className="h-5 w-3/4" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" />
      {slow ? <p className="text-sm text-muted-foreground">Waking up the server…</p> : null}
    </div>
  );
}

export function CleanDataCard({ datasetId, datasetName, versionId, access, highlight, emptyColumns, dateColumns, locale, focusRequest = 0 }: Props) {
  // Guests and the sample dataset never call the prepare endpoints.
  const q = usePrepareSuggestions(datasetId, versionId, access === "owner");
  const clean = useMemo(() => q.data ? { ...q.data, steps: q.data.steps.filter((step) => step.group === "clean") } : null, [q.data]);
  const enrich = useMemo(() => q.data ? { ...q.data, steps: q.data.steps.filter((step) => step.group === "enrich") } : null, [q.data]);
  const loading = access === "pending" || (access === "owner" && !q.data && !q.isError);
  const slow = useSlowFlag(loading);
  const locked = access === "guest" || access === "demo";
  const [tab, setTab] = useState("clean");
  useEffect(() => { if (highlight !== null) setTab("clean"); }, [highlight]);
  useEffect(() => {
    if (highlight !== null && tab === "clean") document.getElementById(`clean-step-${highlight}`)?.focus({ preventScroll: true });
  }, [highlight, tab]);
  useEffect(() => {
    if (focusRequest > 0 && !loading) {
      const card = document.getElementById("clean-data");
      card?.scrollIntoView?.({ block: "start" });
      card?.focus({ preventScroll: true });
      setTab("clean");
    }
  }, [focusRequest, loading]);
  return (
    <section tabIndex={-1} id="clean-data" aria-labelledby="clean-data-title" className="scroll-mt-20 rounded-lg border border-border bg-card p-4">
      {locked || loading || !clean || !enrich ? <h2 id="clean-data-title" className="mb-3 text-sm font-semibold text-foreground">Clean data</h2> : null}
      {locked ? <CleanDataLocked guest={access === "guest"} />
        : loading ? <Loading slow={slow} />
        : !clean || !enrich ? <ApiErrorNotice error={q.error} action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
        : <Tabs value={tab} onValueChange={setTab}>
          <TabsList aria-label="Data preparation">
            <TabsTrigger id="clean-data-title" value="clean">Clean data</TabsTrigger>
            <TabsTrigger value="enrich">Enrich data</TabsTrigger>
          </TabsList>
          <TabsContent value="clean" className="mt-4">
            {clean.steps.length === 0 ? <p className="text-sm text-muted-foreground">Your data looks clean: no cleaning steps are suggested.</p>
              : <CleanDataSteps datasetId={datasetId} datasetName={datasetName} suggestions={clean} refreshing={q.isFetching} highlight={highlight}
                emptyColumns={emptyColumns} dateColumns={dateColumns} locale={locale} />}
          </TabsContent>
          <TabsContent value="enrich" className="mt-4">
            {enrich.steps.length === 0 ? <p className="text-sm text-muted-foreground">Nothing to add: date parts and holiday features are already up to date.</p>
              : <EnrichDataSteps datasetId={datasetId} datasetName={datasetName} suggestions={enrich} refreshing={q.isFetching} locale={locale} />}
          </TabsContent>
        </Tabs>}
    </section>
  );
}
