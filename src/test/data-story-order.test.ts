import { expect, it } from "vitest";
import { chooseStoryInsights, sortStoryInsights, type StoryInsight } from "@/hooks/use-data-story";

function item(id: string, unit: string | null, tool = "aggregate_metric", extra: Partial<StoryInsight> = {}): StoryInsight {
  return { id, title: id, note: null, pinned: false, created_at: "2026-12-01T00:00:00Z",
    dataset_id: "dataset", analysis_run_id: null, conversation_id: null, message_id: null,
    headline: id, version_id: "version", result_status: "ok", chart_type: "kpi", tool_name: tool,
    result_unit: unit, chart_unit: null, ...extra };
}
const ids = (items: StoryInsight[], part = "Key numbers") => sortStoryInsights(items, part).map(value => value.id);

it("orders numbers by unit before single totals, comparisons and other tools", () => {
  const rows = [item("missing", null), item("percent", "percent"), item("count", "count"),
    item("currency-other", "currency", "outlier_check"), item("currency-compare", "currency", "compare_periods"),
    item("currency-total", "currency"), item("ratio", "ratio")];
  expect(ids(rows)).toEqual(["currency-total", "currency-compare", "currency-other", "count", "percent", "missing", "ratio"]);
  expect(rows.map(value => value.id)).toEqual(["missing", "percent", "count", "currency-other", "currency-compare", "currency-total", "ratio"]);
});

it("uses chart unit only when result unit is empty or missing", () => {
  expect(ids([item("percent", "percent", "aggregate_metric", { chart_unit: "currency" }),
    item("blank", "", "aggregate_metric", { chart_unit: "currency" }),
    item("missing", null, "aggregate_metric", { chart_unit: "count" })])).toEqual(["blank", "missing", "percent"]);
});

it.each(["What changed over time", "What drives the results", "Worth a closer look", "Other saved answers"])(
  "orders %s by full breakdowns, ranked lists, other tools, then unit", part => {
    const rows = [item("other-currency", "currency", "trend"), item("rank-percent", "percent", "top_bottom_n"),
      item("breakdown-percent", "percent", "group_by_dimension"), item("rank-currency", "currency", "top_bottom_n"),
      item("breakdown-count", "count", "group_by_dimension"), item("breakdown-currency", "currency", "group_by_dimension"),
      item("breakdown-missing", null, "group_by_dimension")];
    expect(ids(rows, part)).toEqual(["breakdown-currency", "breakdown-count", "breakdown-percent", "breakdown-missing", "rank-currency", "rank-percent", "other-currency"]);
  });

it("breaks ties by oldest saved instant then id, independently of input order", () => {
  const rows = [item("z", "count"), item("new", "count", "aggregate_metric", { created_at: "2026-12-02T00:00:00Z" }),
    item("a", "count"), item("old", "count", "aggregate_metric", { created_at: "2026-11-30T23:00:00Z" })];
  expect(ids(rows)).toEqual(["old", "a", "z", "new"]);
  expect(ids([...rows].reverse())).toEqual(["old", "a", "z", "new"]);
});

it("keeps display order after pinning, unpinning, edits and resaving when the same answers are chosen", () => {
  const rows = [item("percent", "percent"), item("count", "count"),
    item("compare", "currency", "compare_periods"), item("total", "currency")];
  const displayed = (values: StoryInsight[]) => ids(chooseStoryInsights(values));
  expect(displayed(rows)).toEqual(["total", "compare", "count", "percent"]);
  expect(displayed([...rows].reverse().map(value => ({ ...value, pinned: true })))).toEqual(["total", "compare", "count", "percent"]);
  expect(displayed(rows.map(value => ({ ...value, pinned: false, title: "Edited title", note: "Edited note" })))).toEqual(["total", "compare", "count", "percent"]);
  // Resaving changes id/date, not the answer's unit/tool; no persistence is used for display order.
  expect(displayed([...rows.filter(value => value.id !== "total"),
    item("total-resaved", "currency", "aggregate_metric", { created_at: "2026-12-27T00:00:00Z" })]))
    .toEqual(["total-resaved", "compare", "count", "percent"]);
});