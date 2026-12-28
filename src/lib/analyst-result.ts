import type { QuestionResponse } from "@/lib/api/client";
import { displayGroups } from "@/lib/analyst-display-groups";

export type PresentedResult = NonNullable<QuestionResponse["result"]>;
export type ChartRow = Record<string, unknown> & {
  __pointLabel?: string; __name?: string; __unusual?: "high" | "low" | "yes"; __asked?: boolean; __askedValue?: number | null;
  /** Raw key retained only for matching unusual-value flags, never for a visible group label. */
  __rawKey?: unknown;
};

const HEADINGS: Record<string, string> = {
  key: "Category", value: "Value", rows: "Rows", share_pct: "Share", period_start: "Period",
  rank: "Rank", value_a: "Current", value_b: "Previous", pct_change: "Change %",
  gross_margin_pct: "Gross margin %", unit_price_calc: "Unit price",
};
const AGGREGATIONS: Record<string, string> = {
  sum: "Total", mean: "Average", median: "Median", count: "Count", count_distinct: "Distinct count",
  min: "Minimum", max: "Maximum",
};

export function columnHeading(key: string): string {
  return HEADINGS[key] ?? readableKey(key);
}

/** Readable words for a data key, display only: product_name → "Product name". */
export function readableKey(key: string): string {
  const words = key.replace(/[_-]+/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim().replace(/\s+/g, " ").toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

export function toolLabel(tool: string): string {
  const labels: Record<string, string> = {
    aggregate_metric: "Total or average", compare_periods: "Period comparison", correlation_check: "Correlation",
    dataset_overview: "Dataset overview", duplicate_report: "Duplicate check", group_by_dimension: "Breakdown by group",
    missingness_report: "Missing data check", outlier_check: "Unusual values", time_series_summary: "Trend over time",
    top_bottom_n: "Top and bottom items",
  };
  return labels[tool] ?? readableKey(tool);
}

export function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function numeric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** The API's own text for a group with no value, or null when it sent none. */
export function blankLabel(result: PresentedResult): string | null {
  const label = result.display.blank_label;
  return typeof label === "string" && label.trim() ? label : null;
}

const MIN_CHART_ROWS = 2;
const ROW_CHARTS = ["bar", "donut", "line"];

/** The raw rows a bar, donut or line would draw; null for every other result. */
function chartSource(result: PresentedResult): unknown[] | null {
  if (!ROW_CHARTS.includes(result.chart_spec.type)) return null;
  const source = record(result.data)?.[result.tool_name === "outlier_check" ? "values" : "rows"];
  return Array.isArray(source) ? source : null;
}

/** One category or one point: a complete answer, but never a chart, whatever type the API or an old saved answer names. */
export function hasSingleChartRow(result: PresentedResult): boolean {
  return chartSource(result)?.length === 1;
}

/** One result row that answer pages keep behind View data; story cards use hasSingleChartRow instead. */
export function hasSingleAnswerRow(result: PresentedResult): boolean {
  const type = result.chart_spec.type;
  if (type === "kpi" || type === "scatter") return false;
  if (result.tool_name === "outlier_check") {
    const values = record(result.data)?.["values"];
    return Array.isArray(values) && values.length === 1;
  }
  if (hasSingleChartRow(result)) return true;
  return type === "table" && result.display.table?.rows.length === 1;
}

/** Returns null unless every supplied row can be drawn without inventing values. */
export function getChartRows(result: PresentedResult): ChartRow[] | null {
  const { x, y, type } = result.chart_spec;
  if (!x || !y || type === "kpi" || type === "scatter" || type === "table") return null;
  const source = chartSource(result);
  if (!source || source.length === 0) return null;
  const blank = blankLabel(result);
  const categorical = type === "bar" || type === "donut";
  const groups = categorical ? displayGroups(result, source, x) : null;
  if (categorical && !groups) return null;
  const entries = groups ?? source.map((value, sourceIndex) => ({ source: value, sourceIndex, label: null }));
  const rows: ChartRow[] = [];
  for (const entry of entries) {
    const row = record(entry.source);
    if (!row || !Object.hasOwn(row, x) || !Object.hasOwn(row, y)) return null;
    // A group with no value keeps its place as a category, named by the API; a line still needs dates.
    const isBlank = row[x] === null && blank !== null && type !== "line";
    if (!isBlank && (row[x] === null || (type === "line" && !(typeof row[x] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row[x]))))) return null;
    if (row[y] !== null && !numeric(row[y])) return null;
    if (type !== "line" && !numeric(row[y])) return null;
    const pointLabel = result.display.point_labels[entry.sourceIndex];
    const name = entry.label ?? (isBlank ? blank : row[x]);
    rows.push({
      ...row,
      ...(entry.label !== null ? { [x]: entry.label, __rawKey: row[x] } : isBlank ? { [x]: blank } : {}),
      ...(pointLabel ? { __pointLabel: pointLabel } : {}),
      ...(typeof name === "string" ? { __name: name } : {}),
    });
  }
  return rows.slice(0, 1_000);
}

export function getScatterRows(result: PresentedResult): ChartRow[] | null {
  const { x, y, type } = result.chart_spec;
  if (!x || !y || type !== "scatter") return null;
  const points = record(result.data)?.["points"];
  if (!Array.isArray(points) || points.length === 0) return null;
  const rows: ChartRow[] = [];
  for (const point of points.slice(0, 1_000)) {
    if (!Array.isArray(point) || !numeric(point[0]) || !numeric(point[1])) return null;
    rows.push({ [x]: point[0], [y]: point[1] });
  }
  return rows;
}

/** The one rule for drawing a chart: bars and donuts need two categories, lines two points. */
export function hasDrawableChart(result: PresentedResult): boolean {
  if (result.chart_spec.type === "kpi") return !!result.display.kpi;
  if (result.chart_spec.type === "table") return !!result.display.table;
  if (result.chart_spec.type === "scatter") return !!getScatterRows(result);
  return (chartSource(result)?.length ?? 0) >= MIN_CHART_ROWS && !!getChartRows(result);
}

export function resultTitle(result: PresentedResult): string {
  if (result.tool_name === "correlation_check") return correlationTitle(result);
  const metric = result.metric;
  const grain = result.tool_name === "outlier_check" ? outlierGrain(result) : null;
  if (grain && metric) return `${outlierMetricLabel(result)} by ${grain}`;
  const metricText = (metric ? metricLabel(result) : null) ?? toolLabel(result.tool_name);
  const trendGrain = record(result.grouping)?.["grain"];
  const dimension = groupingDimension(result) ?? (typeof trendGrain === "string" ? trendGrain : null) ?? result.chart_spec.x;
  return dimension && dimension !== metric?.column ? `${metricText} by ${columnHeading(dimension)}` : metricText;
}

/** Readable metric wording, including the API's per-day normalisation when supplied. */
export function metricLabel(result: PresentedResult): string | null {
  const metric = result.metric;
  if (!metric) return null;
  const aggregation = AGGREGATIONS[metric.agg] ?? metric.agg;
  const name = columnHeading(metric.column);
  if (metric.agg === "ratio") return metric.column === "unit_price_calc" ? "Average unit price" : name;
  if (record(result.grouping)?.["normalise"] === "per_day") {
    return metric.agg === "sum" ? `${name} per day` : `${aggregation} of ${name} per day`;
  }
  return `${aggregation} of ${name}`;
}

/** Outlier sums omit Total; every other aggregation keeps its meaning. */
export function outlierMetricLabel(result: PresentedResult): string | null {
  const metric = result.metric;
  if (!metric) return null;
  const name = columnHeading(metric.column);
  if (metric.agg === "ratio") return metric.column === "unit_price_calc" ? "Average unit price" : name;
  return metric.agg === "sum" ? name : `${AGGREGATIONS[metric.agg] ?? metric.agg} of ${name}`;
}

/** Display only: identify the plotted measure without altering any supplied value. */
export function resultYLabel(result: PresentedResult): string | null {
  if (result.chart_spec.type === "scatter") return null;
  const metric = result.metric;
  if (!metric?.column?.trim()) return null;
  const field = result.chart_spec.y ?? "value";
  const change = ["change", "delta", "abs_change", "absolute_change", "difference", "pct_change", "change_pct"].includes(field);
  const isMetric = ["value", "value_a", "value_b", metric.column].includes(field);
  let name = result.tool_name === "outlier_check" ? outlierMetricLabel(result)
    : metric.agg === "sum" ? columnHeading(metric.column) : metricLabel(result);
  if (!name) return null;
  if (result.tool_name !== "outlier_check" && record(result.grouping)?.["normalise"] === "per_day" && !name.endsWith(" per day")) name += " per day";
  if (change) name = `Change in ${columnHeading(metric.column)}`;
  else if (!isMetric) name = columnHeading(field);
  let unit = result.unit || result.chart_spec.unit;
  if (!isMetric && !change) unit = /(^|_)(pct|percent|share)($|_)/.test(field) ? "percent" : null;
  if (isMetric && ["count", "count_distinct"].includes(metric.agg)) unit = "count";
  const currency = result.display.currency || result.chart_spec.currency;
  const suffix = unit === "currency" && currency ? currency : unit === "percent" ? change ? "points" : "%" : null;
  // Readable ratio names can already end in %, so include the unit only once.
  if (suffix === "%" || suffix === "points") name = name.replace(/\s*%$/, "");
  return suffix ? `${name} (${suffix})` : name;
}

/** The column a result is grouped by, when the result names one. */
export function groupingDimension(result: PresentedResult): string | null {
  const grouping = record(result.grouping);
  const candidate = grouping?.["column"] ?? grouping?.["dimension"] ?? grouping?.["by"];
  return typeof candidate === "string" && candidate ? candidate : null;
}

/** Shared axis/table name for a grouped column or a time grain. */
export function resultXLabel(result: PresentedResult): string | null {
  const dimension = groupingDimension(result);
  if (dimension) return columnHeading(dimension);
  const grain = record(result.grouping)?.["grain"];
  return grain === "day" || grain === "week" || grain === "month" || grain === "quarter" ? readableKey(grain) : null;
}

export function resultTableHeadings(result: PresentedResult): string[] | undefined {
  const table = result.display.table;
  const label = resultXLabel(result);
  const valueLabel = resultYLabel(result);
  if (!table || (!label && !valueLabel)) return undefined;
  const x = result.chart_spec.x ?? "key";
  const y = result.chart_spec.y ?? "value";
  return table.columns.map((column) => column === x && label ? label : column === y && valueLabel ? valueLabel : columnHeading(column));
}

export type OutlierGrain = "day" | "week" | "month" | "quarter";

export function outlierGrain(result: PresentedResult): OutlierGrain | null {
  const grain = record(result.grouping)?.["grain"];
  return grain === "day" || grain === "week" || grain === "month" || grain === "quarter" ? grain : null;
}

function correlationTitle(result: PresentedResult): string {
  const grouping = record(result.grouping);
  const x = grouping?.["x"];
  const y = grouping?.["y"];
  return typeof x === "string" && x && typeof y === "string" && y ? `Correlation: ${columnHeading(x)} and ${columnHeading(y)}` : "Correlation";
}

export function unitLabel(result: PresentedResult): string | null {
  const unit = result.unit ?? result.chart_spec.unit;
  if (unit === "currency") return `Currency: ${result.display.currency || result.chart_spec.currency}`;
  if (unit === "count") return "Unit: Count";
  if (unit === "ratio") return "Unit: Ratio";
  if (unit === "percent") return "Unit: %";
  return null;
}

export function shortName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.length > 24 ? `${value.slice(0, 23)}…` : value;
}

/** A concise, non-visual summary containing only API-provided display strings. */
export function chartSummary(result: PresentedResult): string {
  const kpi = result.display.kpi;
  const kpiText = kpi ? Object.values(kpi).filter((value): value is string => typeof value === "string") : [];
  const labels = result.display.point_labels.filter(Boolean).slice(0, 12);
  const values = Object.entries(result.display.values).map(([key, value]) => `${columnHeading(key)}: ${value}`);
  const summary = [...kpiText, ...labels, ...values].join("; ");
  return summary || "The formatted result is available under View data.";
}
