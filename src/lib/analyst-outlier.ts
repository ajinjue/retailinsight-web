import {
  blankLabel, columnHeading, getChartRows, groupingDimension, outlierGrain, resultYLabel, record,
  type ChartRow, type OutlierGrain, type PresentedResult,
} from "@/lib/analyst-result";
import { formatDateAxisTick } from "@/lib/analyst-chart-format";
import type { ResultDisplay } from "@/lib/api/client";

export type Unusual = "high" | "low" | "yes";
type DisplayTable = NonNullable<ResultDisplay["table"]>;
export interface HeadedTable extends DisplayTable { headings: string[] }

export interface OutlierView {
  grain: OutlierGrain | null;
  /** Readable names for the two axes; null keeps the chart's usual label. */
  xLabel: string | null;
  yLabel: string | null;
  rows: ChartRow[] | null;
  focus: { start: string; end: string } | null;
  /** False when the result carries no limits, so nothing was checked. */
  checked: boolean;
  askedText: string | null;
  baselineText: string | null;
  unitPlural: string;
  monthlyTicks: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PLURAL: Record<OutlierGrain, string> = { day: "days", week: "weeks", month: "months", quarter: "quarters" };
const UNUSUAL_COLUMNS = ["direction", "outlier", "side", "unusual", "flag"];

const iso = (value: unknown): value is string => typeof value === "string" && ISO.test(value);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const unusualText = (value: Unusual | undefined) => value === "high" ? "High" : value === "low" ? "Low" : value === "yes" ? "Yes" : "No";

function direction(value: unknown): Unusual | null {
  if (typeof value !== "string") return null;
  if (/high|above|upper/i.test(value)) return "high";
  return /low|below|lower/i.test(value) ? "low" : null;
}

function bound(bounds: Record<string, unknown> | null, names: string[]): number | null {
  for (const name of names) {
    const value = bounds?.[name];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

/** Last calendar day of the period that starts on an ISO date. */
function periodEnd(start: string, grain: OutlierGrain | null): string {
  if (grain === null || grain === "day") return start;
  const [year = 0, month = 1, day = 1] = start.split("-").map(Number);
  const end = grain === "week" ? new Date(Date.UTC(year, month - 1, day + 6))
    : new Date(Date.UTC(year, month - 1 + (grain === "month" ? 1 : 3), day - 1));
  return end.toISOString().slice(0, 10);
}

/** The group an item belongs to; a missing value takes the API's blank label. */
function entryKey(entry: Record<string, unknown>, x: string, blank: string | null): unknown {
  const key = entry[x] ?? entry["key"] ?? entry["period_start"];
  if (key !== undefined && key !== null) return key;
  return blank !== null && (entry[x] === null || entry["key"] === null) ? blank : undefined;
}

function flaggedKeys(data: Record<string, unknown> | null, x: string, blank: string | null): Map<string, Unusual | null> {
  const flagged = new Map<string, Unusual | null>();
  const list = data?.["flagged"];
  if (!Array.isArray(list)) return flagged;
  for (const item of list) {
    const entry = record(item);
    const key = entry ? entryKey(entry, x, blank) : item;
    if (typeof key === "string" || typeof key === "number") flagged.set(String(key), direction(entry?.["direction"] ?? entry?.["side"]));
  }
  return flagged;
}

export function outlierView(result: PresentedResult): OutlierView | null {
  if (result.tool_name !== "outlier_check") return null;
  const data = record(result.data);
  const spec = result.chart_spec;
  const x = spec.x ?? "key";
  const y = spec.y ?? "value";
  const grain = outlierGrain(result);
  const dimension = groupingDimension(result);
  const bounds = record(data?.["bounds"]);
  const upper = bound(bounds, ["upper", "high", "upper_bound", "max"]);
  const lower = bound(bounds, ["lower", "low", "lower_bound", "min"]);
  const flagged = flaggedKeys(data, x, blankLabel(result));
  const rawFocus = record(data?.["focus"]);
  const focus = rawFocus && iso(rawFocus["start"]) && iso(rawFocus["end"]) ? { start: rawFocus["start"], end: rawFocus["end"] } : null;

  const rows = getChartRows(result)?.map((row): ChartRow => {
    const key = row[x];
    const rawKey = row.__rawKey ?? key;
    const value = row[y];
    const known = typeof rawKey === "string" || typeof rawKey === "number" ? String(rawKey) : null;
    const isFlagged = row["outlier"] === true || (known !== null && flagged.has(known));
    const side = direction(row["direction"]) ?? (known !== null ? flagged.get(known) ?? null : null)
      ?? (typeof value === "number" && upper !== null && value > upper ? "high" : typeof value === "number" && lower !== null && value < lower ? "low" : null);
    const asked = !!focus && iso(key) && key <= focus.end && periodEnd(key, grain) >= focus.start;
    return {
      ...row,
      ...(isFlagged ? { __unusual: side ?? "yes" } : {}),
      ...(focus ? { __asked: asked, __askedValue: asked && typeof value === "number" ? value : null } : {}),
    };
  }) ?? null;

  const values = result.display.values;
  const baseStart = values["baseline.start"];
  const baseEnd = values["baseline.end"];
  const monthlyTicks = grain === "month" || grain === "quarter";
  const date = (value: string) => formatDateAxisTick(value, spec, monthlyTicks);
  return {
    grain, rows, focus, monthlyTicks,
    xLabel: grain ? capital(grain) : dimension ? columnHeading(dimension) : null,
    yLabel: resultYLabel(result),
    checked: !Object.hasOwn(data ?? {}, "bounds") || bounds !== null,
    askedText: !focus ? null : result.display.date_range
      ?? (focus.start === focus.end ? date(focus.start) : `${date(focus.start)} to ${date(focus.end)}`),
    baselineText: baseStart && baseEnd ? (baseStart === baseEnd ? baseStart : `${baseStart} to ${baseEnd}`) : baseStart ?? baseEnd ?? null,
    unitPlural: grain ? PLURAL[grain] : "periods",
  };
}

function pointRow(row: ChartRow, view: OutlierView, result: PresentedResult, earlier: boolean): string[] {
  const key = row[result.chart_spec.x ?? "key"];
  const status = !view.checked ? "Not checked" : unusualText(row.__unusual);
  return [formatDateAxisTick(key, result.chart_spec, view.monthlyTicks), row.__pointLabel ?? "—", earlier ? unusualText(row.__unusual) : status];
}

/** Tables for a result with an asked period, built only from data.values and display.point_labels. */
export function focusTables(result: PresentedResult, view: OutlierView): { asked: HeadedTable; earlier: HeadedTable | null } | null {
  if (!view.focus || !view.rows) return null;
  const columns = ["period", "value", "unusual"];
  const headings = [view.xLabel ?? "Period", view.yLabel ?? "Value", "Unusual?"];
  const earlier = view.rows.filter((row) => !row.__asked && row.__unusual).map((row) => pointRow(row, view, result, true));
  return {
    asked: { columns, headings, rows: view.rows.filter((row) => row.__asked).map((row) => pointRow(row, view, result, false)) },
    earlier: earlier.length ? { columns, headings, rows: earlier } : null,
  };
}

/** The table shown when nothing is drawn. The API table lists flagged groups only, so a single unflagged value is shown from its own point. */
export function primaryOutlierTable(result: PresentedResult, view: OutlierView): HeadedTable | null {
  const table = outlierTable(result, view);
  const only = view.rows?.length === 1 ? view.rows[0] : undefined;
  if (!only || (!view.focus && table?.rows.length)) return table;
  return {
    columns: ["period", "value", "unusual"], headings: [view.xLabel ?? "Period", view.yLabel ?? "Value", "Unusual?"],
    rows: [pointRow(only, view, result, false)],
  };
}

/** The API table without "Asked", with the grouping's name and a High or Low column. */
export function outlierTable(result: PresentedResult, view: OutlierView): HeadedTable | null {
  const table = result.display.table;
  if (!table) return null;
  const x = result.chart_spec.x ?? "key";
  const data = record(result.data);
  const flagged = Array.isArray(data?.["flagged"]) ? data["flagged"] : [];
  const source = flagged.length >= table.rows.length && flagged.every((item) => record(item)) ? flagged
    : view.rows && view.rows.length === table.rows.length ? view.rows : null;
  const byKey = new Map((view.rows ?? []).map((row) => [String(row.__rawKey ?? row[x]), row.__unusual]));
  const statusOf = (index: number, cell: string | undefined): string | null => {
    const entry = record(source?.[index]);
    const key = entry ? entryKey(entry, x, blankLabel(result)) : undefined;
    const known = key !== undefined && byKey.has(String(key)) ? byKey.get(String(key)) : undefined;
    const fromCell = direction(cell);
    if (fromCell) return unusualText(fromCell);
    if (entry && key !== undefined && byKey.has(String(key))) return unusualText(known);
    return cell === undefined ? null : /^(true|yes)$/i.test(cell) ? "Yes" : /^(false|no)$/i.test(cell) ? "No" : cell;
  };
  const keep = table.columns.map((column, index) => ({ column, index })).filter(({ column }) => column.toLowerCase() !== "asked");
  const unusualAt = keep.findIndex(({ column }) => UNUSUAL_COLUMNS.includes(column.toLowerCase()));
  const added = unusualAt < 0 ? table.rows.map((_, index) => statusOf(index, undefined)) : [];
  const append = unusualAt < 0 && added.length > 0 && added.every((value) => value !== null);
  return {
    columns: [...keep.map(({ column }) => column), ...(append ? ["unusual"] : [])],
    headings: [...keep.map(({ column }, position) => position === unusualAt ? "Unusual?"
      : column === (result.chart_spec.y ?? "value") && view.yLabel ? view.yLabel
      : (column === x || column === "key") && view.xLabel ? view.xLabel : columnHeading(column)), ...(append ? ["Unusual?"] : [])],
    rows: table.rows.map((row, rowIndex) => [
      ...keep.map(({ index }, position) => position === unusualAt ? statusOf(rowIndex, row[index] ?? "") ?? "" : row[index] ?? ""),
      ...(append ? [added[rowIndex] ?? ""] : []),
    ]),
  };
}
