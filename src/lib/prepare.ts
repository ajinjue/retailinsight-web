// Pure helpers for the "Clean data" panel: ticks, labels, request body and error handling.
import {
  ApiError, type PrepareRequest, type QualityWarning, type StepEffect, type SuggestedStep, type SuggestionsResponse,
} from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";

export type PrepareStep = SuggestedStep["step"];
type Operation = PrepareStep["operation"];

export interface Selection {
  steps: boolean[];
  merges: boolean[][];
}

const isDuplicateStep = (s: SuggestedStep) => s.step.operation === "remove_exact_duplicates";

export function initialSelection(steps: SuggestedStep[]): Selection {
  return { steps: steps.map((s) => s.selected), merges: steps.map((s) => (s.merges ?? []).map(() => true)) };
}

const copy = (sel: Selection): Selection => ({ steps: [...sel.steps], merges: sel.merges.map((m) => [...m]) });

/** Ticking one duplicate step unticks the other: the API takes one per request. */
export function toggleStep(steps: SuggestedStep[], sel: Selection, index: number, checked: boolean): Selection {
  const next = copy(sel);
  const target = steps[index];
  if (!target) return next;
  next.steps[index] = checked;
  if (!checked) return next;
  if (isDuplicateStep(target)) steps.forEach((s, i) => { if (i !== index && isDuplicateStep(s)) next.steps[i] = false; });
  const merges = next.merges[index] ?? [];
  if (merges.length > 0 && !merges.some(Boolean)) next.merges[index] = merges.map(() => true);
  return next;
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

/** Ticked steps exactly as suggested, with merge mappings limited to the ticked merges, in the order shown. */
export function buildRequest(suggestions: SuggestionsResponse, sel: Selection): PrepareRequest {
  const steps = suggestions.steps.flatMap((s, i): PrepareStep[] => {
    if (!sel.steps[i]) return [];
    if (s.step.operation === "merge_category_variants" && s.merges && s.merges.length > 0) {
      const ticks = sel.merges[i] ?? [];
      const mapping = s.merges.filter((_, j) => ticks[j]).map((m) => ({ from_value: m.from_value, to_value: m.to_value }));
      return [{ ...s.step, mapping }];
    }
    return [s.step];
  });
  return { base_version_id: suggestions.version_id, steps };
}

export function stepColumns(step: PrepareStep): string[] {
  return "column" in step ? [step.column] : step.columns ?? [];
}

function label(operation: Operation, columns: string[], rows: number): string {
  const first = columns[0] ?? "";
  switch (operation) {
    case "merge_category_variants":
      return `Merge spelling variants in ${first} (${rows} rows)`;
    case "trim_and_normalise_text":
      return `Trim extra spaces in ${columns.join(", ")} (${rows} rows)`;
    case "convert_to_numeric":
      return `Convert ${columns.join(", ")} to numbers (${rows} rows)`;
    case "remove_exact_duplicates":
      return columns.length === 0
        ? `Remove ${rows} duplicate rows (identical in every column)`
        : `Remove rows that repeat a ${first} (keeps the first; rows without a ${first} are kept; ${rows} rows)`;
    case "fill_missing":
      return `Fill empty values in ${first} (${rows} rows)`;
    case "drop_rows_with_missing":
      return `Remove rows with empty ${columns.join(", ")} (${rows} rows)`;
    case "parse_dates":
      return `Read ${first} as dates (${rows} rows)`;
  }
}

export const stepLabel = (s: SuggestedStep) => label(s.step.operation, stepColumns(s.step), s.rows);

/** Same wording as the suggestion; columns come from the step that was sent when it can be matched. */
export function effectLabel(effect: StepEffect, request: PrepareRequest | null): string {
  const rows = effect.operation === "remove_exact_duplicates" ? effect.rows_removed : effect.rows_changed;
  const sent = request?.steps.find((s) =>
    s.operation === effect.operation && (s.operation !== "merge_category_variants" || s.column === effect.columns[0]));
  return label(effect.operation, sent ? stepColumns(sent) : effect.columns, rows);
}

/** Makes spaces at the start or end of a value visible. */
export const visibleSpaces = (value: string) => value.replace(/^\s+|\s+$/g, (m) => "␣".repeat(m.length));

export const mergeLabel = (m: { from_value: string; to_value: string; rows: number }) =>
  `“${visibleSpaces(m.from_value)}” → “${visibleSpaces(m.to_value)}” (${m.rows} rows)`;

const currencyNote = (other: number) => (other > 0 ? ` (${other} in another currency)` : "");

export const suggestionNote = (s: { failed_values: number; other_currency: number }) =>
  s.failed_values > 0 ? `${s.failed_values} values can't be read as numbers and will become empty${currencyNote(s.other_currency)}` : null;

export const effectNote = (e: { failed_values: number; other_currency: number }) =>
  e.failed_values > 0 ? `${e.failed_values} values become empty${currencyNote(e.other_currency)}` : null;

/** The suggested step a quality warning can be fixed with, preferring the step on the warning's column. */
export function warningStepIndex(warning: QualityWarning, steps: SuggestedStep[]): number | null {
  if (!warning.suggestion) return null;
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
