// Pure helpers for the "Clean data" panel: ticks, labels, request body and error handling.
import {
  ApiError, type PrepareRequest, type QualityWarning, type StepEffect, type SuggestedStep, type SuggestionsResponse,
} from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { isRefresh } from "@/lib/enrich";
import { isMoneyStep, marginLocked } from "@/lib/enrich-money";
import {
  chosenFill, chosenStep, dropAsSuggested, dropColumns, dropLabel, fillLabel, isComplete, NO_CHOICE, startsTicked,
  type Choice, type PrepareStep,
} from "@/lib/prepare-steps";

export type { PrepareStep };
type Operation = PrepareStep["operation"];

export interface Selection {
  steps: boolean[];
  merges: boolean[][];
  /** The method, columns or date order picked for a fill, drop or date row. */
  choices: Choice[];
}

const isDuplicateStep = (s: SuggestedStep) => s.step.operation === "remove_exact_duplicates";

export function initialSelection(steps: SuggestedStep[]): Selection {
  return enforceLocks(steps, { steps: steps.map(startsTicked), merges: steps.map((s) => (s.merges ?? []).map(() => true)), choices: steps.map(() => NO_CHOICE) });
}

function enforceLocks(steps: SuggestedStep[], sel: Selection): Selection {
  steps.forEach((s, i) => {
    if (s.step.operation === "add_gross_margin" && marginLocked(steps, sel.steps, sel.choices, i)) sel.steps[i] = false;
  });
  return sel;
}

const copy = (sel: Selection): Selection => ({ steps: [...sel.steps], merges: sel.merges.map((m) => [...m]), choices: [...sel.choices] });

export const choiceAt = (sel: Selection, index: number): Choice => sel.choices[index] ?? NO_CHOICE;

/** Changes a row's method, columns or date order. A row that can no longer be sent is unticked; nothing is ticked here. */
export function setChoice(steps: SuggestedStep[], sel: Selection, index: number, patch: Partial<Choice>): Selection {
  const next = copy(sel);
  const target = steps[index];
  if (!target) return next;
  const choice = { ...choiceAt(sel, index), ...patch };
  next.choices[index] = choice;
  if (target.step.operation !== "fill_missing" && !isComplete(target, choice)) next.steps[index] = false;
  return enforceLocks(steps, next);
}

/** Ticking one duplicate step unticks the other: the API takes one per request. */
export function toggleStep(steps: SuggestedStep[], sel: Selection, index: number, checked: boolean): Selection {
  const next = copy(sel);
  const target = steps[index];
  if (!target) return next;
  if (target.blocked || (isMoneyStep(target.step.operation) && !isComplete(target, choiceAt(sel, index))) || marginLocked(steps, sel.steps, sel.choices, index)) {
    next.steps[index] = false;
    return next;
  }
  next.steps[index] = checked;
  if (!checked) return enforceLocks(steps, next);
  if (isDuplicateStep(target)) steps.forEach((s, i) => { if (i !== index && isDuplicateStep(s)) next.steps[i] = false; });
  const merges = next.merges[index] ?? [];
  if (merges.length > 0 && !merges.some(Boolean)) next.merges[index] = merges.map(() => true);
  return enforceLocks(steps, next);
}

/** Unticking every merge unticks the step; ticking a merge ticks it. */
export function toggleMerge(sel: Selection, index: number, mergeIndex: number, checked: boolean): Selection {
  const next = copy(sel);
  const merges = next.merges[index];
  if (!merges || mergeIndex >= merges.length) return next;
  merges[mergeIndex] = checked;
  if (checked) next.steps[index] = true;
  else if (!merges.some(Boolean)) next.steps[index] = false;
  return next;
}

export const hasSelection = (sel: Selection) => sel.steps.some(Boolean);

/** At least one row is ticked and every ticked row has what it needs (a typed value, a column, a date order). */
export const canPreview = (steps: SuggestedStep[], sel: Selection) =>
  hasSelection(sel) && steps.every((s, i) => !sel.steps[i] || (!s.blocked && isComplete(s, choiceAt(sel, i)) && !marginLocked(steps, sel.steps, sel.choices, i)));

/** Ticked steps exactly as suggested, with merge mappings limited to the ticked merges, in the order shown. */
export function buildRequest(suggestions: SuggestionsResponse, sel: Selection): PrepareRequest {
  const steps = suggestions.steps.flatMap((s, i): PrepareStep[] => {
    if (!sel.steps[i] || s.blocked || marginLocked(suggestions.steps, sel.steps, sel.choices, i)) return [];
    if (s.step.operation === "merge_category_variants" && s.merges && s.merges.length > 0) {
      const ticks = sel.merges[i] ?? [];
      const mapping = s.merges.filter((_, j) => ticks[j]).map((m) => ({ from_value: m.from_value, to_value: m.to_value }));
      return [{ ...s.step, mapping }];
    }
    const step = chosenStep(s, choiceAt(sel, i));
    return step ? [step] : [];
  });
  return { base_version_id: suggestions.version_id, steps };
}

export function stepColumns(step: PrepareStep): string[] {
  return "column" in step ? [step.column] : step.columns ?? [];
}

function label(operation: Operation, columns: string[], rows: number, locale?: string): string {
  const first = columns[0] ?? "";
  const count = locale ? formatRowCount(rows, locale) : String(rows);
  switch (operation) {
    case "merge_category_variants":
      return `Merge spelling variants in ${first} (${count} rows)`;
    case "trim_and_normalise_text":
      return `Trim extra spaces in ${columns.join(", ")} (${count} rows)`;
    case "convert_to_numeric":
      return `Convert ${columns.join(", ")} to numbers (${count} rows)`;
    case "remove_exact_duplicates":
      return columns.length === 0
        ? `Remove ${count} duplicate rows (identical in every column)`
        : `Remove rows that repeat a ${first} (keeps the first; rows without a ${first} are kept; ${count} rows)`;
    case "fill_missing":
      return `Fill ${count} empty ${first} values`;
    case "drop_rows_with_missing":
      return dropLabel(columns, locale ? formatRowCount(rows, locale) : rows);
    case "parse_dates":
      return `Read ${first} as dates (${count} values)`;
    case "add_date_parts":
      return `Add date parts from ${first}`;
    case "add_calendar_features":
      return `Add public holidays and seasons from ${first}`;
    case "add_net_sales":
      return `Add net sales from ${first}`;
    case "add_gross_margin":
      return `Add gross profit and gross margin (%) from ${first}`;
    case "add_unit_price":
      return `Add unit price from ${first}`;
    case "add_value_bands":
      return `Add value bands of ${first}`;
  }
}

/** A row's label; fill and drop rows follow the method or columns the user picked. */
export function stepLabel(s: SuggestedStep, choice: Choice = NO_CHOICE): string {
  if (s.step.operation === "add_unit_price") return `Add unit price from ${s.step.column} ÷ ${s.step.quantity_column}`;
  if (s.step.operation === "add_calendar_features" && isRefresh(s.added_columns)) return `Refresh public holidays and seasons from ${s.step.column}`;
  if (s.step.operation === "fill_missing") {
    const entry = chosenFill(s, choice);
    return entry ? fillLabel(entry.step, entry.fill) : `Fill empty ${s.step.column} values with a value I type`;
  }
  if (s.step.operation === "drop_rows_with_missing") return dropLabel(dropColumns(s, choice), dropAsSuggested(s, choice) ? s.rows : null);
  return label(s.step.operation, stepColumns(s.step), s.rows);
}

/** Same wording as the suggestion; columns come from the step that was sent when it can be matched. */
export function effectLabel(effect: StepEffect, request: PrepareRequest | null, locale?: string): string {
  if (effect.operation === "add_calendar_features" && isRefresh(effect.added_columns)) return `Refresh public holidays and seasons from ${effect.columns[0] ?? ""}`;
  const removes = effect.operation === "remove_exact_duplicates" || effect.operation === "drop_rows_with_missing";
  const rows = removes ? effect.rows_removed : effect.operation === "fill_missing" ? effect.fill?.filled_values ?? effect.rows_changed : effect.rows_changed;
  const sent = request?.steps.find((s) => s.operation === effect.operation && (!("column" in s) || s.column === effect.columns[0]));
  if (sent?.operation === "fill_missing") return fillLabel(sent, effect.fill);
  if (sent?.operation === "add_unit_price") return `Add unit price from ${sent.column} ÷ ${sent.quantity_column}`;
  return label(effect.operation, sent ? stepColumns(sent) : effect.columns, rows, locale);
}

/** Makes spaces at the start or end of a value visible. */
export const visibleSpaces = (value: string) => value.replace(/^\s+|\s+$/g, (m) => "␣".repeat(m.length));

export const mergeLabel = (m: { from_value: string; to_value: string; rows: number }) =>
  `“${visibleSpaces(m.from_value)}” → “${visibleSpaces(m.to_value)}” (${m.rows} rows)`;

const currencyNote = (other: number) => (other > 0 ? ` (${other} in another currency)` : "");

export function suggestionNote(s: { failed_values: number; other_currency: number; step?: PrepareStep }): string | null {
  if (s.failed_values <= 0) return null;
  if (s.step?.operation === "parse_dates") return `${s.failed_values} values can't be read as dates and will become empty`;
  return `${s.failed_values} values can't be read as numbers and will become empty${currencyNote(s.other_currency)}`;
}

export const effectNote = (e: { failed_values: number; other_currency: number }) =>
  e.failed_values > 0 ? `${e.failed_values} values become empty${currencyNote(e.other_currency)}` : null;

/** The suggested step a quality warning can be fixed with, preferring the step on the warning's column. */
export function warningStepIndex(warning: QualityWarning, steps: SuggestedStep[]): number | null {
  // An unclear day/month order cannot be fixed in the app yet.
  if (!warning.suggestion || warning.code === "ambiguous_date_order") return null;
  const matches = steps.map((s, i) => ({ s, i })).filter((x) => x.s.step.operation === warning.suggestion);
  const column = warning.column;
  const onColumn = column ? matches.find((x) => stepColumns(x.s.step).includes(column)) : undefined;
  return (onColumn ?? matches[0])?.i ?? null;
}

export interface PrepareFailure {
  message: string;
  action: "retry" | "preview-again" | null;
  retryAfter: number | null;
  reload: "none" | "suggestions" | "all";
  clearPreview: boolean;
}

export const MAY_HAVE_SAVED = "The new version may have been saved";

export function prepareFailure(error: unknown): PrepareFailure {
  const base: PrepareFailure = { message: friendlyApiError(error).message, action: null, retryAfter: null, reload: "none", clearPreview: false };
  if (!(error instanceof ApiError)) return base;
  switch (error.code) {
    case "dataset_changed":
      return { ...base, action: "preview-again", reload: "all", clearPreview: true };
    case "invalid_parameters":
      return { ...base, reload: "suggestions" };
    case "service_unavailable":
      return error.message.includes(MAY_HAVE_SAVED)
        ? { ...base, message: error.message, reload: "all" }
        : { ...base, message: error.message, action: "retry", retryAfter: error.retryAfter };
    default:
      return base;
  }
}
