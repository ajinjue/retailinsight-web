import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/states/LoadingState";
import { useDatasetProfile, useSaveColumns } from "@/hooks/use-dataset-api";
import { needsColumnCleaning, roleFitsType, changedColumns, confirmSuggestions, draftsValid, emptyDraft, type ColumnDraft } from "@/lib/dataset-columns";
import { ApiErrorNotice } from "./ApiErrorNotice";
import { ColumnCard } from "./ColumnCard";
import { TabError } from "./TabError";

export function ColumnsTab({ datasetId, readOnly, isGuest = false, onClean }: { datasetId: string; readOnly: boolean; isGuest?: boolean; onClean?: () => void }) {
  const q = useDatasetProfile(datasetId);
  const save = useSaveColumns(datasetId);
  const [drafts, setDrafts] = useState<Record<string, ColumnDraft>>({});
  const columns = q.data?.columns;

  useEffect(() => {
    if (columns) setDrafts(Object.fromEntries(columns.map((c) => [c.column_name, emptyDraft(c)])));
  }, [columns, datasetId]);

  const stats = useMemo(() => new Map((q.data?.profile.columns ?? []).map((c) => [c.name, c])), [q.data]);
  if (q.isPending) return <LoadingState label="Loading columns…" />;
  if (q.isError) return <TabError error={q.error} onRetry={() => void q.refetch()} />;

  const cols = q.data.columns;
  const cleaning = cols.filter(needsColumnCleaning).length;
  const pending = cols.filter((c) => !c.is_derived && c.needs_confirmation && !c.confirmed_role && !needsColumnCleaning(c)).length;
  const canConfirm = cols.some((c) => !c.is_derived && !c.confirmed_role && c.suggested_role && roleFitsType(c.suggested_role, c.inferred_type));
  const changes = changedColumns(cols, drafts);
  const valid = draftsValid(drafts);

  return (
    <div className="space-y-4">
      {isGuest ? <p className="text-sm text-muted-foreground">Guests can view these columns but can't change them.</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {pending > 0 || cleaning > 0 ? <span className="font-medium text-amber-700">{[
            pending > 0 ? `${pending} ${pending === 1 ? "column needs" : "columns need"} your confirmation.` : "",
            cleaning > 0 ? `${cleaning} ${cleaning === 1 ? "column needs" : "columns need"} cleaning first.` : "",
          ].filter(Boolean).join(" ")}</span> : "All columns are confirmed."}
        </p>
        {!readOnly && !isGuest ? (
          <div className="flex flex-wrap gap-2">
          {cleaning > 0 && onClean ? <Button variant="outline" onClick={onClean}>Go to Clean data</Button> : null}
          {cols.some((c) => !c.is_derived && !c.confirmed_role) ? <Button variant="outline"
            disabled={save.isPending || !canConfirm} onClick={() => setDrafts((prev) => confirmSuggestions(cols, prev))}>
            Confirm all suggestions
          </Button> : null}
          <Button disabled={changes.length === 0 || !valid || save.isPending} className="bg-teal text-white hover:bg-teal/90"
            onClick={() => save.mutate(changes, { onSuccess: () => toast.success("Column definitions saved") })}>
            {save.isPending ? "Saving…" : "Save column definitions"}
          </Button>
          </div>
        ) : null}
      </div>
      {save.isError ? <ApiErrorNotice error={save.error} /> : null}
      <ul className="space-y-3">
        {cols.map((c) => (
          <ColumnCard key={c.column_name} column={c} stats={stats.get(c.column_name)} readOnly={readOnly || isGuest || save.isPending}
            draft={drafts[c.column_name]?.role && !roleFitsType(drafts[c.column_name]!.role!, c.inferred_type)
              ? { ...drafts[c.column_name]!, role: null } : drafts[c.column_name] ?? emptyDraft(c)}
            onChange={(d) => setDrafts((prev) => ({ ...prev, [c.column_name]: d }))} />
        ))}
      </ul>
    </div>
  );
}
