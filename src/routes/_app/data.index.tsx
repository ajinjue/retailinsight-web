import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link } from "@tanstack/react-router";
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
      <PageHeader title="Data" description="Upload and manage your sales datasets." actions={ready && !isGuest ? <UploadDialog /> : null} />
      {isGuest ? (
        <p className="mb-4 rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">
          Guests can explore the sample dataset.{" "}
          <Link to="/sign-up" className="font-medium text-teal hover:underline">Create a free account</Link> to upload your own data.
        </p>
      ) : null}
      <DatasetList userId={userId} isGuest={isGuest} />
    </>
  );
}
