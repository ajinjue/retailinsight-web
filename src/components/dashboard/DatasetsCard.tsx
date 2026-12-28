import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { ownDatasets, useDatasets } from "@/hooks/use-datasets";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardSection } from "./DashboardSection";

export function DatasetsCard({ userId, locale, isGuest = false }: { userId: string; locale: string; isGuest?: boolean }) {
  const query = useDatasets();
  return (
    <DashboardSection title="Datasets" loadingLabel="Loading datasets…" query={query}>
      {(datasets) => {
        if (!datasets.length) return <DashboardEmpty message={isGuest ? "The demo isn't available right now. Please try again later." : "Upload a sales file to start exploring your data."} link={<Link to="/data">Go to Data</Link>} />;
        const own = ownDatasets(datasets, userId).length;
        const newest = [...datasets].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
        return (
          <>
            <p className="px-4 pt-3 text-sm text-muted-foreground">
              {isGuest ? "You're exploring the sample dataset." : own ? `You have ${formatRowCount(own, locale)} dataset${own === 1 ? "" : "s"}.` : "You have no datasets of your own yet."}
            </p>
            <ul className="divide-y divide-border">
              {newest.map((dataset) => {
                const rows = dataset.version?.row_count ?? null;
                return (
                  <li key={dataset.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <Link to="/data/$datasetId" params={{ datasetId: dataset.id }} search={{ tab: "overview" }} className="block truncate text-sm font-medium text-foreground hover:text-teal hover:underline">{dataset.name}</Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {dataset.version ? `Version ${dataset.version.version_no}` : "No version yet"} · {rows === null ? "—" : formatRowCount(rows, locale)} {rows === 1 ? "row" : "rows"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {dataset.is_demo ? <Badge className="bg-teal/10 text-teal hover:bg-teal/10">Demo</Badge> : null}
                      <Badge variant="outline">{dataset.status}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        );
      }}
    </DashboardSection>
  );
}
