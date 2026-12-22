import { Checkbox } from "@/components/ui/checkbox";
import type { SuggestedStep } from "@/lib/api/client";
import { mergeLabel, stepLabel, suggestionNote } from "@/lib/prepare";
import { dropColumns, isComplete, type Choice } from "@/lib/prepare-steps";
import { CleanDateOrder } from "./CleanDateOrder";
import { CleanDropColumns } from "./CleanDropColumns";
import { CleanFillMethod } from "./CleanFillMethod";
import { CleanNote } from "./CleanNote";

interface Props {
  index: number;
  suggestion: SuggestedStep;
  checked: boolean;
  mergeTicks: boolean[];
  choice: Choice;
  emptyColumns: string[];
  dateColumns: string[];
  disabled: boolean;
  highlighted: boolean;
  onStep: (checked: boolean) => void;
  onMerge: (mergeIndex: number, checked: boolean) => void;
  onChoice: (patch: Partial<Choice>) => void;
}

export function CleanStepRow({ index, suggestion, checked, mergeTicks, choice, emptyColumns, dateColumns, disabled, highlighted, onStep, onMerge, onChoice }: Props) {
  const id = `clean-step-${index}`;
  const note = suggestionNote(suggestion);
  const step = suggestion.step;
  const title = stepLabel(suggestion, choice);
  // A drop row with no column ticked has nothing to remove: only its column list stays, to bring it back.
  const hidden = step.operation === "drop_rows_with_missing" && dropColumns(suggestion, choice).length === 0;
  // A date row cannot be ticked until its day/month order is chosen.
  const locked = step.operation === "parse_dates" && !isComplete(suggestion, choice);
  const merges = suggestion.step.operation === "merge_category_variants" ? suggestion.merges ?? [] : [];
  return (
    <li data-highlighted={highlighted ? "true" : undefined}
      className={`rounded-md p-3 transition-colors ${highlighted ? "bg-teal/10 ring-2 ring-teal" : ""}`}>
      <div className="flex items-start gap-3">
        {hidden ? <span className="w-4 shrink-0" aria-hidden /> : (
          <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled || locked} onCheckedChange={(v) => onStep(v === true)} />
        )}
        <div className="min-w-0 flex-1">
          {hidden ? null : <label htmlFor={id} className="block cursor-pointer break-words text-sm text-foreground">{title}</label>}
          {note ? <CleanNote amber>{note}</CleanNote> : null}
          {step.operation === "fill_missing" ? (
            <CleanFillMethod id={id} suggestion={suggestion} choice={choice} disabled={disabled} isDate={dateColumns.includes(step.column)} onChoice={onChoice} />
          ) : null}
          {step.operation === "drop_rows_with_missing" ? (
            <CleanDropColumns id={id} suggestion={suggestion} choice={choice} emptyColumns={emptyColumns} disabled={disabled} onChoice={onChoice} />
          ) : null}
          {step.operation === "parse_dates" ? <CleanDateOrder id={id} suggestion={suggestion} choice={choice} disabled={disabled} onChoice={onChoice} /> : null}
          {merges.length > 0 ? (
            <ul className="mt-2 space-y-2" aria-label={`Merges for ${title}`}>
              {merges.map((m, j) => (
                <li key={j} className="flex items-start gap-3">
                  <Checkbox id={`${id}-merge-${j}`} className="mt-0.5" checked={mergeTicks[j] ?? false} disabled={disabled}
                    onCheckedChange={(v) => onMerge(j, v === true)} />
                  <label htmlFor={`${id}-merge-${j}`} className="min-w-0 cursor-pointer break-words text-sm text-muted-foreground">{mergeLabel(m)}</label>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </li>
  );
}
