import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import type { QuestionResponse } from "@/lib/api/client";
import { columnHeading, metricLabel, resultTitle, unitLabel } from "@/lib/analyst-result";
import { formatAxisTick } from "@/lib/analyst-chart-format";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{Children.map(children, (child) =>
    isValidElement(child) ? cloneElement(child as ReactElement<{ width?: number; height?: number }>, { width: 640, height: 320 }) : child,
  )}</div> };
});
vi.mock("@/hooks/use-datasets", () => ({ useDatasetVersions: () => ({ data: [], isPending: false, isError: false }) }));

function answer(type: "bar" | "line" = "bar"): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer", message_id: "assistant",
    schema_version: 1, user_message_id: "user", table_rows_total: null,
    answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" },
    result: {
      chart_spec: { type, x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "percent", sorted: false },
      dataset_id: "d", dataset_version_id: "v", duration_ms: 10, executed_at: "2026-12-24T00:00:00Z", filters: [],
      grouping: type === "bar" ? { column: "category" } : { grain: "month" }, metric: { agg: "ratio", column: "gross_margin_pct" },
      row_count_used: 2, status: "ok", tool_name: type === "bar" ? "group_by_dimension" : "time_series_summary", unit: "percent", warnings: [],
      data: { rows: [{ key: type === "bar" ? "tent" : "2026-01-01", value: 20 }, { key: type === "bar" ? "mug" : "2026-02-01", value: 40 }] },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["20.00% API", "40.00% API"], values: {},
        table: { columns: ["key", "value"], rows: [["Tent", "20.00% API"], ["Mug", "40.00% API"]] } },
    },
  };
}

describe("Money result presentation", () => {
  it("draws gross margin bars highest first with their API labels and percent axis", () => {
    const response = answer();
    const { container } = render(<AnswerResult response={response} />);
    expect(screen.getByText("Gross margin % by Category", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Unit: %", { exact: true })).toBeInTheDocument();
    expect([...container.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick-value")].map((el) => el.textContent)).toEqual(["Mug", "Tent"]);
    expect([...container.querySelectorAll(".recharts-label-list text")].map((el) => el.textContent)).toEqual(["40.00% API", "20.00% API"]);
    expect([...container.querySelectorAll(".recharts-xAxis .recharts-cartesian-axis-tick-value")].every((el) => el.textContent?.includes("%"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("table")).toHaveTextContent("Tent20.00% APIMug40.00% API");
  });
  it("draws a monthly gross margin line with percent axis ticks", () => {
    const { container } = render(<AnswerResult response={answer("line")} />);
    expect(screen.getByText("Gross margin % by Month", { exact: true })).toBeInTheDocument();
    const ticks = [...container.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick-value")];
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.every((el) => el.textContent?.includes("%"))).toBe(true);
    expect(container.querySelector(".recharts-line-curve")).not.toBeNull();
  });
  it("uses locale percent signs without multiplying 0–100 values", () => {
    const spec = answer().result!.chart_spec;
    expect(formatAxisTick(40, spec)).toBe("40%");
    expect(formatAxisTick(40, { ...spec, locale: "fr-CA" })).toBe("40\u00a0%");
    expect(formatAxisTick(1.2, spec)).toBe("1.2%");
  });
  it("uses readable ratio names in titles and Metric without ratio of", () => {
    const result = answer().result!;
    expect(columnHeading("gross_margin_pct")).toBe("Gross margin %");
    expect(columnHeading("unit_price_calc")).toBe("Unit price");
    expect(metricLabel(result)).toBe("Gross margin %");
    expect(unitLabel(result)).toBe("Unit: %");
    expect(resultTitle({ ...result, metric: { agg: "ratio", column: "unit_price_calc" }, grouping: { grain: "month" } })).toBe("Average unit price by Month");
  });
});