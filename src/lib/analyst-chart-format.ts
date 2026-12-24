import type { PresentedChartSpec } from "@/lib/api/client";
import type { ChartRow } from "@/lib/analyst-result";

function numeric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Axis ticks are the only result values formatted in the browser. */
export function formatAxisTick(value: unknown, spec: PresentedChartSpec, compact = false): string {
  if (!numeric(value)) return "";
  if (spec.unit === "percent") {
    return new Intl.NumberFormat(spec.locale, { style: "percent", maximumFractionDigits: compact ? 1 : 3 }).format(value / 100);
  }
  const options: Intl.NumberFormatOptions = spec.unit === "currency"
    ? { style: "currency", currency: spec.currency, maximumFractionDigits: compact ? 1 : 2, ...(compact ? { notation: "compact" as const } : {}) }
    : { maximumFractionDigits: compact ? 1 : spec.unit === "count" ? 0 : 3, ...(compact ? { notation: "compact" as const } : {}) };
  try {
    return new Intl.NumberFormat(spec.locale, options).format(value);
  } catch {
    return new Intl.NumberFormat(spec.locale, { maximumFractionDigits: 3, ...(compact ? { notation: "compact" as const } : {}) }).format(value);
  }
}

export function shouldCompactAxis(values: unknown[], spec: PresentedChartSpec): boolean {
  return values.some((value) => numeric(value) && formatAxisTick(value, spec).length > 10);
}

/** Includes room for the vertical axis title as well as its longest tick. */
export function numericAxisWidth(values: unknown[], spec: PresentedChartSpec, compact: boolean): number {
  const longest = values.reduce<number>((length, value) => Math.max(length, formatAxisTick(value, spec, compact).length), 0);
  return Math.min(168, Math.max(76, Math.ceil(longest * 7) + 34));
}

export function categoryAxisWidth(rows: ChartRow[], key: string): number {
  const longest = rows.reduce((length, row) => {
    const value = row[key];
    return Math.max(length, typeof value === "string" ? Math.min(value.length, 24) : String(value ?? "").length);
  }, 0);
  return Math.min(180, Math.max(96, Math.ceil(longest * 7) + 34));
}

export function monthlyDateAxis(rows: ChartRow[], key: string, grouping: Record<string, unknown> | null | undefined): boolean {
  const clue = ["grain", "granularity", "period", "interval", "frequency", "bucket", "time_grain"]
    .map((field) => grouping?.[field])
    .find((value): value is string => typeof value === "string");
  if (clue) return clue.toLowerCase().includes("month");
  const dates = rows.map((row) => row[key]).filter((value): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value));
  return dates.length > 1 && dates.every((value) => value.endsWith("-01"));
}

/** ISO calendar dates are formatted in UTC so the displayed day never shifts. */
export function formatDateAxisTick(value: unknown, spec: PresentedChartSpec, monthly: boolean): string {
  if (typeof value !== "string") return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return value;
  const options: Intl.DateTimeFormatOptions = monthly
    ? { month: "short", year: "numeric", timeZone: "UTC" }
    : { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" };
  try {
    return new Intl.DateTimeFormat(spec.locale, options).format(date);
  } catch {
    return value;
  }
}

export function formatRowCount(value: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  } catch {
    return new Intl.NumberFormat("en-CA", { maximumFractionDigits: 0 }).format(value);
  }
}
