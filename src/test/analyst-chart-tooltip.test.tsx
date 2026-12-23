import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { ChartPointTooltip } from "@/components/analyst/ChartPointTooltip";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import { getChartRows, type PresentedResult } from "@/lib/analyst-result";
import { formatDateAxisTick } from "@/lib/analyst-chart-format";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{Children.map(children, (child) =>
      isValidElement(child) ? cloneElement(child as ReactElement<{ width?: number; height?: number }>, { width: 640, height: 320 }) : child,
    )}</div>,
  };
});

vi.mock("@/hooks/use-datasets", () => ({
  useDatasetVersions: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}));

const spec = (type: "line" | "bar"): PresentedChartSpec => ({
  type, x: type === "line" ? "period_start" : "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: false,
});

function responseWith(result: Partial<PresentedResult>): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
    message_id: "assistant", schema_version: 1, user_message_id: "user", table_rows_total: null,
    answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" },
    result: {
      chart_spec: spec("line"), data: { rows: [] }, dataset_id: "dataset-id", dataset_version_id: "version-id",
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: [], values: {}, date_range: "2026" },
      duration_ms: 10, executed_at: "2026-01-08T00:00:00Z", filters: [], grouping: { grain: "week" }, row_count_used: 2,
      status: "ok", tool_name: "time_series_summary", unit: "currency", warnings: [],
      metric: { agg: "sum", column: "sales_amount" }, ...result,
    },
  };
}

const weeklyRows = Array.from({ length: 60 }, (_, index) => ({
  period_start: new Date(Date.UTC(2026, 0, 5 + index * 7)).toISOString().slice(0, 10), value: 100 + index,
}));
const weeklyLabels = weeklyRows.map((row) => `API ${row.period_start}: CA$${row.value}.00`);

function weeklyResult() {
  return responseWith({
    data: { rows: weeklyRows },
    display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: weeklyLabels, values: {}, date_range: "2026–2027",
      table: { columns: ["period_start", "value"], rows: [["Jan 5, 2026", "CA$100.00"]] } },
  });
}

describe("Shared analyst chart tooltips and headings", () => {
  it("provides the API date and value when a dense line has no visible dots", () => {
    const response = weeklyResult();
    const { container } = render(<AnswerResult response={response} />);
    expect(container.querySelector(".recharts-line-dots circle")).toBeNull();
    const result = response.result!;
    const row = getChartRows(result)?.[0];
    if (!row) throw new Error("Expected the weekly fixture to have a chart row.");
    render(<ChartPointTooltip active payload={[{ payload: row }]} formatLabel={(value) => formatDateAxisTick(value, result.chart_spec, false)} />);
    expect(screen.getByText("Jan 5, 2026")).toBeInTheDocument();
    expect(screen.getByText(weeklyLabels[0]!)).toBeInTheDocument();
  });

  it("shows the same supplied value when a line chart is used with the keyboard", () => {
    const { container } = render(<AnswerResult response={weeklyResult()} />);
    const chart = container.querySelector("[data-chart]");
    expect(chart).toHaveAttribute("tabindex", "0");
    fireEvent.focus(chart!);
    fireEvent.keyDown(chart!, { key: "ArrowRight" });
    expect(screen.getByRole("status")).toHaveTextContent(weeklyLabels[1]!);
  });

  it("provides the supplied category and value for a bar point", () => {
    const response = responseWith({
      chart_spec: spec("bar"), tool_name: "top_bottom_n", grouping: { column: "product_name" },
      data: { rows: [{ key: "Camping tent", value: 900 }, { key: "Mug", value: 100 }] },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["Tent API $900", "Mug API $100"], values: {}, date_range: "2026",
        table: { columns: ["key", "value"], rows: [["Camping tent", "CA$900.00"], ["Mug", "CA$100.00"]] } },
    });
    const row = getChartRows(response.result!)?.[0];
    if (!row) throw new Error("Expected the product fixture to have a chart row.");
    render(<ChartPointTooltip active payload={[{ payload: row }]} />);
    expect(screen.getByText("Camping tent")).toBeInTheDocument();
    expect(screen.getByText("Tent API $900")).toBeInTheDocument();
  });

  it("shows bar categories and supplied values with the keyboard", () => {
    const response = responseWith({
      chart_spec: spec("bar"), tool_name: "top_bottom_n", grouping: { column: "product_name" },
      data: { rows: [{ key: "Camping tent", value: 900 }, { key: "Mug", value: 100 }] },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["Tent API $900", "Mug API $100"], values: {}, date_range: "2026",
        table: { columns: ["key", "value"], rows: [["Camping tent", "CA$900.00"], ["Mug", "CA$100.00"]] } },
    });
    const { container } = render(<AnswerResult response={response} />);
    const chart = container.querySelector("[data-chart]");
    fireEvent.focus(chart!);
    fireEvent.keyDown(chart!, { key: "ArrowDown" });
    const tooltip = screen.getByRole("status");
    expect(tooltip).toHaveTextContent("Mug");
    expect(tooltip).toHaveTextContent("Mug API $100");
  });

  it.each([
    ["week", "Week"], ["month", "Month"], ["day", "Day"],
  ] as const)("uses %s for the time axis and table heading", (grain, heading) => {
    const response = weeklyResult();
    response.result!.grouping = { grain };
    const { container } = render(<AnswerResult response={response} />);
    expect([...container.querySelectorAll(".recharts-label")].map((node) => node.textContent)).toContain(heading);
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument();
  });

  it("uses the grouped column name for the bar axis and table heading", () => {
    const response = responseWith({
      chart_spec: spec("bar"), tool_name: "top_bottom_n", grouping: { column: "product_name" },
      data: { rows: [{ key: "Camping tent", value: 900 }] },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["CA$900.00"], values: {}, date_range: "2026",
        table: { columns: ["key", "value"], rows: [["Camping tent", "CA$900.00"]] } },
    });
    const { container } = render(<AnswerResult response={response} />);
    expect([...container.querySelectorAll(".recharts-label")].map((node) => node.textContent)).toContain("Product name");
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("columnheader", { name: "Product name" })).toBeInTheDocument();
  });
});
