import { describe, expect, it } from "vitest";
import { getChartRows, type PresentedResult } from "@/lib/analyst-result";
import type { PresentedChartSpec } from "@/lib/api/client";

const spec: PresentedChartSpec = { type: "bar", x: "key", y: "value", locale: "fr-CA", currency: "CAD", unit: "currency", sorted: false };

function result(table: NonNullable<PresentedResult["display"]["table"]> | null): PresentedResult {
  return {
    chart_spec: spec, data: { rows: [{ key: true, value: 20 }, { key: false, value: 80 }] },
    dataset_id: "d", dataset_version_id: "v", display: {
      locale: "fr-CA", currency: "CAD", derived_notes: [], point_labels: ["20 $ CA", "80 $ CA"], values: {}, date_range: null, table,
    },
    duration_ms: 1, executed_at: "2026-01-01", filters: [], grouping: { column: "is_weekend" }, row_count_used: 100,
    status: "ok", tool_name: "group_by_dimension", unit: "currency", warnings: [], metric: { agg: "sum", column: "sales_amount" },
  };
}

describe("display-table chart categories", () => {
  it("uses translated display cells by row index, never rank or raw boolean keys", () => {
    const chart = getChartRows(result({ columns: ["rank", "key", "value"], rows: [["2", "Weekdays", "80 $ CA"], ["1", "Weekend", "20 $ CA"]] }));
    expect(chart?.map((row) => row["key"])).toEqual(["Weekdays", "Weekend"]);
    expect(chart?.map((row) => row.__pointLabel)).toEqual(["20 $ CA", "80 $ CA"]);
    expect(chart?.map((row) => row.__rawKey)).toEqual([true, false]);
  });

  it("keeps every weekday's own value and point label regardless of rank", () => {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const ranks = ["6", "7", "5", "4", "2", "1", "3"];
    const values = [4327.53, 4311.61, 4934.02, 5317.54, 6292.11, 6897.71, 6137.46];
    const labels = ["Monday: CA$4,327.53", "Tuesday: CA$4,311.61", "Wednesday: CA$4,934.02", "Thursday: CA$5,317.54",
      "Friday: CA$6,292.11", "Saturday: CA$6,897.71", "Sunday: CA$6,137.46"];
    const base = result({ columns: ["rank", "key", "value"], rows: days.map((day, index) => [ranks[index] ?? "", day, labels[index] ?? ""]) });
    const chart = getChartRows({ ...base, data: { rows: days.map((day, index) => ({ key: day, value: values[index] })) },
      display: { ...base.display, point_labels: labels } });
    expect(chart?.map((row) => [row["key"], row["value"], row.__pointLabel])).toEqual(days.map((day, index) => [day, values[index], labels[index]]));
  });

  it("uses French month names exactly as supplied", () => {
    const chart = getChartRows(result({ columns: ["key", "value"], rows: [["samedi", "20 $ CA"], ["juin", "80 $ CA"]] }));
    expect(chart?.map((row) => row.__name)).toEqual(["samedi", "juin"]);
  });

  it("does not draw raw group keys when display labels are missing or incomplete", () => {
    expect(getChartRows(result(null))).toBeNull();
    expect(getChartRows(result({ columns: ["key", "value"], rows: [["Weekend", "20 $ CA"]] }))).toBeNull();
  });
});
