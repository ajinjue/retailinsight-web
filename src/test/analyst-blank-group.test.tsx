import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { ResultDetails } from "@/components/analyst/ResultDetails";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import { getChartRows, hasDrawableChart, type PresentedResult } from "@/lib/analyst-result";
import { outlierView } from "@/lib/analyst-outlier";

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

const spec = (type: PresentedChartSpec["type"]): PresentedChartSpec => ({
  type, x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: true,
});

const rows = [{ key: "Shoes", value: 300 }, { key: null, value: 200 }, { key: "Hats", value: 100 }];
const labels = ["CA$300.00", "CA$200.00", "CA$100.00"];

function grouped(overrides: Partial<PresentedResult> = {}, blank: string | null = "(no category)"): PresentedResult {
  return {
    chart_spec: spec("bar"), data: { rows }, dataset_id: "dataset-id", dataset_version_id: "version-id",
    display: {
      locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: labels, values: {}, date_range: null, blank_label: blank,
      table: { columns: ["key", "value"], rows: [["Shoes", "CA$300.00"], [blank ?? "", "CA$200.00"], ["Hats", "CA$100.00"]] },
    },
    duration_ms: 10, executed_at: "2026-01-08T00:00:00Z", filters: [], grouping: { column: "category" }, row_count_used: 1234,
    status: "ok", tool_name: "group_by_dimension", unit: "currency", warnings: [], metric: { agg: "sum", column: "sales_amount" },
    ...overrides,
  };
}

function response(result: PresentedResult): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
    message_id: "assistant", schema_version: 1, user_message_id: "user", table_rows_total: null,
    answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" }, result,
  };
}

describe("blank group in charts", () => {
  it("keeps the bar chart and names the blank group with the API's label, in the API's position", () => {
    const chart = getChartRows(grouped());
    expect(chart?.map((row) => row["key"])).toEqual(["Shoes", "(no category)", "Hats"]);
    expect(chart?.[1]?.__name).toBe("(no category)");
    expect(chart?.[1]?.__pointLabel).toBe("CA$200.00");
    expect(chart?.[1]?.["value"]).toBe(200);
  });

  it("uses the label exactly as sent, in any language", () => {
    expect(getChartRows(grouped({}, "(non renseigné)"))?.[1]?.["key"]).toBe("(non renseigné)");
  });

  it.each([null, "", "   "])("turns the chart off when the blank label is %j", (blank) => {
    expect(getChartRows(grouped({}, blank))).toBeNull();
    expect(hasDrawableChart(grouped({}, blank))).toBe(false);
  });

  it("still needs dates on a line chart", () => {
    expect(getChartRows(grouped({ chart_spec: spec("line") }))).toBeNull();
  });

  it("still turns the chart off for other rows that cannot be drawn", () => {
    expect(getChartRows(grouped({ data: { rows: [{ key: null, value: null }, { key: "Hats", value: 100 }] } }))).toBeNull();
    expect(getChartRows(grouped({ data: { rows: [{ key: null, value: "200" }] } }))).toBeNull();
  });

  it("shows the label in the donut legend, never an empty text, null or a dash", () => {
    render(<AnswerResult response={response(grouped({ chart_spec: spec("donut") }))} />);
    const legend = screen.getByRole("list", { name: /legend/ });
    const items = within(legend).getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toEqual(["Shoes", "(no category)", "Hats"]);
  });

  it("shows the same label in the table under the bar chart", () => {
    const { container } = render(<AnswerResult response={response(grouped())} />);
    const ticks = [...container.querySelectorAll("svg .recharts-yAxis text")].map((tick) => tick.textContent);
    expect(ticks).toContain("(no category)");
    expect(container.querySelectorAll("svg .recharts-bar-rectangle")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /view data/i }));
    expect(screen.getByRole("cell", { name: "(no category)" })).toBeInTheDocument();
    expect(screen.queryByText("null")).not.toBeInTheDocument();
  });

  it("matches a flagged blank group in an unusual values result", () => {
    const view = outlierView(grouped({
      tool_name: "outlier_check",
      data: { values: rows, flagged: [{ key: null, value: 200, direction: "high" }], bounds: { lower: 0, upper: 1000 } },
    }));
    expect(view?.rows?.map((row) => row.__unusual)).toEqual([undefined, "high", undefined]);
  });
});

describe("undated note in How this was calculated", () => {
  const open = (result: PresentedResult) => {
    render(<ResultDetails result={result} />);
    fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
  };

  it("shows the API's sentence once, directly under Rows used", () => {
    open(grouped({
      display: { ...grouped().display, undated_note: "Includes 60 rows without a date." },
      warnings: [{ code: "undated_rows", count: 60, included: true }],
    }));
    const note = screen.getAllByText("Includes 60 rows without a date.");
    expect(note).toHaveLength(1);
    expect(note[0]?.parentElement?.textContent).toBe("Rows used1,234Includes 60 rows without a date.");
    expect(screen.queryByText("undated_rows")).not.toBeInTheDocument();
    expect(screen.queryByText(/Count: 60/)).not.toBeInTheDocument();
  });

  it("shows French text as sent and keeps other warnings", () => {
    open(grouped({
      display: { ...grouped().display, undated_note: "60 lignes sans date sont exclues." },
      warnings: [{ code: "undated_rows", count: 60, included: false }, { code: "partial_period" }],
    }));
    expect(screen.getByText("60 lignes sans date sont exclues.")).toBeInTheDocument();
    expect(screen.getByText("This period is not complete yet.")).toBeInTheDocument();
  });

  it.each([null, "", undefined])("shows nothing when the note is %j", (undated_note) => {
    const display = { ...grouped().display, ...(undated_note === undefined ? {} : { undated_note }) };
    open(grouped({ display }));
    expect(screen.getByText("Rows used").parentElement?.textContent).toBe("Rows used1,234");
  });
});
