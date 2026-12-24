import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResultDetails } from "@/components/analyst/ResultDetails";
import type { PresentedChartSpec } from "@/lib/api/client";
import type { PresentedResult } from "@/lib/analyst-result";

vi.mock("@/hooks/use-datasets", () => ({
  useDatasetVersions: () => ({ data: [{ id: "version-id", version_no: 3 }], isPending: false, isError: false, refetch: vi.fn() }),
}));

const spec: PresentedChartSpec = {
  type: "bar", x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: false,
};

const baseResult: PresentedResult = {
  chart_spec: spec, data: { rows: [{ key: "Online", value: 20 }] }, dataset_id: "dataset-id", dataset_version_id: "version-id",
  display: { locale: "en-CA", currency: "CAD", derived_notes: [], point_labels: ["CA$20.00"], values: {}, date_range: null },
  duration_ms: 10, executed_at: "2026-01-08T00:00:00Z", filters: [], grouping: { column: "key" }, row_count_used: 2,
  status: "ok", tool_name: "group_by_dimension", unit: "currency", warnings: [],
  metric: { agg: "sum", column: "value" },
};

// The API can send a code the app has not seen yet, so the fixture is not limited to the generated union.
function warningWith(code: string, column: string, count: number) {
  return { code, column, count } as PresentedResult["warnings"][number];
}

function openDetails(warnings: PresentedResult["warnings"]) {
  render(<ResultDetails result={{ ...baseResult, warnings }} />);
  fireEvent.click(screen.getByRole("button", { name: "How this was calculated" }));
}

describe("warning wording in How this was calculated", () => {
  it("shows the sentence for derived_blank and keeps its Column and Count line", () => {
    openDetails([warningWith("derived_blank", "net_sales", 12)]);
    expect(screen.getByText("Some rows have no value for this column and are not included.")).toBeInTheDocument();
    expect(screen.queryByText("derived_blank")).not.toBeInTheDocument();
    expect(screen.getByText("Column: net_sales · Count: 12")).toBeInTheDocument();
  });

  it("shows a general note for a code with no entry and keeps its Column and Count line", () => {
    openDetails([warningWith("a_code_we_have_not_seen", "unit_price", 3)]);
    expect(screen.getByText("Note about this result.")).toBeInTheDocument();
    expect(screen.queryByText("a_code_we_have_not_seen")).not.toBeInTheDocument();
    expect(screen.getByText("Column: unit_price · Count: 3")).toBeInTheDocument();
  });
});
