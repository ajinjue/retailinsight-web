import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { SuggestedStep } from "@/lib/api/client";
import type { Choice } from "@/lib/prepare-steps";
import { bandLimits, chosenMoney } from "@/lib/enrich-money";
import { EnrichMoneyDetails } from "./EnrichMoneyDetails";

interface Props {
  id: string;
  suggestion: SuggestedStep;
  choice: Choice;
  disabled: boolean;
  locale: string;
  onChoice: (patch: Partial<Choice>) => void;
}

export function EnrichMoneyChoices({ id, suggestion: s, choice, disabled, locale, onChoice }: Props) {
  const step = s.step;
  const radio = (value: string, label: string, formula?: string | null) => <div key={value}>
    <div className="flex items-center gap-2"><RadioGroupItem id={`${id}-${value}`} value={value} /><label htmlFor={`${id}-${value}`} className="text-xs text-foreground">{label}</label></div>
    {formula ? <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{formula}</p> : null}
  </div>;
  if (step.operation === "add_net_sales") return <fieldset className="mt-2 space-y-2" disabled={disabled}>
    <legend className="text-xs font-medium">Net sales definition</legend>
    <RadioGroup aria-label="Net sales definition" value={choice.definition ?? ""} disabled={disabled}
      onValueChange={(value) => onChoice({ definition: value as "subtract_discount" | "already_net" })}>
      {(s.choices ?? []).map((entry) => entry.step.operation === "add_net_sales" && entry.step.definition
        ? radio(entry.step.definition, entry.step.definition === "subtract_discount" ? "Revenue minus discount" : "Revenue is already net", entry.money?.formula_display) : null)}
    </RadioGroup>
  </fieldset>;
  if (step.operation === "add_gross_margin") return <fieldset className="mt-2 space-y-2" disabled={disabled}>
    <legend className="text-xs font-medium">Gross profit basis</legend>
    <RadioGroup aria-label="Gross profit basis" value={choice.basis ?? "net_sales"} disabled={disabled}
      onValueChange={(value) => onChoice({ basis: value as "net_sales" | "revenue" })}>
      {radio("net_sales", "On net sales")}{radio("revenue", "On revenue")}
    </RadioGroup>
    <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">{chosenMoney(s, choice)?.formula_display ?? (choice.basis !== "revenue" ? `gross profit = net sales − ${step.cost_column}` : "")}</p>
  </fieldset>;
  if (step.operation === "add_unit_price") return <div className="mt-2"><EnrichMoneyDetails money={s.money} locale={locale} /></div>;
  if (step.operation !== "add_value_bands") return null;
  const own = choice.bands === "own";
  const invalid = own && !bandLimits(choice);
  return <fieldset className="mt-2 space-y-2" disabled={disabled}>
    <legend className="text-xs font-medium">Value band limits</legend>
    <RadioGroup aria-label="Value band limits" value={choice.bands ?? "equal"} disabled={disabled}
      onValueChange={(value) => onChoice({ bands: value as "equal" | "own" })}>
      {radio("equal", "Three equal groups")}{radio("own", "My own limits")}
    </RadioGroup>
    {own ? <div className="grid gap-2 sm:grid-cols-2">
      <div><label htmlFor={`${id}-low`} className="text-xs">Low up to</label><Input id={`${id}-low`} type="number" step="any" value={choice.low ?? ""} disabled={disabled} aria-invalid={!!invalid} aria-describedby={invalid ? `${id}-limits` : undefined} onChange={(e) => onChoice({ low: e.target.value })} /></div>
      <div><label htmlFor={`${id}-high`} className="text-xs">High above</label><Input id={`${id}-high`} type="number" step="any" value={choice.high ?? ""} disabled={disabled} aria-invalid={!!invalid} aria-describedby={invalid ? `${id}-limits` : undefined} onChange={(e) => onChoice({ high: e.target.value })} /></div>
    </div> : null}
    {invalid ? <p id={`${id}-limits`} className="text-xs text-destructive">The first limit must be smaller than the second.</p> : null}
    <EnrichMoneyDetails bands={s.bands} locale={locale} />
  </fieldset>;
}