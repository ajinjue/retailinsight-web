import { Badge } from "@/components/ui/badge";
import { useDatasetProfile } from "@/hooks/use-dataset-api";

/** "Version 2 · updated", from the API's profile of the active version. Shows nothing until that is known. */
export function DatasetVersionBadge({ datasetId }: { datasetId: string }) {
  const versionNo = useDatasetProfile(datasetId).data?.version_no;
  if (typeof versionNo !== "number") return null;
  return <Badge variant="outline" className="shrink-0 whitespace-nowrap">Version {versionNo}{versionNo > 1 ? " · updated" : ""}</Badge>;
}
