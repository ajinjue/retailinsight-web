import { useState } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { SuggestedStep } from "@/lib/api/client";
import { needsOrder, ORDER_WORDS, type Choice, type DateOrder } from "@/lib/prepare-steps";
import { CleanDateReadings } from "./CleanDateReadings";
import { CleanNote } from "./CleanNote";

interface Props {
  id: string;
  suggestion: SuggestedStep;
  choice: Choice;
  disabled: boolean;
  onChoice: (patch: Partial<Choice>) => void;
}

export function CleanDateOrder({ id, suggestion, choice, disabled, onChoice }: Props) {
  const [changing, setChanging] = useState(false);
  if (suggestion.step.operation !== "parse_dates") return null;
  const dates = suggestion.dates;
  const readings = dates?.readings ?? [];
  const first = readings[0];
  const proven = dates?.order_proven ?? null;
  const asking = needsOrder(suggestion) || changing || choice.order !== null;
  const order = choice.order ?? (asking ? proven : null);
  const failed = order === "day_first" ? dates?.failed_day_first : order === "month_first" ? dates?.failed_month_first : undefined;
  const options: [DateOrder, string][] = [
    ["day_first", first ? `Day first: ${first.value} is ${first.day_first_display ?? first.day_first}` : "Day first"],
    ["month_first", first ? `Month first: ${first.value} is ${first.month_first_display ?? first.month_first}` : "Month first"],
  ];
  const question = first ? `Dates like ${first.value} could be day/month or month/day. Which is it?` : "Which comes first in these dates: the day or the month?";
  return (
    <div className="mt-1 space-y-2">
      {proven && !asking ? (
        <p className="text-xs text-muted-foreground">
          Read as {ORDER_WORDS[proven]}: some values only fit that order.{" "}
          <button type="button" disabled={disabled} onClick={() => setChanging(true)}
            className="rounded-sm font-medium text-teal hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            Change
          </button>
        </p>
      ) : null}
      {asking ? (
        <>
          <p id={`${id}-order`} className="text-sm text-foreground">{question}</p>
          <RadioGroup aria-labelledby={`${id}-order`} value={order ?? ""} disabled={disabled} onValueChange={(v) => onChoice({ order: v as DateOrder })}>
            {options.map(([value, text]) => (
              <div key={value} className="flex items-start gap-2">
                <RadioGroupItem id={`${id}-${value}`} value={value} className="mt-0.5 shrink-0" />
                <label htmlFor={`${id}-${value}`} className="min-w-0 cursor-pointer break-words text-sm text-foreground">{text}</label>
              </div>
            ))}
          </RadioGroup>
          {failed !== undefined ? <CleanNote amber={failed > 0}>{`${failed} values will become empty`}</CleanNote> : null}
          <CleanDateReadings readings={readings} />
        </>
      ) : null}
    </div>
  );
}
