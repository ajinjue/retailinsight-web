import { useState } from "react";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { PrepareRequest, StepEffect } from "@/lib/api/client";
import { effectLabel, effectNote } from "@/lib/prepare";
import { dropPreviewNote, orList } from "@/lib/prepare-steps";
import { CleanExampleTable } from "./CleanExampleTable";
import { EnrichCalendar } from "./EnrichCalendar";
import { isEnrichment } from "@/lib/enrich";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { EnrichMoneyDetails } from "./EnrichMoneyDetails";

export function CleanPreviewStep({ effect, request, locale }: { effect: StepEffect; request: PrepareRequest | null; locale: string }) {
  const [open, setOpen] = useState(true);
  const note = effectNote(effect);
  const title = effectLabel(effect, request, locale);
  const enrich = isEnrichment(effect.operation);
  const count = (value: number) => formatRowCount(value, locale);
  const fill = effect.operation === "fill_missing" ? effect.fill : null;
  const drops = effect.operation === "drop_rows_with_missing";
  const summary = enrich ? `${count(effect.rows_changed)} rows get values`
    : fill ? `${fill.filled_values} values filled` : drops ? `${count(effect.rows_removed)} rows removed`
    : `${count(effect.rows_changed)} rows changed${effect.rows_removed > 0 ? ` · ${count(effect.rows_removed)} rows removed` : ""}`;
  const caution = fill ? (fill.invented_values > 0 ? `${fill.invented_values} values invented` : null) : drops ? dropPreviewNote(effect.drop) : null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border border-border">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1 p-3">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-start gap-2 rounded-sm text-left text-sm font-medium text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden />
          <span className="min-w-0 break-words">{title}</span>
        </CollapsibleTrigger>
        {note ? (
          <p className="flex items-start gap-1.5 text-xs text-amber-700">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{note}
          </p>
        ) : null}
      </div>
      <CollapsibleContent className="space-y-3 border-t border-border p-3">
        <p className="text-sm text-muted-foreground">{summary}</p>
        {caution ? (
          <p className="flex items-start gap-1.5 text-sm text-amber-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{caution}
          </p>
        ) : null}
        <EnrichMoneyDetails money={effect.money} bands={effect.bands} locale={locale} />
        <CleanExampleTable caption={`Examples: ${title}`} columns={effect.example_columns ?? []} examples={effect.examples ?? []}
          removedNote={drops ? `Removed: empty ${orList(effect.columns)}` : undefined} emptyLabel={enrich ? "—" : "(empty)"} />
        {effect.operation === "add_calendar_features" && effect.calendar ? <EnrichCalendar calendar={effect.calendar} addedColumns={effect.added_columns} /> : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
