import { Checkbox } from "@/components/ui/checkbox";
import type { SuggestedStep } from "@/lib/api/client";
import { dropAsSuggested, dropColumns, dropSalesNote, type Choice } from "@/lib/prepare-steps";
import { CleanNote } from "./CleanNote";

interface Props {
  id: string;
  suggestion: SuggestedStep;
  choice: Choice;
  /** Columns with empty values, from the quality report. */
  emptyColumns: string[];
  disabled: boolean;
  onChoice: (patch: Partial<Choice>) => void;
}

export function CleanDropColumns({ id, suggestion, choice, emptyColumns, disabled, onChoice }: Props) {
  if (suggestion.step.operation !== "drop_rows_with_missing") return null;
  const ticked = dropColumns(suggestion, choice);
  const all = [...emptyColumns, ...suggestion.step.columns.filter((c) => !emptyColumns.includes(c))];
  const asSuggested = dropAsSuggested(suggestion, choice);
  const sales = asSuggested ? dropSalesNote(suggestion.drop) : null;
  const toggle = (column: string, checked: boolean) =>
    onChoice({ columns: all.filter((c) => (c === column ? checked : ticked.includes(c))) });
  return (
    <div className="mt-1">
      <fieldset>
        <legend className="text-xs font-medium text-foreground">Remove rows where any of these columns is empty</legend>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {all.map((column, j) => (
            <li key={column} className="flex items-center gap-2">
              <Checkbox id={`${id}-column-${j}`} checked={ticked.includes(column)} disabled={disabled} onCheckedChange={(v) => toggle(column, v === true)} />
              <label htmlFor={`${id}-column-${j}`} className="cursor-pointer break-all text-sm text-muted-foreground">{column}</label>
            </li>
          ))}
        </ul>
      </fieldset>
      {sales ? <CleanNote amber>{sales}</CleanNote> : null}
      {ticked.length > 0 && !asSuggested ? <CleanNote>The number of rows appears in the preview.</CleanNote> : null}
      <CleanNote>Counted after the fills above, if you tick them too.</CleanNote>
    </div>
  );
}
