import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";

export type PresentedResult = NonNullable<QuestionResponse["result"]>;
export type ChartRow = Record<string, unknown> & { __pointLabel?: string; __name?: string };

const HEADINGS: Record<string, string> = {
  key: "Category", value: "Value", rows: "Rows", share_pct: "Share", period_start: "Period",
  rank: "Rank", value_a: "Current", value_b: "Previous", pct_change: "Change %",
};
const AGGREGATIONS: Record<string, string> = {
  sum: "Total", mean: "Average", median: "Median", count: "Count", count_distinct: "Distinct count",
  min: "Minimum", max: "Maximum",
};

export function columnHeading(key: string): string {
  return HEADINGS[key] ?? key;
}

export function toolLabel(tool: string): string {
  const labels: Record<string, string> = {
    outlier_check: "Outlier check", period_comparison: "Period comparison", correlation: "Correlation",
    category_share: "Category share", top_n: "Top items", time_series: "Sales over time",
  };
  return labels[tool] ?? tool.replaceAll("_", " ");
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function numeric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Returns null unless every supplied row can be drawn without inventing values. */
export function getChartRows(result: PresentedResult): ChartRow[] | null {
  const { x, y, type } = result.chart_spec;
  if (!x || !y || type === "kpi" || type === "scatter" || type === "table") return null;
  const data = record(result.data);
  const source = data?.[result.tool_name === "outlier_check" ? "values" : "rows"];
  if (!Array.isArray(source) || source.length === 0) return null;
  const rows: ChartRow[] = [];
  for (const [index, value] of source.entries()) {
    const row = record(value);
    if (!row || !Object.hasOwn(row, x) || !Object.hasOwn(row, y)) return null;
    if (row[x] === null || (type === "line" && !(typeof row[x] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row[x])))) return null;
    if (row[y] !== null && !numeric(row[y])) return null;
    if (type !== "line" && !numeric(row[y])) return null;
    const pointLabel = result.display.point_labels[index];
    const name = row[x];
    rows.push({
      ...row,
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

export function hasDrawableChart(result: PresentedResult): boolean {
  if (result.chart_spec.type === "kpi") return !!result.display.kpi;
  if (result.chart_spec.type === "table") return !!result.display.table;
  if (result.chart_spec.type === "scatter") return !!getScatterRows(result);
  return !!getChartRows(result);
}

export function resultTitle(result: PresentedResult): string {
  const metric = result.metric;
  const metricText = metric ? `${AGGREGATIONS[metric.agg] ?? metric.agg} of ${columnHeading(metric.column)}` : toolLabel(result.tool_name);
  const grouping = record(result.grouping);
  const candidate = grouping?.["column"] ?? grouping?.["dimension"] ?? grouping?.["by"];
  const dimension = typeof candidate === "string" ? candidate : result.chart_spec.x;
  return dimension && dimension !== metric?.column ? `${metricText} by ${columnHeading(dimension)}` : metricText;
}

export function unitLabel(result: PresentedResult): string | null {
  const unit = result.unit ?? result.chart_spec.unit;
  if (unit === "currency") return `Currency: ${result.display.currency || result.chart_spec.currency}`;
  if (unit === "count") return "Unit: Count";
  if (unit === "ratio") return "Unit: Ratio";
  return null;
}

/** Axis ticks are the only browser-formatted values in a result. */
export function formatAxisTick(value: unknown, spec: PresentedChartSpec): string {
  if (!numeric(value)) return "";
  const unit = spec.unit;
  const options: Intl.NumberFormatOptions = unit === "currency"
    ? { style: "currency", currency: spec.currency, maximumFractionDigits: 2 }
    : unit === "count" ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 3 };
  try {
    return new Intl.NumberFormat(spec.locale, options).format(value);
  } catch {
    return new Intl.NumberFormat(spec.locale, { maximumFractionDigits: 3 }).format(value);
  }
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
