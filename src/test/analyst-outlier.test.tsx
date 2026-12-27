import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { outlierView } from "@/lib/analyst-outlier";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import { resultTitle, resultYLabel, type PresentedResult } from "@/lib/analyst-result";

// The user's real, shortened response: nine supplied points, not the full 35.
const realSample = JSON.parse(readFileSync("src/test/fixtures/outlier-real-sample.json", "utf8")) as PresentedResult;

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
    display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: labels, date_range: "Nov 24–30, 2026",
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
  it("renders the real shortened sample without inventing the missing baseline points", () => {
    const response = outlierResult(realSample, {}, []);
    const view = outlierView(response.result!);
    expect(view?.rows).toHaveLength(9);
    expect(view?.rows?.filter((row) => row.__asked)).toHaveLength(7);
    expect(view?.rows?.filter((row) => row.__unusual).map((row) => [row["key"], row.__unusual])).toEqual([["2026-11-27", "high"]]);
    const { container } = render(<AnswerResult response={response} />);
    expect(screen.getByRole("heading", { name: "Sales amount by day" })).toBeInTheDocument();
    expect(screen.getByText("Earlier days used for comparison: Oct 27, 2026 to Nov 23, 2026")).toBeInTheDocument();
    expect(container.querySelector('g[aria-label="Unusually high value"]')).not.toBeNull();
    openData();
    expect(bodyRows(screen.getByRole("table"))).toEqual([
      ["Nov 24, 2026", "$4,156.55", "No"], ["Nov 25, 2026", "$9,013.08", "No"],
      ["Nov 26, 2026", "$7,249.23", "No"], ["Nov 27, 2026", "$13,431.17", "High"],
      ["Nov 28, 2026", "$8,074.93", "No"], ["Nov 29, 2026", "$5,103.47", "No"],
      ["Nov 30, 2026", "$4,110.06", "No"],
    ]);
    expect(screen.queryByRole("heading", { name: "Unusual earlier days" })).not.toBeInTheDocument();
  });

  it.each([
    ["sum", "sales_amount", "Sales amount"], ["mean", "sales_amount", "Average of Sales amount"],
    ["median", "sales_amount", "Median of Sales amount"], ["count", "transaction_id", "Count of Transaction id"],
    ["count_distinct", "transaction_id", "Distinct count of Transaction id"],
    ["min", "sales_amount", "Minimum of Sales amount"], ["max", "sales_amount", "Maximum of Sales amount"],
  ] as const)("keeps %s wording consistent in the title, axis and asked table", (agg, column, label) => {
    const response = outlierResult({ ...realSample, metric: { agg, column } }, {}, []);
    expect(resultTitle(response.result!)).toBe(`${label} by day`);
    const { container } = render(<AnswerResult response={response} />);
    expect(screen.getByRole("heading", { name: `${label} by day` })).toBeInTheDocument();
    expect([...container.querySelectorAll(".recharts-label")].map((node) => node.textContent)).toContain(resultYLabel(response.result!));
    openData();
    expect(screen.getByRole("columnheader", { name: resultYLabel(response.result!)! })).toBeInTheDocument();
  });

  it("keeps aggregation wording in the table without a focus period", () => {
    const { focus: _focus, ...data } = realSample.data as Record<string, unknown>;
    render(<AnswerResult response={outlierResult({ ...realSample, data, metric: { agg: "mean", column: "sales_amount" } }, {}, [])} />);
    openData();
    expect(screen.getByRole("columnheader", { name: "Average of Sales amount (CAD)" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Asked" })).not.toBeInTheDocument();
  });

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
    expect(container.querySelectorAll(".recharts-label")[1]?.textContent).toBe("Sales amount (CAD)");
    expect(container.querySelector('g[aria-label="Unusually high value"]')).not.toBeNull();
    expect(screen.getByText("Outliers are marked with diamonds.")).toBeInTheDocument();
    openData();
    const [asked, earlier] = screen.getAllByRole("table");
    expect(within(asked!).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Day", "Sales amount (CAD)", "Unusual?"]);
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
      locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: labels, date_range: "Nov 24, 2026",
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
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["CA$500.00", "CA$100.00"], values: {},
        table: { columns: ["period_start", "value"], rows: [["Jan 1, 2026", "CA$500.00"]] } } }, {
      values: [{ period_start: "2026-01-01", value: 500, outlier: true }, { period_start: "2026-01-02", value: 100, outlier: false }],
    }, [])} />);
    expect(screen.getByRole("heading", { name: "Total of Value by Period" })).toBeInTheDocument();
    expect(container.querySelector('g[aria-label="Outlier"]')).not.toBeNull();
    expect(screen.queryByTestId("asked-period-band")).not.toBeInTheDocument();
    expect(screen.queryByText(/Period you asked about/)).not.toBeInTheDocument();
    openData();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Period", "Value (CAD)"]);
  });

  it("names the dimension instead of Category and shows High or Low", () => {
    const response = outlierResult({ chart_spec: spec("bar", "key"), grouping: { column: "product_name" },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["CA$900.00", "CA$100.00", "CA$5.00"], values: {},
        table: { columns: ["key", "value", "asked"], rows: [["Tent", "CA$900.00", "True"], ["Mug", "CA$5.00", "True"]] } } }, {
      values: [{ key: "Tent", value: 900 }, { key: "Stove", value: 100 }, { key: "Mug", value: 5 }],
      flagged: [{ key: "Tent", value: 900 }, { key: "Mug", value: 5 }], bounds: { lower: 20, upper: 400 },
    }, []);
    expect(outlierView(response.result!)?.rows?.map((row) => [row["key"], row["value"], row.__pointLabel])).toEqual([
      ["Tent", 900, "CA$900.00"], ["Stove", 100, "CA$100.00"], ["Mug", 5, "CA$5.00"],
    ]);
    const { container } = render(<AnswerResult response={response} />);
    expect(screen.getByRole("heading", { name: "Total of Sales amount by Product name" })).toBeInTheDocument();
    const axisTitles = [...container.querySelectorAll(".recharts-label")].map((label) => label.textContent);
    expect(axisTitles).toEqual(expect.arrayContaining(["Product name", "Sales amount (CAD)"]));
    openData();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Product name", "Sales amount (CAD)", "Unusual?"]);
    expect(bodyRows(screen.getByRole("table"))).toEqual([["Tent", "CA$900.00", "High"], ["Mug", "CA$5.00", "Low"]]);
  });

  it("labels flagged categories from their display rows without moving other categories", () => {
    const response = outlierResult({ chart_spec: spec("bar", "key"), grouping: { column: "product_name" },
      display: { locale: "fr-CA", currency: "CAD", derived_notes: [], point_labels: ["900 $ CA", "100 $ CA", "5 $ CA"], values: {},
        table: { columns: ["key", "value"], rows: [["Tente", "900 $ CA"], ["Tasse", "5 $ CA"]] } } }, {
      values: [{ key: "Tent", value: 900 }, { key: "Stove", value: 100 }, { key: "Mug", value: 5 }],
      flagged: [{ key: "Tent", value: 900 }, { key: "Mug", value: 5 }], bounds: { lower: 20, upper: 400 },
    }, []);
    expect(outlierView(response.result!)?.rows?.map((row) => [row["key"], row.__rawKey, row.__pointLabel])).toEqual([
      ["Tente", "Tent", "900 $ CA"], ["Stove", undefined, "100 $ CA"], ["Tasse", "Mug", "5 $ CA"],
    ]);
  });

  it("draws an outlier bar chart when no groups are flagged", () => {
    const response = outlierResult({ chart_spec: spec("bar", "key"), grouping: { column: "product_name" },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["CA$90.00", "CA$100.00", "CA$110.00"], values: {} } }, {
      values: [{ key: "Tent", value: 90 }, { key: "Stove", value: 100 }, { key: "Mug", value: 110 }],
      flagged: [], bounds: { lower: 20, upper: 400 },
    }, []);
    const view = outlierView(response.result!);
    expect(view?.rows?.map((row) => [row["key"], row.__pointLabel])).toEqual([
      ["Tent", "CA$90.00"], ["Stove", "CA$100.00"], ["Mug", "CA$110.00"],
    ]);
    expect(view?.rows?.some((row) => row.__unusual)).toBe(false);
    const { container } = render(<AnswerResult response={response} />);
    expect(container.querySelector(".recharts-bar")).not.toBeNull();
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
