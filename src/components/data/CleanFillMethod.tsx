import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SuggestedStep } from "@/lib/api/client";
import {
  chosenFill, FILL_VALUE_MAX, fillEntries, fillLabel, fillOptionLabel, inventedNote, leftEmptyNote, lookupNote, type Choice,
} from "@/lib/prepare-steps";
import { CleanNote } from "./CleanNote";

interface Props {
  id: string;
  suggestion: SuggestedStep;
  choice: Choice;
  disabled: boolean;
  /** Date columns get a method list only when the API offers other ways to fill them. */
  isDate: boolean;
  onChoice: (patch: Partial<Choice>) => void;
}

export function CleanFillMethod({ id, suggestion, choice, disabled, isDate, onChoice }: Props) {
  if (suggestion.step.operation !== "fill_missing") return null;
  const column = suggestion.step.column;
  const entries = fillEntries(suggestion);
  const entry = chosenFill(suggestion, choice);
  const typed = choice.fill === "typed";
  const step = entry?.step ?? { ...suggestion.step, method: "constant" as const };
  const showMethods = entries.length > 1 || !isDate;
  const notes = [lookupNote(step), leftEmptyNote(step, entry?.fill)].filter((n): n is string => n !== null);
  const invented = inventedNote(step, entry?.fill);
  return (
    <div className="mt-1 space-y-2">
      {notes.map((n) => <CleanNote key={n}>{n}</CleanNote>)}
      {invented ? <CleanNote amber>{invented}</CleanNote> : null}
      {showMethods ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${id}-method`} className="text-xs font-medium text-foreground">Method</label>
          <Select value={String(choice.fill)} disabled={disabled}
            onValueChange={(v) => onChoice({ fill: v === "typed" ? "typed" : Number(v) })}>
            <SelectTrigger id={`${id}-method`} aria-label={`Method for ${column}`} className="h-auto min-h-8 w-full max-w-xl whitespace-normal py-1 text-left text-xs sm:w-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {entries.map((e, i) => <SelectItem key={i} value={String(i)}>{i === 0 ? fillLabel(e.step, e.fill) : fillOptionLabel(e)}</SelectItem>)}
              <SelectItem value="typed">A value I type…</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {typed ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${id}-value`} className="text-xs font-medium text-foreground">Value for empty {column} cells</label>
          <Input id={`${id}-value`} className="h-8 max-w-xs text-sm" maxLength={FILL_VALUE_MAX} value={choice.value} disabled={disabled}
            aria-required="true" onChange={(e) => onChoice({ value: e.target.value })} />
        </div>
      ) : null}
    </div>
  );
}
