import { PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { DatasetListItem } from "@/hooks/use-datasets";

interface Props {
  businessName: string | null;
  dataset: DatasetListItem | null;
  anchorDate: string | null;
  onOpenConversations: () => void;
}

export function AnalystHeader({ businessName, dataset, anchorDate, onOpenConversations }: Props) {
  return (
    <div className="border-b border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
        <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open conversations" onClick={onOpenConversations}><PanelLeft aria-hidden /></Button>
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <p className="truncate text-sm font-semibold text-foreground">{businessName ?? "Your business"}</p>
            <p className="truncate text-sm text-muted-foreground">{dataset?.name ?? "No dataset selected"}</p>
            {dataset?.version ? <Badge variant="outline">v{dataset.version.version_no}</Badge> : null}
          </div>
          {anchorDate ? <p className="mt-2 text-xs text-muted-foreground">Relative dates are measured from {anchorDate}</p> : null}
        </div>
      </div>
    </div>
  );
}
