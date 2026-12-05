import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { DATASET_TABS, DatasetDetail, type DatasetTab } from "@/components/data/DatasetDetail";

export const Route = createFileRoute("/_app/data/$datasetId")({
  validateSearch: (search: Record<string, unknown>): { tab: DatasetTab } => {
    const t = search["tab"];
    return { tab: (DATASET_TABS as readonly unknown[]).includes(t) ? (t as DatasetTab) : "overview" };
  },
  head: () => pageMeta("Dataset", "Review the profile and preparation of your retail sales dataset."),
  component: Page,
});

function Page() {
  const { datasetId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <DatasetDetail datasetId={datasetId} tab={tab} onTab={(t) => void navigate({ to: ".", search: { tab: t }, replace: true })} />;
}
