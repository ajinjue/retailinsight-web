import { PanelLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatasetVersionBadge } from "@/components/data/DatasetVersionBadge";
import type { DatasetListItem } from "@/hooks/use-datasets";

interface Props {
  businessName: string | null;
  dataset: DatasetListItem | null;
  anchorDate: string | null;
  listVisible: boolean;
  onToggleList: () => void;
  onOpenConversations: () => void;
}

export function AnalystHeader({ businessName, dataset, anchorDate, listVisible, onToggleList, onOpenConversations }: Props) {
  return (
    <div className="border-b border-border bg-card p-2 sm:p-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Open conversations" onClick={onOpenConversations}><PanelLeft aria-hidden /></Button>
        <Button variant="ghost" size="icon" className="hidden shrink-0 lg:inline-flex" aria-label={listVisible ? "Hide conversation list" : "Show conversation list"} aria-expanded={listVisible} onClick={onToggleList}>
          {listVisible ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
        </Button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="max-w-full truncate text-sm font-semibold text-foreground">{businessName ?? "Your business"}</p>
          <p className="min-w-0 truncate text-sm text-muted-foreground">{dataset?.name ?? "No dataset selected"}</p>
          {dataset ? <DatasetVersionBadge datasetId={dataset.id} /> : null}
          {anchorDate ? <p className="text-xs text-muted-foreground">Relative dates are measured from {anchorDate}</p> : null}
        </div>
      </div>
    </div>
  );
}
