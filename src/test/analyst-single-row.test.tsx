import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerCard } from "@/components/analyst/AnswerCard";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import type { QuestionResponse } from "@/lib/api/client";
import { hasDrawableChart, type PresentedResult } from "@/lib/analyst-result";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{Children.map(children, (child) =>
    isValidElement(child) ? cloneElement(child as ReactElement<{ width?: number; height?: number }>, { width: 640, height: 320 }) : child,
  )}</div> };
});
vi.mock("@/hooks/use-datasets", () => ({ useDatasetVersions: () => ({ data: [], isPending: false, isError: false }) }));

type ChartType = PresentedResult["chart_spec"]["type"];
const POINTS = [{ key: "2026-01-01", value: 20 }, { key: "2026-02-01", value: 10 }];
const CELLS = [["Jan 2026", "CA$20.00"], ["Feb 2026", "CA$10.00"]];

function answer(type: ChartType, count: number, over: Partial<PresentedResult> = {}): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer", message_id: "assistant",
    schema_version: 1, user_message_id: "user", table_rows_total: count,
    answer: { headline: "Headline", details: ["Short explanation."], caveats: [], explanation_source: "ai" },
    result: {
      chart_spec: { type, x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: false },
      dataset_id: "d", dataset_version_id: "v", duration_ms: 1, executed_at: "2026-12-24T00:00:00Z", filters: [], warnings: [],
      grouping: { grain: "month" }, metric: { agg: "sum", column: "net_sales" }, row_count_used: count, status: "ok",
      tool_name: "group_by_dimension", unit: "currency", data: { rows: POINTS.slice(0, count) },
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], values: {}, point_labels: CELLS.slice(0, count).map((row) => row[1]!),
        table: { columns: ["key", "value"], rows: CELLS.slice(0, count) } },
      ...over,
    },
  };
}
const cells = () => within(screen.getByRole("table")).getAllByRole("cell").map((cell) => cell.textContent);

function expectCollapsedTable(container: HTMLElement) {
  expect(container.querySelector("[data-chart]")).toBeNull();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.queryByText("No result rows are available.")).not.toBeInTheDocument();
  const toggle = screen.getByRole("button", { name: "View data" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(screen.getAllByRole("table")).toHaveLength(1);
}

describe("one-row results are never drawn", () => {
  it.each(["bar", "donut", "line"] as const)("keeps one %s row behind closed View data, with its explanation and buttons", (type) => {
    const response = answer(type, 1);
    expect(hasDrawableChart(response.result!)).toBe(false);
    const { container } = render(<AnswerCard response={response} onOption={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Headline" })).toBeInTheDocument();
    expect(screen.getByText("Short explanation.")).toBeInTheDocument();
    expectCollapsedTable(container);
    expect(cells()).toEqual(["Jan 2026", "CA$20.00"]);
    for (const name of ["Export CSV", "Save as insight", "Helpful"]) expect(screen.getByRole("button", { name })).toBeEnabled();
  });

  it.each(["bar", "donut", "line"] as const)("draws two %s rows with View data", (type) => {
    const { container } = render(<AnswerResult response={answer(type, 2)} />);
    expect(container.querySelector("[data-chart]")).not.toBeNull();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View data" })).toBeInTheDocument();
  });
});

describe("one-row API tables", () => {
  it("keeps one table row behind closed View data", () => {
    const { container } = render(<AnswerResult response={answer("table", 1)} />);
    expectCollapsedTable(container);
    expect(cells()).toEqual(["Jan 2026", "CA$20.00"]);
  });

  it("keeps a table with two rows as the primary result", () => {
    const { container } = render(<AnswerResult response={answer("table", 2)} />);
    expect(container.querySelector("[data-chart]")).toBeNull();
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "View data" })).not.toBeInTheDocument();
  });
});

describe("one-row unusual values results", () => {
  const point = POINTS.slice(0, 1);
  const base = answer("line", 1).result!.display;

  it.each(["line", "bar"] as const)("keeps a flagged %s value behind closed View data", (type) => {
    const { container } = render(<AnswerResult response={answer(type, 1, {
      tool_name: "outlier_check", data: { values: point, flagged: [{ ...point[0], direction: "high" }], bounds: { lower: 0, upper: 15 } },
    })} />);
    expectCollapsedTable(container);
    expect(cells()).toEqual(["Jan 2026", "CA$20.00", "High"]);
  });

  it.each([null, { columns: ["key", "value"], rows: [] }])("keeps an unflagged value the API table leaves out behind View data (%j)", (table) => {
    const { container } = render(<AnswerResult response={answer("line", 1, {
      tool_name: "outlier_check", data: { values: point, flagged: [], bounds: null }, display: { ...base, table },
    })} />);
    expectCollapsedTable(container);
    expect(cells()).toEqual(["Jan 2026", "CA$20.00", "Not checked"]);
  });

  it("keeps a single asked period behind View data once", () => {
    const { container } = render(<AnswerResult response={answer("line", 1, {
      tool_name: "outlier_check", display: { ...base, table: null },
      data: { values: point, flagged: [], bounds: { lower: 0, upper: 50 }, focus: { start: "2026-01-01", end: "2026-01-31" } },
    })} />);
    expectCollapsedTable(container);
    expect(cells()).toEqual(["Jan 2026", "CA$20.00", "No"]);
  });
});

describe("results without a category rule", () => {
  it("keeps a one-row KPI as its number card with View data", () => {
    const response = answer("kpi", 1);
    response.result!.display.kpi = { value: "CA$20.00 total" };
    render(<AnswerResult response={response} />);
    expect(screen.getByText("CA$20.00 total")).toHaveClass("text-3xl");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View data" })).toBeInTheDocument();
  });

  it("keeps a one-point scatter chart", () => {
    const response = answer("scatter", 1, { tool_name: "correlation_check", data: { points: [[1, 2]] } });
    const { container } = render(<AnswerResult response={response} />);
    expect(container.querySelector(".recharts-scatter")).not.toBeNull();
    expect(screen.getByRole("button", { name: "View data" })).toBeInTheDocument();
  });
});
