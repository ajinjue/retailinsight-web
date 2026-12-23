import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) } },
}));
import type { FillCounts, PrepareRequest, QualityWarning, StepEffect, SuggestedStep, SuggestionsResponse } from "@/lib/api/client";
import { buildRequest, canPreview, effectLabel, initialSelection, setChoice, stepLabel, suggestionNote, toggleStep, warningStepIndex } from "@/lib/prepare";
import { fillOptionLabel, inventedNote, leftEmptyNote, lookupNote, NO_CHOICE, previewConsents } from "@/lib/prepare-steps";

const base = { group: "clean" as const, failed_values: 0, other_currency: 0 };
const counts = (over: Partial<FillCounts>): FillCounts => ({ filled_values: 0, invented_values: 0, no_value: 0, several_values: 0, single_row: 0, ...over });
const fillStep = (method: "lookup" | "median" | "mode" | "zero" | "constant", extra: object = {}) =>
  ({ operation: "fill_missing" as const, column: "category", method, ...extra });
const lookup: SuggestedStep = {
  ...base, rows: 12, selected: true, step: fillStep("lookup", { key_column: "product_name" }),
  fill: counts({ filled_values: 12, several_values: 3, no_value: 2 }),
  fill_options: [{ step: fillStep("mode"), fill: counts({ filled_values: 17, invented_values: 17, fill_display: "Shoes" }) }],
};
const median: SuggestedStep = {
  ...base, rows: 8, selected: true, step: { operation: "fill_missing", column: "price", method: "median" },
  fill: counts({ filled_values: 8, invented_values: 8, fill_display: "$12.50" }),
};
const dates: SuggestedStep = {
  ...base, failed_values: 4, rows: 90, selected: true, step: { operation: "parse_dates", column: "order_date" },
  dates: { ambiguous_values: 60, failed_day_first: 4, failed_month_first: 9, order_proven: null,
    readings: [{ value: "03/04/2026", day_first: "2026-04-03", day_first_display: "Apr 3, 2026", month_first: "2026-03-04", month_first_display: "Mar 4, 2026" }] },
};
const proven: SuggestedStep = { ...dates, dates: { ...dates.dates!, order_proven: "day_first" } };
const drop: SuggestedStep = {
  ...base, rows: 5, selected: true, step: { operation: "drop_rows_with_missing", columns: ["price", "quantity"] },
  drop: { sales_column: "sales_amount", sales_removed: 420, sales_removed_display: "$420.00", sales_share_display: "1.2%", sales_total: 35000 },
};
const steps = [dates, lookup, median, drop];
const suggestions: SuggestionsResponse = { dataset_id: "d", version_id: "v1", version_no: 1, steps };
const effect = (over: Partial<StepEffect>): StepEffect => ({ cells_changed: 0, columns: [], failed_values: 0, other_currency: 0, rows_changed: 0, rows_removed: 0, operation: "fill_missing", ...over });

describe("fill, drop and date wording", () => {
  it("labels a fill by its method, with the API's counts and display value", () => {
    const label = (method: Parameters<typeof fillStep>[0], extra: object, fill: Partial<FillCounts>) =>
      stepLabel({ ...base, rows: 0, selected: false, step: fillStep(method, extra), fill: counts({ filled_values: 7, ...fill }) });
    expect(label("lookup", { key_column: "product_name" }, {})).toBe("Fill 7 empty category values from product_name");
    expect(label("median", {}, { fill_display: "$12.50" })).toBe("Fill 7 empty category values with the median ($12.50)");
    expect(label("mode", {}, { fill_display: "Shoes" })).toBe("Fill 7 empty category values with the most frequent value (Shoes)");
    expect(label("zero", {}, { fill_display: "0" })).toBe("Fill 7 empty category values with zero (0)");
    expect(label("constant", { value: "Unknown" }, {})).toBe("Fill 7 empty category values with “Unknown”");
  });
  it("explains a lookup and leaves out the parts that are zero", () => {
    const step = fillStep("lookup", { key_column: "product_name" });
    expect(lookupNote(step)).toBe("Copied from other rows with the same product_name. Nothing is invented.");
    expect(leftEmptyNote(step, lookup.fill)).toBe("Left empty: 3 where product_name has several values, 2 with no product_name or no value to copy");
    expect(leftEmptyNote(step, counts({ single_row: 1 }))).toBe("Left empty: 1 where only one row has a value (not enough evidence)");
    expect(leftEmptyNote(step, counts({ filled_values: 4 }))).toBeNull();
    expect(inventedNote(step, lookup.fill)).toBeNull();
    expect(inventedNote(median.step as never, median.fill)).toBe("8 values will be invented: they are not in your data.");
    expect(fillOptionLabel({ step, fill: lookup.fill! })).toBe("Fill 12 empty category values from product_name (not suggested: some product_name values disagree)");
  });
  it("labels the drop and date rows", () => {
    expect(stepLabel(drop)).toBe("Remove 5 rows with no price or quantity");
    expect(stepLabel(drop, { ...NO_CHOICE, columns: ["price"] })).toBe("Remove rows with no price");
    expect(stepLabel(dates)).toBe("Read order_date as dates (90 values)");
    expect(suggestionNote(dates)).toBe("4 values can't be read as dates and will become empty");
  });
  it("labels the preview blocks from what was sent", () => {
    const request: PrepareRequest = { base_version_id: "v1", steps: [fillStep("mode"), { operation: "fill_missing", column: "price", method: "constant", value: "0" }] };
    expect(effectLabel(effect({ columns: ["price"], fill: counts({ filled_values: 8, invented_values: 8 }) }), request)).toBe("Fill 8 empty price values with “0”");
    expect(effectLabel(effect({ operation: "drop_rows_with_missing", columns: ["price", "quantity"], rows_removed: 5 }), request)).toBe("Remove 5 rows with no price or quantity");
    expect(effectLabel(effect({ operation: "parse_dates", columns: ["order_date"], rows_changed: 90 }), request)).toBe("Read order_date as dates (90 values)");
  });
});

describe("fill, drop and date ticks", () => {
  it("never starts with an inventing fill, a drop or an unproven date ticked", () => {
    expect(initialSelection(steps).steps).toEqual([false, true, false, false]);
    expect(initialSelection([proven]).steps).toEqual([true]);
  });
  it("keeps the API's order and sends the picked method, value, columns and date order", () => {
    let sel = initialSelection(steps);
    sel = setChoice(steps, sel, 0, { order: "month_first" });
    expect(sel.steps[0]).toBe(false);
    for (const i of [0, 2, 3]) sel = toggleStep(steps, sel, i, true);
    sel = setChoice(steps, sel, 1, { fill: 1 });
    sel = setChoice(steps, sel, 2, { fill: "typed", value: "  9.99 " });
    sel = setChoice(steps, sel, 3, { columns: ["quantity"] });
    expect(buildRequest(suggestions, sel).steps).toEqual([
      { operation: "parse_dates", column: "order_date", order: "month_first" },
      { operation: "fill_missing", column: "category", method: "mode" },
      { operation: "fill_missing", column: "price", method: "constant", value: "9.99" },
      { operation: "drop_rows_with_missing", columns: ["quantity"] },
    ]);
  });
  it("sends a proven date step as suggested", () => {
    expect(buildRequest({ ...suggestions, steps: [proven] }, initialSelection([proven])).steps).toEqual([{ operation: "parse_dates", column: "order_date" }]);
  });
  it("blocks the preview while a ticked typed value is empty, and unticks a drop with no column", () => {
    let sel = toggleStep(steps, initialSelection(steps), 2, true);
    sel = setChoice(steps, sel, 2, { fill: "typed", value: "   " });
    expect(sel.steps[2]).toBe(true);
    expect(canPreview(steps, sel)).toBe(false);
    expect(canPreview(steps, setChoice(steps, sel, 2, { value: "0" }))).toBe(true);
    sel = setChoice(steps, toggleStep(steps, initialSelection(steps), 3, true), 3, { columns: [] });
    expect(sel.steps[3]).toBe(false);
  });
  it("lists the boxes to tick before applying", () => {
    const fills = [effect({ fill: counts({ filled_values: 8, invented_values: 8 }) }), effect({ fill: counts({ filled_values: 5, invented_values: 5 }) })];
    const dropped = effect({ operation: "drop_rows_with_missing", rows_removed: 5, drop: drop.drop! });
    expect(previewConsents({ failed_values: 4, steps: [...fills, dropped] }).map((c) => c.text)).toEqual([
      "I understand that 4 values will become empty.",
      "I understand that 13 values will be invented.",
      "I understand that 5 rows will be removed ($420.00 of sales_amount).",
    ]);
    expect(previewConsents({ failed_values: 0, steps: [effect({ operation: "drop_rows_with_missing", rows_removed: 2 })] }).map((c) => c.text))
      .toEqual(["I understand that 2 rows will be removed."]);
    expect(previewConsents({ failed_values: 0, steps: [effect({ fill: counts({ filled_values: 12 }) })] })).toEqual([]);
  });
  it("offers no fix for an unclear date order", () => {
    const w: QualityWarning = { code: "ambiguous_date_order", message: "m", severity: "warning", values: [], column: "order_date", count: 60, suggestion: "parse_dates" };
    expect(warningStepIndex(w, steps)).toBeNull();
    expect(warningStepIndex({ ...w, code: "unparseable_dates" }, steps)).toBe(0);
  });
});
