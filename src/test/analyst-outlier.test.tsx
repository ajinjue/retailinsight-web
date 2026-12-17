import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { outlierView } from "@/lib/analyst-outlier";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import type { PresentedResult } from "@/lib/analyst-result";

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

const spec = (type: PresentedChartSpec["type"], x: string): PresentedChartSpec => ({
  type, x, y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: false,
});

/** Consecutive ISO days starting 27 Oct 2026; label i is the API's display string for value i. */
function days(count: number) {
  const values = Array.from({ length: count }, (_, index) => ({
    period_start: new Date(Date.UTC(2026, 9, 27 + index)).toISOString().slice(0, 10), value: 100 + index,
  }));
  return { values, labels: values.map((point) => `CA$${point.value}.00`) };
}

function outlierResult(over: Partial<PresentedResult>, data: Record<string, unknown>, labels: string[], baseline = true): QuestionResponse {
  const result: PresentedResult = {
    chart_spec: spec("line", "period_start"), data, dataset_id: "dataset-id", dataset_version_id: "version-id",
    display: { locale: "en-CA", currency: "CAD", point_labels: labels, date_range: "Nov 24–30, 2026",
      values: baseline ? { "baseline.start": "Oct 27, 2026", "baseline.end": "Nov 23, 2026" } : {} },
    duration_ms: 10, executed_at: "2026-12-01T00:00:00Z", filters: [], grouping: { grain: "day" }, row_count_used: 35,
    status: "ok", tool_name: "outlier_check", unit: "currency", warnings: [], metric: { agg: "sum", column: "sales_amount" }, ...over,
  };
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer", message_id: "assistant",
    schema_version: 1, user_message_id: "user", table_rows_total: null, result,
    answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" },
  };
}

const week = { start: "2026-11-24", end: "2026-11-30" };
const openData = () => fireEvent.click(screen.getByRole("button", { name: "View data" }));
const bodyRows = (table: HTMLElement) => within(table).getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent));

describe("Unusual values results", () => {
  it("shows a 7-day asked period against the earlier days", () => {
    const { values, labels } = days(35);
    const { container } = render(<AnswerResult response={outlierResult({}, {
      values, flagged: ["2026-11-02", "2026-11-26", "2026-11-28"], bounds: { lower: 104, upper: 131 }, focus: week,
    }, labels)} />);
    expect(screen.getByRole("heading", { name: "Sales amount by day" })).toBeInTheDocument();
    expect(screen.getByText("Currency: CAD · Nov 24–30, 2026 · Compared with Oct 27, 2026 to Nov 23, 2026")).toBeInTheDocument();
    expect(screen.getByText("Period you asked about: Nov 24–30, 2026")).toBeInTheDocument();
    expect(screen.getByText("Earlier days used for comparison: Oct 27, 2026 to Nov 23, 2026")).toBeInTheDocument();
    expect(screen.getByTestId("asked-period-band")).toBeInTheDocument();
    expect(container.querySelectorAll(".recharts-label")[0]?.textContent).toBe("Day");
    expect(container.querySelectorAll(".recharts-label")[1]?.textContent).toBe("Sales amount");
    expect(container.querySelector('g[aria-label="Unusually high value"]')).not.toBeNull();
    expect(screen.getByText("Outliers are marked with diamonds.")).toBeInTheDocument();
    openData();
    const [asked, earlier] = screen.getAllByRole("table");
    expect(within(asked!).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Day", "Sales amount", "Unusual?"]);
    expect(bodyRows(asked!)).toEqual([
      ["Nov 24, 2026", "CA$128.00", "No"], ["Nov 25, 2026", "CA$129.00", "No"], ["Nov 26, 2026", "CA$130.00", "Yes"],
      ["Nov 27, 2026", "CA$131.00", "No"], ["Nov 28, 2026", "CA$132.00", "High"], ["Nov 29, 2026", "CA$133.00", "No"],
      ["Nov 30, 2026", "CA$134.00", "No"],
    ]);
    expect(screen.getByRole("heading", { name: "Unusual earlier days" })).toBeInTheDocument();
    expect(bodyRows(earlier!)).toEqual([["Nov 2, 2026", "CA$106.00", "Yes"]]);
    expect(screen.queryByText("Asked")).not.toBeInTheDocument();
  });

  it("handles a single asked day and data.flagged without an outlier field", () => {
    const { values, labels } = days(29);
    render(<AnswerResult response={outlierResult({ display: {
      locale: "en-CA", currency: "CAD", point_labels: labels, date_range: "Nov 24, 2026",
      values: { "baseline.start": "Oct 27, 2026", "baseline.end": "Nov 23, 2026" },
    } }, {
      values, flagged: [{ period_start: "2026-11-24", direction: "low" }], bounds: { lower: 90, upper: 200 },
      focus: { start: "2026-11-24", end: "2026-11-24" },
    }, labels)} />);
    expect(Number(screen.getByTestId("asked-period-band").getAttribute("width"))).toBeGreaterThan(0);
    expect(screen.getByText("Period you asked about: Nov 24, 2026")).toBeInTheDocument();
    openData();
    expect(bodyRows(screen.getByRole("table"))).toEqual([["Nov 24, 2026", "CA$128.00", "Low"]]);
  });

  it("leaves out the earlier table when no earlier day is unusual", () => {
    const { values, labels } = days(35);
    render(<AnswerResult response={outlierResult({}, { values, flagged: ["2026-11-30"], bounds: { lower: 0, upper: 133 }, focus: week }, labels)} />);
    openData();
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: /Unusual earlier/ })).not.toBeInTheDocument();
    expect(bodyRows(screen.getByRole("table")).at(-1)).toEqual(["Nov 30, 2026", "CA$134.00", "High"]);
  });

  it("says Not checked when the result has no limits", () => {
    const { values, labels } = days(35);
    render(<AnswerResult response={outlierResult({}, { values, flagged: [], bounds: null, focus: week }, labels, false)} />);
    expect(screen.getByText("Earlier days used for comparison")).toBeInTheDocument();
    expect(screen.queryByText(/Compared with/)).not.toBeInTheDocument();
    openData();
    expect(bodyRows(screen.getByRole("table")).map((row) => row[2])).toEqual(Array(7).fill("Not checked"));
  });

  it("still draws an older saved result that has none of the new fields", () => {
    const { container } = render(<AnswerResult response={outlierResult({ grouping: null, metric: { agg: "sum", column: "value" },
      display: { locale: "en-CA", currency: "CAD", point_labels: ["CA$500.00", "CA$100.00"], values: {},
        table: { columns: ["period_start", "value"], rows: [["Jan 1, 2026", "CA$500.00"]] } } }, {
      values: [{ period_start: "2026-01-01", value: 500, outlier: true }, { period_start: "2026-01-02", value: 100, outlier: false }],
    }, [])} />);
    expect(screen.getByRole("heading", { name: "Total of Value by Period" })).toBeInTheDocument();
    expect(container.querySelector('g[aria-label="Outlier"]')).not.toBeNull();
    expect(screen.queryByTestId("asked-period-band")).not.toBeInTheDocument();
    expect(screen.queryByText(/Period you asked about/)).not.toBeInTheDocument();
    openData();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Period", "Value"]);
  });

  it("names the dimension instead of Category and shows High or Low", () => {
    const { container } = render(<AnswerResult response={outlierResult({ chart_spec: spec("bar", "key"), grouping: { column: "product_name" },
      display: { locale: "en-CA", currency: "CAD", point_labels: ["CA$900.00", "CA$100.00", "CA$5.00"], values: {},
        table: { columns: ["key", "value", "asked"], rows: [["Tent", "CA$900.00", "True"], ["Mug", "CA$5.00", "True"]] } } }, {
      values: [{ key: "Tent", value: 900 }, { key: "Stove", value: 100 }, { key: "Mug", value: 5 }],
      flagged: [{ key: "Tent", value: 900 }, { key: "Mug", value: 5 }], bounds: { lower: 20, upper: 400 },
    }, [])} />);
    expect(screen.getByRole("heading", { name: "Total of Sales amount by Product name" })).toBeInTheDocument();
    const axisTitles = [...container.querySelectorAll(".recharts-label")].map((label) => label.textContent);
    expect(axisTitles).toEqual(expect.arrayContaining(["Product name", "Sales amount"]));
    openData();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Product name", "Value", "Unusual?"]);
    expect(bodyRows(screen.getByRole("table"))).toEqual([["Tent", "CA$900.00", "High"], ["Mug", "CA$5.00", "Low"]]);
  });

  it("matches week points to the asked dates by overlap", () => {
    const response = outlierResult({ grouping: { grain: "week" } }, {
      values: [{ period_start: "2026-11-16", value: 1 }, { period_start: "2026-11-23", value: 2 }, { period_start: "2026-11-30", value: 3 }],
      focus: { start: "2026-11-25", end: "2026-11-27" },
    }, ["a", "b", "c"]);
    const view = outlierView(response.result!);
    expect(view?.rows?.map((row) => row.__asked)).toEqual([false, true, false]);
    expect(view?.unitPlural).toBe("weeks");
    expect(view?.xLabel).toBe("Week");
  });
});
