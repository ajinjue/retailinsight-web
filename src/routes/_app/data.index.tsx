import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/states/PageHeader";
import { DatasetList } from "@/components/data/DatasetList";
import { UploadDialog } from "@/components/data/UploadDialog";
import { useViewer } from "@/hooks/use-is-guest";

export const Route = createFileRoute("/_app/data/")({
  head: () => pageMeta("Data", "Manage sales datasets in your RetailInsight AI workspace."),
  component: Page,
});

function Page() {
  const { userId, isGuest, ready } = useViewer();
  return (
    <>
      <PageHeader title="Data" description={isGuest ? "Explore the sample dataset." : "Upload and manage your sales datasets."} actions={ready && !isGuest ? <UploadDialog /> : null} />
      <DatasetList userId={userId} isGuest={isGuest} />
    </>
  );
}
