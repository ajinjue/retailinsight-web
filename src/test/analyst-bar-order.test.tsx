import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerResult } from "@/components/analyst/AnswerResult";
import { CartesianResultChart } from "@/components/analyst/CartesianResultChart";
import type { PresentedChartSpec, QuestionResponse } from "@/lib/api/client";
import type { ChartRow } from "@/lib/analyst-result";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return { ...actual, ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{Children.map(children, (child) =>
    isValidElement(child) ? cloneElement(child as ReactElement<{ width?: number; height?: number }>, { width: 640, height: 320 }) : child,
  )}</div> };
});
vi.mock("@/hooks/use-datasets", () => ({
  useDatasetVersions: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}));

const spec: PresentedChartSpec = { type: "bar", x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: false };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const values = [4327.53, 4311.61, 4934.02, 5317.54, 6292.11, 6897.71, 6137.46];
const labels = ["CA$4,327.53", "CA$4,311.61", "CA$4,934.02", "CA$5,317.54", "CA$6,292.11", "CA$6,897.71", "CA$6,137.46"];
const ranks = [6, 7, 5, 4, 2, 1, 3];
const source = days.map((key, index) => ({ key, value: values[index]! }));

function response(outlier = false): QuestionResponse {
  return {
    analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
    message_id: "assistant", schema_version: 1, user_message_id: "user", table_rows_total: null,
    answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" },
    result: {
      chart_spec: spec, dataset_id: "dataset", dataset_version_id: "version", duration_ms: 10,
      executed_at: "2026-12-23T00:00:00Z", filters: [], grouping: { column: "day_of_week" },
      metric: { agg: "sum", column: "sales_amount" }, row_count_used: 7, status: "ok",
      tool_name: outlier ? "outlier_check" : "top_bottom_n", unit: "currency", warnings: [],
      data: outlier ? { values: source, flagged: [{ key: "Tuesday", value: 4311.61 }, { key: "Saturday", value: 6897.71 }], bounds: { lower: 4320, upper: 6800 } } : { rows: source },
      display: {
        locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: labels, values: {},
        table: outlier ? { columns: ["key", "value"], rows: [["Tuesday", "CA$4,311.61"], ["Saturday", "CA$6,897.71"]] }
          : { columns: ["key", "value", "rank"], rows: days.map((day, index) => [day, labels[index]!, String(ranks[index])]) },
      },
    },
  };
}

const drawnNames = (container: HTMLElement) => [...container.querySelectorAll(".recharts-yAxis .recharts-cartesian-axis-tick-value")].map((node) => node.textContent);
const drawnLabels = (container: HTMLElement) => [...container.querySelectorAll(".recharts-label-list text")].map((node) => node.textContent);
const descendingDays = ["Saturday", "Friday", "Sunday", "Thursday", "Wednesday", "Monday", "Tuesday"];
const descendingLabels = ["CA$6,897.71", "CA$6,292.11", "CA$6,137.46", "CA$5,317.54", "CA$4,934.02", "CA$4,327.53", "CA$4,311.61"];

describe("Bar drawing order only", () => {
  it("draws weekdays highest first with their own labels and keeps View data in source order", () => {
    const answer = response();
    const before = structuredClone(answer);
    const { container } = render(<AnswerResult response={answer} />);
    expect(drawnNames(container)).toEqual(descendingDays);
    expect(drawnLabels(container)).toEqual(descendingLabels);
    const chart = container.querySelector("[data-chart]")!;
    fireEvent.focus(chart);
    descendingDays.forEach((day, index) => {
      if (index) fireEvent.keyDown(chart, { key: "ArrowDown" });
      expect(screen.getByRole("status")).toHaveTextContent(day);
      expect(screen.getByRole("status")).toHaveTextContent(descendingLabels[index]!);
    });
    fireEvent.keyDown(chart, { key: "ArrowUp" });
    expect(screen.getByRole("status")).toHaveTextContent("Monday");
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    const tableRows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(tableRows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual(
      days.map((day, index) => [day, labels[index]!, String(ranks[index])]),
    );
    expect(answer).toEqual(before);
  });

  it("sorts unusual-value bars without changing the flagged table or High/Low pairing", () => {
    const { container } = render(<AnswerResult response={response(true)} />);
    expect(drawnNames(container)).toEqual(descendingDays);
    expect(drawnLabels(container)).toEqual(descendingLabels);
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(within(screen.getByRole("table")).getAllByRole("row").slice(1).map((row) =>
      within(row).getAllByRole("cell").map((cell) => cell.textContent),
    )).toEqual([["Tuesday", "CA$4,311.61", "Low"], ["Saturday", "CA$6,897.71", "High"]]);
  });

  it("uses spec.y, preserves equal-value order and puts the most negative last without mutating rows", () => {
    const rows: ChartRow[] = [
      { key: "Loss", __name: "Loss", amount: -2, value: 999, __pointLabel: "API loss" },
      { key: "First equal", __name: "First equal", amount: 10, value: 0, __pointLabel: "API first" },
      { key: "Worst loss", __name: "Worst loss", amount: -50, value: 1000, __pointLabel: "API worst" },
      { key: "Second equal", __name: "Second equal", amount: 10, value: -100, __pointLabel: "API second" },
      { key: "Zero", __name: "Zero", amount: 0, value: 500, __pointLabel: "API zero" },
    ];
    rows.forEach(Object.freeze);
    Object.freeze(rows);
    const { container } = render(<CartesianResultChart rows={rows} spec={{ ...spec, y: "amount" }} summary="Amounts" toolName="top_bottom_n" grouping={null} />);
    expect(drawnNames(container)).toEqual(["First equal", "Second equal", "Zero", "Loss", "Worst loss"]);
    expect(drawnLabels(container)).toEqual(["API first", "API second", "API zero", "API loss", "API worst"]);
    const chart = screen.getByRole("img", { name: "Amounts" });
    fireEvent.focus(chart);
    fireEvent.keyDown(chart, { key: "ArrowDown" });
    expect(screen.getByRole("status")).toHaveTextContent("Second equal");
    fireEvent.keyDown(chart, { key: "End" });
    expect(screen.getByRole("status")).toHaveTextContent("API worst");
    fireEvent.keyDown(chart, { key: "Home" });
    expect(screen.getByRole("status")).toHaveTextContent("API first");
    expect(rows.map((row) => row["key"])).toEqual(["Loss", "First equal", "Worst loss", "Second equal", "Zero"]);
  });
});