import { Database } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActiveDataset } from "@/hooks/use-active-dataset";

export function DatasetSwitcher() {
  const { readyDatasets, activeDataset, loading, error, selectDataset } = useActiveDataset();
  const label = loading ? "Loading datasets…" : error ? "Datasets unavailable" : activeDataset?.name ?? "No ready dataset";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Database className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <Select value={activeDataset?.id ?? ""} onValueChange={selectDataset} disabled={loading || !!error || readyDatasets.length === 0}>
        <SelectTrigger aria-label="Active dataset" className="h-8 min-w-0 max-w-56 bg-background text-xs shadow-none">
          <SelectValue placeholder={label}>{label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {readyDatasets.map((dataset) => <SelectItem key={dataset.id} value={dataset.id}>{dataset.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
