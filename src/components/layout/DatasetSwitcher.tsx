import { Database } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useParams } from "@tanstack/react-router";
import { useActiveDataset } from "@/hooks/use-active-dataset";
import { useAnalystController } from "@/hooks/use-analyst-controller";

export function DatasetSwitcher() {
  const { readyDatasets, activeDataset, loading, error, selectDataset } = useActiveDataset();
  const { sending, newConversation } = useAnalystController();
  const conversationId = useParams({ strict: false }).conversationId;
  const change = (datasetId: string) => {
    if (sending || datasetId === activeDataset?.id) return;
    selectDataset(datasetId);
    // A conversation stays on its own dataset; a new choice starts a fresh one.
    if (conversationId) newConversation();
  };
  const label = loading ? "Loading datasets…" : error ? "Datasets unavailable" : activeDataset?.name ?? "No ready dataset";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Database className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <Select value={activeDataset?.id ?? ""} onValueChange={change} disabled={sending || loading || !!error || readyDatasets.length === 0}>
        <SelectTrigger aria-label="Active dataset" className="h-11 min-w-0 flex-1 bg-background text-xs shadow-none sm:h-8 [&>span]:min-w-0 [&>span]:truncate [&>svg]:shrink-0">
          <SelectValue placeholder={label}><span className="block truncate">{label}</span></SelectValue>
        </SelectTrigger>
        <SelectContent>
          {readyDatasets.map((dataset) => <SelectItem key={dataset.id} value={dataset.id}>{dataset.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
