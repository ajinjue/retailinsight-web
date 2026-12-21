import { AlertTriangle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { SuggestedStep } from "@/lib/api/client";
import { mergeLabel, stepLabel, suggestionNote } from "@/lib/prepare";

interface Props {
  index: number;
  suggestion: SuggestedStep;
  checked: boolean;
  mergeTicks: boolean[];
  disabled: boolean;
  highlighted: boolean;
  onStep: (checked: boolean) => void;
  onMerge: (mergeIndex: number, checked: boolean) => void;
}

export function CleanStepRow({ index, suggestion, checked, mergeTicks, disabled, highlighted, onStep, onMerge }: Props) {
  const id = `clean-step-${index}`;
  const note = suggestionNote(suggestion);
  const merges = suggestion.step.operation === "merge_category_variants" ? suggestion.merges ?? [] : [];
  return (
    <li data-highlighted={highlighted ? "true" : undefined}
      className={`rounded-md p-3 transition-colors ${highlighted ? "bg-teal/10 ring-2 ring-teal" : ""}`}>
      <div className="flex items-start gap-3">
        <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={(v) => onStep(v === true)} />
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="block cursor-pointer break-words text-sm text-foreground">{stepLabel(suggestion)}</label>
          {note ? (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{note}
            </p>
          ) : null}
          {merges.length > 0 ? (
            <ul className="mt-2 space-y-2" aria-label={`Merges for ${stepLabel(suggestion)}`}>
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
