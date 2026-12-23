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
  it("uses translated display cells in table order, never raw boolean keys", () => {
    const chart = getChartRows(result({ columns: ["rank", "key", "value"], rows: [["2", "Weekdays", "80 $ CA"], ["1", "Weekend", "20 $ CA"]] }));
    expect(chart?.map((row) => row["key"])).toEqual(["Weekdays", "Weekend"]);
    expect(chart?.map((row) => row.__pointLabel)).toEqual(["80 $ CA", "20 $ CA"]);
    expect(chart?.map((row) => row.__rawKey)).toEqual([false, true]);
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
