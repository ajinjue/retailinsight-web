import { Button } from "@/components/ui/button";
import { useCleanData } from "@/hooks/use-clean-data";
import { usePrepareBusy } from "@/hooks/use-prepare";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import type { SuggestionsResponse } from "@/lib/api/client";
import { CleanApply } from "./CleanApply";
import { CleanFailureNotice } from "./CleanFailureNotice";
import { CleanPreview } from "./CleanPreview";
import { DerivedNotes } from "./DerivedNotes";
import { EnrichStepRow } from "./EnrichStepRow";
import { choiceAt } from "@/lib/prepare";
import { marginLocked } from "@/lib/enrich-money";

interface Props {
  datasetId: string;
  datasetName: string;
  suggestions: SuggestionsResponse;
  refreshing: boolean;
  locale: string;
}

export function EnrichDataSteps({ datasetId, datasetName, suggestions, refreshing, locale }: Props) {
  const c = useCleanData(datasetId, suggestions);
  const busy = usePrepareBusy(datasetId) || refreshing;
  const slow = useSlowFlag(c.previewing);
  return (
    <div className="space-y-4" aria-busy={busy}>
      <ul className="space-y-1" aria-label="Enrichment steps">
        {suggestions.steps.map((suggestion, index) => (
          <EnrichStepRow key={index} datasetId={datasetId} index={index} suggestion={suggestion}
            choice={choiceAt(c.selection, index)} onChoice={(patch) => c.setChoice(index, patch)} locale={locale}
            locked={marginLocked(suggestions.steps, c.selection.steps, c.selection.choices, index)}
            checked={c.selection.steps[index] ?? false} disabled={busy} onStep={(value) => c.setStep(index, value)} />
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button className="bg-teal text-white hover:bg-teal/90" disabled={busy || !c.canPreview} onClick={c.runPreview}>Preview changes</Button>
        <Button variant="outline" disabled={busy} onClick={c.reset}>Reset</Button>
      </div>
      {c.previewing ? <p role="status" className="text-sm text-muted-foreground">{slow ? "Waking up the server…" : "Checking your data…"}</p> : null}
      {c.failure ? <CleanFailureNotice failure={c.failure} disabled={busy || !c.canPreview} onRetry={c.retry} onPreviewAgain={c.runPreview} /> : null}
      {c.preview ? <>
        <CleanPreview preview={c.preview} request={c.request} locale={locale} />
        <CleanApply preview={c.preview} datasetName={datasetName} acknowledged={c.acknowledged} onAcknowledge={c.setAcknowledged}
          disabled={busy} applying={c.applying} onApply={c.runApply} locale={locale} />
      </> : null}
      <DerivedNotes notes={c.appliedDerivedNotes} />
    </div>
  );
}
