// Wording and request shape for the fill, drop and date steps of the "Clean data" panel.
// Every count and display value comes from the API; nothing is calculated here except sums of its counts.
import type { DropCounts, FillCounts, FillMissing, SuggestedStep } from "@/lib/api/client";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { isMoneyStep, moneyStep } from "@/lib/enrich-money";

export type PrepareStep = SuggestedStep["step"];
export type DateOrder = "day_first" | "month_first";
/** 0 is the suggested method, 1 and up are fill_options, "typed" is a value the user types. */
export type FillPick = number | "typed";

export interface Choice {
  fill: FillPick;
  value: string;
  /** Columns ticked for a drop step; null keeps the suggested ones. */
  columns: string[] | null;
  /** Order picked for a date step; null keeps what the values prove, if anything. */
  order: DateOrder | null;
  definition?: "subtract_discount" | "already_net";
  basis?: "net_sales" | "revenue";
  bands?: "equal" | "own";
  low?: string;
  high?: string;
}
export const NO_CHOICE: Choice = { fill: 0, value: "", columns: null, order: null };
export const FILL_VALUE_MAX = 200;

export interface FillEntry { step: FillMissing; fill: FillCounts | null }

export const orList = (columns: string[]) => columns.join(" or ");
const sameColumns = (a: string[], b: string[]) => a.length === b.length && a.every((c) => b.includes(c));

/** The suggested way to fill a column, then the API's alternatives. */
export function fillEntries(s: SuggestedStep): FillEntry[] {
  if (s.step.operation !== "fill_missing") return [];
  return [{ step: s.step, fill: s.fill ?? null }, ...(s.fill_options ?? []).map((o) => ({ step: o.step, fill: o.fill }))];
}

/** The fill the row currently shows; null while a typed value is empty. Typed values get their counts from the preview. */
export function chosenFill(s: SuggestedStep, choice: Choice): FillEntry | null {
  if (s.step.operation !== "fill_missing") return null;
  if (choice.fill === "typed") {
    const value = choice.value.trim();
    return value ? { step: { operation: "fill_missing", column: s.step.column, method: "constant", value }, fill: null } : null;
  }
  return fillEntries(s)[choice.fill] ?? null;
}

export const invents = (step: FillMissing) => step.method !== "lookup";

export function fillLabel(step: FillMissing, fill: FillCounts | null | undefined): string {
  const head = fill ? `Fill ${fill.filled_values} empty ${step.column} values` : `Fill empty ${step.column} values`;
  const shown = fill?.fill_display ? ` (${fill.fill_display})` : "";
  switch (step.method) {
    case "lookup": return `${head} from ${step.key_column ?? "another column"}`;
    case "median": return `${head} with the median${shown}`;
    case "mode": return `${head} with the most frequent value${shown}`;
    case "zero": return `${head} with zero${shown}`;
    case "constant": return `${head} with “${step.value ?? ""}”`;
  }
}

export const fillOptionLabel = (e: FillEntry) =>
  fillLabel(e.step, e.fill) + (e.step.method === "lookup" && (e.fill?.several_values ?? 0) > 0 ? ` (not suggested: some ${e.step.key_column ?? "key"} values disagree)` : "");

export const lookupNote = (step: FillMissing) =>
  step.method === "lookup" ? `Copied from other rows with the same ${step.key_column ?? "value"}. Nothing is invented.` : null;

export function leftEmptyNote(step: FillMissing, fill: FillCounts | null | undefined): string | null {
  if (step.method !== "lookup" || !fill) return null;
  const key = step.key_column ?? "key";
  const parts = [
    fill.several_values > 0 ? `${fill.several_values} where ${key} has several values` : "",
    fill.single_row > 0 ? `${fill.single_row} where only one row has a value (not enough evidence)` : "",
    fill.no_value > 0 ? `${fill.no_value} with no ${key} or no value to copy` : "",
  ].filter(Boolean);
  return parts.length > 0 ? `Left empty: ${parts.join(", ")}` : null;
}

export function inventedNote(step: FillMissing, fill: FillCounts | null | undefined): string | null {
  if (!invents(step)) return null;
  return fill ? `${fill.invented_values} values will be invented: they are not in your data.`
    : "These values will be invented: they are not in your data. The count appears in the preview.";
}

export function dropColumns(s: SuggestedStep, choice: Choice): string[] {
  return s.step.operation === "drop_rows_with_missing" ? choice.columns ?? s.step.columns : [];
}

/** True while the ticked columns are the suggested ones, so the API's counts still describe the step. */
export const dropAsSuggested = (s: SuggestedStep, choice: Choice) =>
  s.step.operation === "drop_rows_with_missing" && sameColumns(dropColumns(s, choice), s.step.columns);

export const dropLabel = (columns: string[], rows: number | string | null) =>
  rows === null ? `Remove rows with no ${orList(columns)}` : `Remove ${rows} rows with no ${orList(columns)}`;

export const dropSalesNote = (drop: DropCounts | null | undefined) =>
  drop?.sales_removed_display ? `This removes ${drop.sales_removed_display} of ${drop.sales_column ?? "sales"} (${drop.sales_share_display ?? ""} of the total).` : null;

export const dropPreviewNote = (drop: DropCounts | null | undefined) =>
  drop?.sales_removed_display ? `${drop.sales_removed_display} of ${drop.sales_column ?? "sales"} removed (${drop.sales_share_display ?? ""})` : null;

/** True when the values do not prove a day/month order and the user has to choose one. */
export const needsOrder = (s: SuggestedStep) =>
  s.step.operation === "parse_dates" && !s.dates?.order_proven && (s.dates?.readings?.length ?? 0) > 0;

export const ORDER_WORDS: Record<DateOrder, string> = { day_first: "day/month", month_first: "month/day" };

/** False while a ticked row could not be sent: an empty typed value, no column to check, or no date order. */
export function isComplete(s: SuggestedStep, choice: Choice): boolean {
  if (isMoneyStep(s.step.operation)) return moneyStep(s, choice) !== null;
  switch (s.step.operation) {
    case "fill_missing": return chosenFill(s, choice) !== null;
    case "drop_rows_with_missing": return dropColumns(s, choice).length > 0;
    case "parse_dates": return !needsOrder(s) || choice.order !== null;
    default: return true;
  }
}

/** Rows that invent values, remove rows or still need a date order never start ticked. */
export function startsTicked(s: SuggestedStep): boolean {
  if (s.blocked) return false;
  if (s.step.operation === "add_net_sales" || s.step.operation === "add_value_bands") return false;
  if (s.step.operation === "fill_missing") return s.selected && !invents(s.step);
  if (s.step.operation === "drop_rows_with_missing") return false;
  return s.selected && !needsOrder(s);
}

/** The step to send for a row, with the user's method, columns or date order. */
export function chosenStep(s: SuggestedStep, choice: Choice): PrepareStep | null {
  if (!isComplete(s, choice)) return null;
  if (isMoneyStep(s.step.operation)) return moneyStep(s, choice);
  switch (s.step.operation) {
    case "fill_missing": return chosenFill(s, choice)?.step ?? null;
    case "drop_rows_with_missing": return { ...s.step, columns: dropColumns(s, choice) };
    case "parse_dates": return choice.order ? { ...s.step, order: choice.order } : s.step;
    default: return s.step;
  }
}

export type ConsentKey = "empty" | "invented" | "removed";
export interface Consent { key: ConsentKey; text: string }

/** The boxes to tick before applying, from the preview's own counts. */
export function previewConsents(preview: { failed_values: number; steps: { operation: string; rows_removed: number; fill?: FillCounts | null; drop?: DropCounts | null }[] }, locale?: string): Consent[] {
  const fills = preview.steps.filter((e) => e.operation === "fill_missing");
  const drops = preview.steps.filter((e) => e.operation === "drop_rows_with_missing");
  const invented = fills.reduce((sum, e) => sum + (e.fill?.invented_values ?? 0), 0);
  const removed = drops.reduce((sum, e) => sum + e.rows_removed, 0);
  const sales = drops.map((e) => e.drop).find((d) => d?.sales_removed_display);
  const out: Consent[] = [];
  if (preview.failed_values > 0) out.push({ key: "empty", text: `I understand that ${preview.failed_values} values will become empty.` });
  if (invented > 0) out.push({ key: "invented", text: `I understand that ${invented} values will be invented.` });
  if (drops.length > 0) {
    out.push({ key: "removed", text: `I understand that ${locale ? formatRowCount(removed, locale) : removed} rows will be removed${sales ? ` (${sales.sales_removed_display} of ${sales.sales_column ?? "sales"})` : ""}.` });
  }
  return out;
}
