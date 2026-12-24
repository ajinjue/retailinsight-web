import { Link } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import type { SuggestedStep } from "@/lib/api/client";
import { renameNotes } from "@/lib/enrich";
import { stepLabel } from "@/lib/prepare";
import { CleanNote } from "./CleanNote";
import { EnrichCalendar } from "./EnrichCalendar";
import { EnrichMoneyChoices } from "./EnrichMoneyChoices";
import { isComplete, type Choice } from "@/lib/prepare-steps";

interface Props {
  datasetId: string;
  index: number;
  suggestion: SuggestedStep;
  checked: boolean;
  disabled: boolean;
  choice: Choice;
  locked: boolean;
  locale: string;
  onChoice: (patch: Partial<Choice>) => void;
  onStep: (checked: boolean) => void;
}

function BlockedLink({ datasetId, reason }: { datasetId: string; reason: NonNullable<SuggestedStep["blocked"]>["reason"] }) {
  if (reason === "country_missing" || reason === "country_unknown" || reason === "region_unknown") {
    return <Link to="/business-profile" className="mt-1 inline-block text-xs font-medium text-teal hover:underline">Open Business profile</Link>;
  }
  if (["no_date_column", "no_revenue_column", "no_discount_column", "no_cost_column", "no_quantity_column"].includes(reason)) {
    return <Link to="/data/$datasetId" params={{ datasetId }} search={{ tab: "columns" }} className="mt-1 inline-block text-xs font-medium text-teal hover:underline">Open Columns</Link>;
  }
  return null;
}

export function EnrichStepRow({ datasetId, index, suggestion, checked, disabled, onStep, choice, locked, locale, onChoice }: Props) {
  const id = `enrich-step-${index}`;
  const step = suggestion.step;
  const blocked = suggestion.blocked;
  const added = suggestion.added_columns ?? [];
  const title = stepLabel(suggestion);
  const reason = locked ? "Tick net sales and choose its definition first, or choose On revenue."
    : step.operation === "add_net_sales" && !isComplete(suggestion, choice) ? "Choose a net sales definition first."
    : step.operation === "add_value_bands" && !isComplete(suggestion, choice) ? "The first limit must be smaller than the second." : null;
  return (
    <li className="rounded-md p-3">
      <div className="flex items-start gap-3">
        <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled || !!blocked || locked || !isComplete(suggestion, choice)}
          aria-describedby={blocked ? `${id}-blocked` : reason ? `${id}-reason` : undefined} onCheckedChange={(value) => onStep(value === true)} />
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className={`block break-words text-sm text-foreground ${blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>{title}</label>
          {reason ? <p id={`${id}-reason`} className="mt-1 text-xs text-muted-foreground">{reason}</p> : null}
          <EnrichMoneyChoices id={id} suggestion={suggestion} choice={choice} disabled={disabled || !!blocked} locale={locale} onChoice={onChoice} />
          {step.operation === "add_date_parts" && added.length > 0 ? (
            <p className="mt-1 break-words text-xs text-muted-foreground">{added.map((column) => column.name).join(", ")}</p>
          ) : null}
          {step.operation === "add_calendar_features" && suggestion.calendar ? (
            <EnrichCalendar calendar={suggestion.calendar} addedColumns={added} />
          ) : null}
          {renameNotes(added).map((note) => <CleanNote key={note}>{note}</CleanNote>)}
          {blocked ? (
            <div id={`${id}-blocked`}>
              <CleanNote amber>{blocked.message}</CleanNote>
              <BlockedLink datasetId={datasetId} reason={blocked.reason} />
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}
