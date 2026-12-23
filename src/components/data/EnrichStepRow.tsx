import { Link } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import type { SuggestedStep } from "@/lib/api/client";
import { renameNotes } from "@/lib/enrich";
import { stepLabel } from "@/lib/prepare";
import { CleanNote } from "./CleanNote";
import { EnrichCalendar } from "./EnrichCalendar";

interface Props {
  datasetId: string;
  index: number;
  suggestion: SuggestedStep;
  checked: boolean;
  disabled: boolean;
  onStep: (checked: boolean) => void;
}

function BlockedLink({ datasetId, reason }: { datasetId: string; reason: NonNullable<SuggestedStep["blocked"]>["reason"] }) {
  if (reason === "country_missing" || reason === "country_unknown" || reason === "region_unknown") {
    return <Link to="/business-profile" className="mt-1 inline-block text-xs font-medium text-teal hover:underline">Open Business profile</Link>;
  }
  if (reason === "no_date_column") {
    return <Link to="/data/$datasetId" params={{ datasetId }} search={{ tab: "columns" }} className="mt-1 inline-block text-xs font-medium text-teal hover:underline">Open Columns</Link>;
  }
  return null;
}

export function EnrichStepRow({ datasetId, index, suggestion, checked, disabled, onStep }: Props) {
  const id = `enrich-step-${index}`;
  const step = suggestion.step;
  const blocked = suggestion.blocked;
  const added = suggestion.added_columns ?? [];
  const title = stepLabel(suggestion);
  return (
    <li className="rounded-md p-3">
      <div className="flex items-start gap-3">
        <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled || !!blocked}
          aria-describedby={blocked ? `${id}-blocked` : undefined} onCheckedChange={(value) => onStep(value === true)} />
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className={`block break-words text-sm text-foreground ${blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>{title}</label>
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
