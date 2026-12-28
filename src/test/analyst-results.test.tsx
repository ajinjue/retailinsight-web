import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerCard } from "@/components/analyst/AnswerCard";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { ChatTranscript } from "@/components/analyst/ChatTranscript";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import type { PresentedResult } from "@/lib/analyst-result";
import { formatAxisTick, numericAxisWidth } from "@/lib/analyst-chart-format";
import type { ConversationMessage } from "@/lib/analyst";
import { api } from "@/lib/api/client";
import { saveBlob } from "@/lib/download";
import { waitFor } from "@testing-library/react";
vi.mock("@/lib/download", () => ({ saveBlob: vi.fn() }));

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
  useDatasetVersions: () => ({ data: [{ id: "version-id", version_no: 3 }], isPending: false, isError: false, refetch: vi.fn() }),
}));

const spec = (type: PresentedChartSpec["type"], x = "key", y = "value"): PresentedChartSpec => ({
  type, x, y, locale: "en-CA", currency: "CAD", unit: "currency", sorted: false,
});

const baseResult: PresentedResult = {
  chart_spec: spec("line", "period_start"), data: { rows: [] }, dataset_id: "dataset-id", dataset_version_id: "version-id",
  display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: [], values: {}, date_range: "1–7 Jan 2026" },
  duration_ms: 10, executed_at: "2026-01-08T00:00:00Z", filters: [], grouping: { column: "key" }, row_count_used: 2,
  status: "ok", tool_name: "time_series", unit: "currency", warnings: [],
  metric: { agg: "sum", column: "value" },
};

function responseWith(result: Partial<PresentedResult>): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
    message_id: "assistant", schema_version: 1, user_message_id: "user", table_rows_total: null,
    answer: { headline: "Headline", details: ["Detail"], caveats: [], explanation_source: "ai" },
    result: { ...baseResult, ...result },
  };
}

const renderResult = (result: Partial<PresentedResult>) => render(<AnswerResult response={responseWith(result)} />);

describe("Analyst result charts", () => {
  it("shows a KPI and its comparison using display strings", () => {
    renderResult({ chart_spec: spec("kpi"), display: { ...baseResult.display, kpi: {
      value: "CA$1,234.50", change: "+CA$100.00", pct_change: "+8.8%", percent: "42%", period: "This week", base_period: "Last week",
    } } });
    expect(screen.getByText("CA$1,234.50")).toBeInTheDocument();
    expect(screen.getByText("+8.8%")).toBeInTheDocument();
    expect(screen.getByText("Last week")).toBeInTheDocument();
  });

  it("draws a line chart without shifting ISO calendar dates", () => {
    const { container } = renderResult({ chart_spec: spec("line", "period_start"), data: { rows: [
      { period_start: "2026-01-01", value: 10 }, { period_start: "2026-01-02", value: null },
    ] }, display: { ...baseResult.display, point_labels: ["1 Jan: CA$10.00", "2 Jan: —"] } });
    expect(container.querySelector(".recharts-line-curve")).not.toBeNull();
    expect(screen.getByRole("img", { name: /1 Jan: CA\$10\.00/ })).toBeInTheDocument();
  });

  it("formats monthly and daily ISO dates in the result locale without a time-zone shift", () => {
    const monthly = renderResult({ grouping: { period: "month" }, data: { rows: [
      { period_start: "2025-08-01", value: 10 }, { period_start: "2025-09-01", value: 20 },
    ] } });
    expect(screen.getByText("Aug 2025")).toBeInTheDocument();
    monthly.unmount();
    const daily = renderResult({ grouping: { period: "day" }, data: { rows: [
      { period_start: "2025-08-01", value: 10 }, { period_start: "2025-08-02", value: 20 },
    ] } });
    expect(daily.container.querySelector(".recharts-xAxis")?.textContent).toContain("Aug 1, 2025");
  });

  it("uses straight line segments rather than curves between values", () => {
    const { container } = renderResult({ data: { rows: [
      { period_start: "2026-01-01", value: 10 }, { period_start: "2026-01-02", value: 30 }, { period_start: "2026-01-03", value: 20 },
    ] } });
    expect(container.querySelector(".recharts-line-curve")?.getAttribute("d")).not.toContain("C");
  });

  it("compacts long currency ticks and reserves more width for longer labels", () => {
    const xof = { ...spec("line"), currency: "XOF" };
    expect(formatAxisTick(240000, xof, true)).toBe("F\u202fCFA\u00a0240K");
    expect(numericAxisWidth([240000], xof, false)).toBeGreaterThan(numericAxisWidth([20], xof, false));
  });

  it("draws negative bars with a zero reference and formatted bar labels", () => {
    const { container } = renderResult({ chart_spec: spec("bar"), data: { rows: [{ key: "Returns", value: -20 }, { key: "Refunds", value: -5 }] },
      display: { ...baseResult.display, point_labels: ["Returns: -CA$20.00", "Refunds: -CA$5.00"], table: { columns: ["key", "value"], rows: [["Returns", "-CA$20.00"], ["Refunds", "-CA$5.00"]] } } });
    expect(container.querySelector('line[stroke="var(--muted-foreground)"]')).not.toBeNull();
    expect(screen.getByText("Returns: -CA$20.00")).toBeInTheDocument();
  });

  it("names every donut slice in its legend", () => {
    renderResult({ chart_spec: spec("donut"), data: { rows: [{ key: "Online", value: 10 }, { key: "Store", value: 5 }] },
      display: { ...baseResult.display, point_labels: ["Online: 66.7%", "Store: 33.3%"],
        table: { columns: ["key", "value"], rows: [["Online", "66.7%"], ["Store", "33.3%"]] } } });
    expect(screen.getByRole("list", { name: "Category legend" })).toHaveTextContent("Online");
    expect(screen.getByRole("list", { name: "Category legend" })).toHaveTextContent("Store");
  });

  it("draws scatter points and shows the supplied coefficient unchanged", () => {
    const { container } = renderResult({ chart_spec: spec("scatter", "value_a", "value_b"), data: { points: [[1, 2], [3, 4]] },
      display: { ...baseResult.display, locale: "fr-CA", values: { coefficient: "0,82" } } });
    expect(container.querySelector(".recharts-scatter")).not.toBeNull();
    expect(screen.getByText("0,82")).toBeInTheDocument();
  });

  it("keeps a one-row table result readable under View data", () => {
    renderResult({ chart_spec: spec("table"), display: { ...baseResult.display, table: {
      columns: ["key", "pct_change"], rows: [["Online", "+8,8 %"]],
    } } });
    expect(screen.queryByRole("columnheader", { name: "Category" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("columnheader", { name: "Category" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Change %" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "+8,8 %" })).toBeInTheDocument();
  });

  it("shows the empty message and no chart", () => {
    renderResult({ status: "empty", chart_spec: spec("kpi") });
    expect(screen.getByText("No rows matched this question.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("keeps the formatted table available when a chart key is missing", () => {
    renderResult({ chart_spec: spec("bar"), data: { rows: [{ key: "Online" }] },
      display: { ...baseResult.display, table: { columns: ["key", "value"], rows: [["Online", "CA$10.00"]] } } });
    expect(screen.queryByRole("cell", { name: "CA$10.00" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("cell", { name: "CA$10.00" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("uses data.values and marks outliers for outlier_check", () => {
    const { container } = renderResult({ tool_name: "outlier_check", chart_spec: spec("line", "period_start"), data: {
      rows: [{ period_start: "bad", value: 999 }], values: [
        { period_start: "2026-01-01", value: 500, outlier: true }, { period_start: "2026-01-02", value: 100, outlier: false },
      ],
    }, display: { ...baseResult.display, point_labels: ["1 Jan: CA$500.00", "2 Jan: CA$100.00"] } });
    expect(container.querySelector(".recharts-line-curve")).not.toBeNull();
    expect(screen.getByText("Outliers are marked with diamonds.")).toBeInTheDocument();
    expect(container.querySelector('g[aria-label="Outlier"]')).not.toBeNull();
  });

  it("preserves a French KPI display string exactly", () => {
    const value = "1 234,50 $ CA";
    const { container } = renderResult({ chart_spec: spec("kpi"), display: { ...baseResult.display, locale: "fr-CA", kpi: { value } } });
    expect(container.querySelector(".text-3xl")?.textContent).toBe(value);
  });

  it("toggles formatted data and reports the supplied row total", () => {
    const response = responseWith({ chart_spec: spec("kpi"), display: { ...baseResult.display,
      kpi: { value: "CA$20.00" }, table: { columns: ["key", "value"], rows: [["Online", "CA$20.00"]] },
    } });
    response.table_rows_total = 25;
    render(<AnswerResult response={response} />);
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(screen.getByRole("cell", { name: "CA$20.00" })).toBeInTheDocument();
    expect(screen.getByText("Showing the first 1 of 25 rows. Export CSV to get all 25.")).toBeInTheDocument();
  });

  it("shows calculation details, localized row counts, version lookup and warning details", () => {
    renderResult({ row_count_used: 12345, warnings: [{ code: "missing_values", column: "value", count: 4 }] });
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
    expect(screen.getByText("12,345")).toBeInTheDocument();
    expect(screen.getByText("v3")).toBeInTheDocument();
    expect(screen.getByText("Some rows had missing values.")).toBeInTheDocument();
    expect(screen.getByText("Column: value · Count: 4")).toBeInTheDocument();
  });

  it("shows derived-column notes under Rows used", () => {
    renderResult({ display: { ...baseResult.display, derived_notes: ["Weekend values were refreshed.", "Two holiday names changed."] } });
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
    expect(screen.getByText("Weekend values were refreshed.")).toBeInTheDocument();
    expect(screen.getByText("Two holiday names changed.")).toBeInTheDocument();
    expect(screen.getByText("Rows used").parentElement).toHaveTextContent("Weekend values were refreshed.");
  });

  it("shows the tool name as written and the metric in result-title wording", () => {
    renderResult({ tool_name: "aggregate_metric", metric: { agg: "sum", column: "sales_amount" } });
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
    expect(screen.getByText("Total or average")).toBeInTheDocument();
    expect(screen.getByText("Total of Sales amount")).toBeInTheDocument();
    expect(screen.queryByText("sum of Sales amount")).not.toBeInTheDocument();
  });

  it("keeps the aggregation word in the metric for averages", () => {
    renderResult({ tool_name: "aggregate_metric", metric: { agg: "mean", column: "sales_amount" } });
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
    expect(screen.getByText("Average of Sales amount")).toBeInTheDocument();
  });

  it.each([
    [{ agg: "sum", column: "sales_amount" }, "Sales amount per day"],
    [{ agg: "count", column: "transaction_id" }, "Count of Transaction id per day"],
  ] as const)("uses per-day wording in the title and Metric line", (metric, label) => {
    renderResult({ chart_spec: { ...spec("kpi"), x: null, y: null }, grouping: { normalise: "per_day" }, metric });
    expect(screen.getByRole("heading", { name: label })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
    expect(screen.getByText("Metric").parentElement).toHaveTextContent(label);
  });

  it("ends a trend title with its time grain", () => {
    renderResult({ tool_name: "time_series_summary", grouping: { grain: "month" }, metric: { agg: "sum", column: "sales_amount" } });
    expect(screen.getByRole("heading", { name: "Total of Sales amount by Month" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /by Period/ })).not.toBeInTheDocument();
  });

  it("exports a single-number answer through the API without changing its CSV", async () => {
    const blob = new Blob(["Dataset: Retail sales\n\nMeasure,Value\nSales,20\n"], { type: "text/csv" });
    const exportCsv = vi.spyOn(api, "exportCsv").mockResolvedValue({ blob, filename: "sales.csv", rowsShown: 1, rowsTotal: 1 });
    renderResult({ chart_spec: spec("kpi"), display: { ...baseResult.display, kpi: { value: "CA$20.00" } } });
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(blob, "sales.csv"));
    expect(exportCsv).toHaveBeenCalledWith("run");
    exportCsv.mockRestore();
  });

  it("renders results under both live and reopened explanations", () => {
    const response = responseWith({ chart_spec: spec("kpi"), display: { ...baseResult.display, kpi: { value: "CA$20.00" } } });
    const first = render(<AnswerCard response={response} onOption={vi.fn()} />);
    expect(screen.getByText("CA$20.00")).toBeInTheDocument();
    first.unmount();
    const message: ConversationMessage = { id: "a", role: "assistant", content: "", status: "done", created_at: "1", client_message_id: null, analysis_run_id: null, answer_json: response };
    render(<ChatTranscript messages={[message]} run={null} onRetrySaved={vi.fn()} onOption={vi.fn()} />);
    expect(screen.getByText("CA$20.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save as insight" })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Export CSV" })).not.toBeDisabled();
  });
});
