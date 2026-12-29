import { useEffect, useState } from "react";
import { setGuestPreference } from "@/lib/guest-session";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { PageHeader } from "@/components/states/PageHeader";
import { useDatasetRow } from "@/hooks/use-datasets";
import { useViewer } from "@/hooks/use-is-guest";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { ColumnsTab } from "./ColumnsTab";
import { DatasetNotFound } from "./DatasetNotFound";
import { DatasetVersionBadge } from "./DatasetVersionBadge";
import { OverviewTab } from "./OverviewTab";
import { PreviewTab } from "./PreviewTab";
import { VersionsTab } from "./VersionsTab";

export const DATASET_TABS = ["overview", "preview", "columns", "versions"] as const;
export type DatasetTab = (typeof DATASET_TABS)[number];

export function DatasetDetail({ datasetId, tab, onTab }: { datasetId: string; tab: DatasetTab; onTab: (t: DatasetTab) => void }) {
  const [cleanFocus, setCleanFocus] = useState(0);
  const q = useDatasetRow(datasetId);
  const { isGuest, ready, userId } = useViewer();
  useEffect(() => { if (isGuest && q.data) setGuestPreference("dataset-opened"); }, [isGuest, q.data]);
  const profile = useQuery({ ...businessProfileQuery(userId ?? "", isGuest), enabled: !!userId });
  if (q.isPending) return <LoadingState label="Loading dataset…" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  if (!q.data) return <DatasetNotFound />;
  const d = q.data;
  const readOnly = isGuest || d.is_demo;
  const access = !ready || (!isGuest && !d.is_demo && d.user_id !== userId) ? "pending" : isGuest ? "guest" : d.is_demo ? "demo" : "owner";
  return (
    <>
      <Link to="/data" className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-teal hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden />Back to Data
      </Link>
      <PageHeader title={d.name} description="Profile, preview, columns and versions."
        actions={<div className="flex flex-wrap gap-2">{d.is_demo ? <Badge className="bg-teal/10 text-teal hover:bg-teal/10">Sample</Badge> : null}
          <DatasetVersionBadge datasetId={datasetId} /></div>} />
      <Tabs value={tab} onValueChange={(v) => { setCleanFocus(0); onTab(v as DatasetTab); }}>
        <TabsList className="mb-4 w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="columns">Columns</TabsTrigger>
          <TabsTrigger value="versions">Versions</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OverviewTab datasetId={datasetId} datasetName={d.name} access={access} locale={profile.data?.locale ?? "en-CA"} focusClean={cleanFocus} /></TabsContent>
        <TabsContent value="preview"><PreviewTab datasetId={datasetId} /></TabsContent>
        <TabsContent value="columns"><ColumnsTab datasetId={datasetId} readOnly={readOnly || access !== "owner"} isGuest={isGuest} onClean={() => { setCleanFocus((n) => n + 1); onTab("overview"); }} /></TabsContent>
        <TabsContent value="versions"><VersionsTab datasetId={datasetId} currentVersionId={d.current_version_id ?? null} currentVersionNo={d.version?.version_no ?? null} access={access} locale={profile.data?.locale ?? "en-CA"} /></TabsContent>
      </Tabs>
    </>
  );
}
