import { Database } from "lucide-react";

// Datasets arrive from the backend in Phase 3; until then nothing is selectable.
export function DatasetSwitcher() {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-sm text-muted-foreground">
      <Database className="h-4 w-4 shrink-0" aria-hidden />
      <span className="truncate">No dataset selected</span>
    </div>
  );
}
