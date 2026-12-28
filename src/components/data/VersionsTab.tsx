import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasetVersions } from "@/hooks/use-datasets";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { usePrepareBusy } from "@/hooks/use-prepare";
import { useSwitchVersion, type VersionSwitch } from "@/hooks/use-switch-version";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import type { CleanAccess } from "./CleanDataCard";
import { SwitchVersionDialog } from "./SwitchVersionDialog";
import { ApiErrorNotice } from "./ApiErrorNotice";

function formatColumnCount(count: number | null | undefined, locale: string): string {
  if (count == null) return "—";
  return `${formatRowCount(count, locale)} ${count === 1 ? "column" : "columns"}`;
}

export function VersionsTab({ datasetId, currentVersionNo, currentVersionId = null, access = "pending", locale }: {
  datasetId: string; currentVersionNo: number | null; currentVersionId?: string | null; access?: CleanAccess; locale: string;
}) {
  const q = useDatasetVersions(datasetId);
  const switching = useSwitchVersion(datasetId);
  const busy = usePrepareBusy(datasetId);
  const slow = useSlowFlag(switching.isPending);
  const [selection, setSelection] = useState<VersionSwitch | null>(null);
  const submitted = useRef(false);
  const disabled = busy || switching.isPending || q.isFetching;
  const confirm = () => {
    if (!selection || disabled || submitted.current) return;
    submitted.current = true;
    setSelection(null);
    switching.mutate(selection, { onSettled: () => { submitted.current = false; } });
  };
  if (q.isPending) return <LoadingState label="Loading versions…" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {q.data.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
            <span className="font-medium">v{v.version_no}</span>
            {v.version_no === currentVersionNo ? <Badge className="bg-teal/10 text-teal hover:bg-teal/10">Current</Badge> : null}
            <Badge variant="outline">{v.version_no > 1 ? "updated" : v.kind}</Badge>
            <Badge variant="outline">{v.status}</Badge>
            <span className="min-w-0 text-muted-foreground">{v.row_count === null ? "—" : formatRowCount(v.row_count, locale)} rows · {formatColumnCount(v.column_count, locale)} · {v.created_at.slice(0, 10)}</span>
            {access === "owner" && v.status === "ready" && v.id !== currentVersionId && v.version_no !== currentVersionNo ?
              <Button size="sm" variant="outline" className="shrink-0 sm:ml-auto" aria-label={`Make version ${v.version_no} current`}
                disabled={disabled || !currentVersionId || currentVersionNo === null} onClick={() => {
                  if (!currentVersionId || currentVersionNo === null) return;
                  switching.reset();
                  setSelection({ request: { current_version_id: v.id, expected_version_id: currentVersionId }, chosenNo: v.version_no, keptNo: currentVersionNo });
                }}>
                {switching.isPending && switching.variables?.request.current_version_id === v.id ? "Switching…" : "Make current"}
              </Button> : null}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{access === "owner" ? "Cleaning and enriching create a new version. Earlier versions are kept, and you can make one current again." : "Cleaning creates a new version. Earlier versions are kept."}</p>
      {slow ? <p role="status" className="text-sm text-muted-foreground">Waking up the server…</p> : null}
      {switching.isError ? <ApiErrorNotice error={switching.error} /> : null}
      <SwitchVersionDialog selection={selection} disabled={disabled} onCancel={() => setSelection(null)} onConfirm={confirm} />
    </div>
  );
}
