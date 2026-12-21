import { Button } from "@/components/ui/button";
import { useCleanData } from "@/hooks/use-clean-data";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import type { SuggestionsResponse } from "@/lib/api/client";
import { hasSelection } from "@/lib/prepare";
import { CleanApply } from "./CleanApply";
import { CleanFailureNotice } from "./CleanFailureNotice";
import { CleanPreview } from "./CleanPreview";
import { CleanStepRow } from "./CleanStepRow";

interface Props {
  datasetId: string;
  datasetName: string;
  suggestions: SuggestionsResponse;
  /** True while the suggestions are being reloaded: no second prepare request may start. */
  refreshing: boolean;
  highlight: number | null;
}

export function CleanDataSteps({ datasetId, datasetName, suggestions, refreshing, highlight }: Props) {
  const c = useCleanData(datasetId, suggestions);
  const busy = c.previewing || c.applying || refreshing;
  const slow = useSlowFlag(c.previewing);
  return (
    <div className="space-y-4" aria-busy={busy}>
      <ul className="space-y-1">
        {suggestions.steps.map((s, i) => (
          <CleanStepRow key={i} index={i} suggestion={s} checked={c.selection.steps[i] ?? false} mergeTicks={c.selection.merges[i] ?? []}
            disabled={busy} highlighted={highlight === i} onStep={(v) => c.setStep(i, v)} onMerge={(j, v) => c.setMerge(i, j, v)} />
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button className="bg-teal text-white hover:bg-teal/90" disabled={busy || !hasSelection(c.selection)} onClick={c.runPreview}>Preview changes</Button>
        <Button variant="outline" disabled={busy} onClick={c.reset}>Reset</Button>
      </div>
      {c.previewing ? <p role="status" className="text-sm text-muted-foreground">{slow ? "Waking up the server…" : "Checking your data…"}</p> : null}
      {c.failure ? <CleanFailureNotice failure={c.failure} disabled={busy || !hasSelection(c.selection)} onRetry={c.retry} onPreviewAgain={c.runPreview} /> : null}
      {c.preview ? (
        <>
          <CleanPreview preview={c.preview} request={c.request} />
          <CleanApply preview={c.preview} datasetName={datasetName} acknowledged={c.acknowledged} onAcknowledge={c.setAcknowledged}
            disabled={busy} applying={c.applying} onApply={c.runApply} />
        </>
      ) : null}
    </div>
  );
}
