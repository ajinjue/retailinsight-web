import { Button } from "@/components/ui/button";
import { useCleanData } from "@/hooks/use-clean-data";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { usePrepareBusy } from "@/hooks/use-prepare";
import type { SuggestionsResponse } from "@/lib/api/client";
import { choiceAt } from "@/lib/prepare";
import { CleanApply } from "./CleanApply";
import { CleanFailureNotice } from "./CleanFailureNotice";
import { CleanPreview } from "./CleanPreview";
import { CleanStepRow } from "./CleanStepRow";
import { DerivedNotes } from "./DerivedNotes";

interface Props {
  datasetId: string;
  datasetName: string;
  suggestions: SuggestionsResponse;
  /** True while the suggestions are being reloaded: no second prepare request may start. */
  refreshing: boolean;
  highlight: number | null;
  /** Columns with empty values, from the quality report. */
  emptyColumns: string[];
  dateColumns: string[];
  locale: string;
}

export function CleanDataSteps({ datasetId, datasetName, suggestions, refreshing, highlight, emptyColumns, dateColumns, locale }: Props) {
  const c = useCleanData(datasetId, suggestions);
  const busy = usePrepareBusy(datasetId) || refreshing;
  const slow = useSlowFlag(c.previewing);
  return (
    <div className="space-y-4" aria-busy={busy}>
      <ul className="space-y-1">
        {suggestions.steps.map((s, i) => (
          <CleanStepRow key={i} index={i} suggestion={s} checked={c.selection.steps[i] ?? false} mergeTicks={c.selection.merges[i] ?? []}
            choice={choiceAt(c.selection, i)} emptyColumns={emptyColumns} dateColumns={dateColumns}
            disabled={busy} highlighted={highlight === i} onStep={(v) => c.setStep(i, v)} onMerge={(j, v) => c.setMerge(i, j, v)}
            onChoice={(patch) => c.setChoice(i, patch)} />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Steps run in this order: spelling and spaces, numbers, dates, duplicates, filling empty values, then removing rows that are still empty.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button className="bg-teal text-white hover:bg-teal/90" disabled={busy || !c.canPreview} onClick={c.runPreview}>Preview changes</Button>
        <Button variant="outline" disabled={busy} onClick={c.reset}>Reset</Button>
      </div>
      {c.previewing ? <p role="status" className="text-sm text-muted-foreground">{slow ? "Waking up the server…" : "Checking your data…"}</p> : null}
      {c.failure ? <CleanFailureNotice failure={c.failure} disabled={busy || !c.canPreview} onRetry={c.retry} onPreviewAgain={c.runPreview} /> : null}
      {c.preview ? (
        <>
          <CleanPreview preview={c.preview} request={c.request} locale={locale} />
          <CleanApply preview={c.preview} datasetName={datasetName} acknowledged={c.acknowledged} onAcknowledge={c.setAcknowledged}
            disabled={busy} applying={c.applying} onApply={c.runApply} locale={locale} />
        </>
      ) : null}
      <DerivedNotes notes={c.appliedDerivedNotes} />
    </div>
  );
}
