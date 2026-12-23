import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) } },
}));
import { api, ApiError, type QualityWarning, type StepEffect, type SuggestedStep, type SuggestionsResponse } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import {
  buildRequest, effectLabel, effectNote, initialSelection, mergeLabel, prepareFailure, stepLabel, suggestionNote, toggleMerge, toggleStep,
  visibleSpaces, warningStepIndex,
} from "@/lib/prepare";

const base = { group: "clean" as const, failed_values: 0, other_currency: 0 };
const merge: SuggestedStep = {
  ...base, rows: 14, selected: true,
  step: { operation: "merge_category_variants", column: "category", mapping: [{ from_value: "electronics ", to_value: "Electronics" }, { from_value: "ELECTRONICS", to_value: "Electronics" }] },
  merges: [{ from_value: "electronics ", to_value: "Electronics", rows: 9 }, { from_value: "ELECTRONICS", to_value: "Electronics", rows: 5 }],
};
const trim: SuggestedStep = { ...base, rows: 20, selected: true, step: { operation: "trim_and_normalise_text", columns: ["city", "store"], case: "keep" } };
const numeric: SuggestedStep = { ...base, failed_values: 3, other_currency: 2, rows: 40, selected: true, step: { operation: "convert_to_numeric", columns: ["price", "cost"] } };
const fullDup: SuggestedStep = { ...base, rows: 6, selected: true, step: { operation: "remove_exact_duplicates" } };
const keyDup: SuggestedStep = { ...base, rows: 11, selected: false, step: { operation: "remove_exact_duplicates", columns: ["order_id"] } };
const steps = [merge, trim, numeric, fullDup, keyDup];
const suggestions: SuggestionsResponse = { dataset_id: "d", version_id: "v1", version_no: 1, steps };

describe("cleaning step wording", () => {
  it("labels every kind of step", () => {
    expect(steps.map((s) => stepLabel(s))).toEqual([
      "Merge spelling variants in category (14 rows)",
      "Trim extra spaces in city, store (20 rows)",
      "Convert price, cost to numbers (40 rows)",
      "Remove 6 duplicate rows (identical in every column)",
      "Remove rows that repeat a order_id (keeps the first; rows without a order_id are kept; 11 rows)",
    ]);
  });
  it("shows spaces at the start or end of a value", () => {
    expect(visibleSpaces("electronics ")).toBe("electronics␣");
    expect(visibleSpaces("  two words ")).toBe("␣␣two words␣");
    expect(mergeLabel(merge.merges![0]!)).toBe("“electronics␣” → “Electronics” (9 rows)");
  });
  it("adds the amber notes only when values fail", () => {
    expect(suggestionNote(numeric)).toBe("3 values can't be read as numbers and will become empty (2 in another currency)");
    expect(suggestionNote({ failed_values: 3, other_currency: 0 })).toBe("3 values can't be read as numbers and will become empty");
    expect(suggestionNote(trim)).toBeNull();
    expect(effectNote({ failed_values: 4, other_currency: 1 })).toBe("4 values become empty (1 in another currency)");
    expect(effectNote(base)).toBeNull();
  });
  it("labels enrichment additions and refreshes", () => {
    const calendar: SuggestedStep = { ...base, group: "enrich", rows: 19883, selected: true, step: { operation: "add_calendar_features", column: "order_date" },
      added_columns: [{ formula: "holiday", name: "is_holiday", output: "is_holiday", renamed: false, replaces: true, role: "attribute" }] };
    expect(stepLabel(calendar)).toBe("Refresh public holidays and seasons from order_date");
    expect(stepLabel({ ...calendar, added_columns: [{ ...calendar.added_columns![0]!, replaces: false }] })).toBe("Add public holidays and seasons from order_date");
  });
  it("titles a preview block like its suggestion", () => {
    const effect: StepEffect = { operation: "remove_exact_duplicates", columns: ["a", "b"], cells_changed: 0, rows_changed: 0, rows_removed: 6, failed_values: 0, other_currency: 0 };
    expect(effectLabel(effect, { base_version_id: "v1", steps: [fullDup.step] })).toBe("Remove 6 duplicate rows (identical in every column)");
    expect(effectLabel({ ...effect, operation: "merge_category_variants", columns: ["category"], rows_changed: 9, rows_removed: 0 }, null))
      .toBe("Merge spelling variants in category (9 rows)");
  });
});

describe("cleaning ticks and request", () => {
  it("starts from the API's ticks, with every merge ticked", () => {
    expect(initialSelection(steps)).toMatchObject({ steps: [true, true, true, true, false], merges: [[true, true], [], [], [], []] });
  });
  it("treats the two duplicate steps as alternatives", () => {
    const picked = toggleStep(steps, initialSelection(steps), 4, true);
    expect([picked.steps[3], picked.steps[4]]).toEqual([false, true]);
    const back = toggleStep(steps, picked, 3, true);
    expect([back.steps[3], back.steps[4]]).toEqual([true, false]);
  });
  it("unticks the step when every merge is unticked, and ticks it again with a merge", () => {
    let sel = toggleMerge(initialSelection(steps), 0, 0, false);
    expect(sel.steps[0]).toBe(true);
    sel = toggleMerge(sel, 0, 1, false);
    expect(sel.steps[0]).toBe(false);
    expect(toggleMerge(sel, 0, 1, true).steps[0]).toBe(true);
    expect(toggleStep(steps, sel, 0, true).merges[0]).toEqual([true, true]);
  });
  it("sends the ticked steps as suggested, with only the ticked merges in the order shown", () => {
    const sel = toggleMerge(toggleStep(steps, initialSelection(steps), 1, false), 0, 0, false);
    expect(buildRequest(suggestions, sel)).toEqual({
      base_version_id: "v1",
      steps: [
        { operation: "merge_category_variants", column: "category", mapping: [{ from_value: "ELECTRONICS", to_value: "Electronics" }] },
        numeric.step,
        fullDup.step,
      ],
    });
  });
  it("links a warning to the step on its column", () => {
    const other: SuggestedStep = { ...merge, step: { operation: "merge_category_variants", column: "brand", mapping: [] }, merges: [] };
    const warning: QualityWarning = { code: "category_variants", message: "m", severity: "warning", values: [], column: "category", suggestion: "merge_category_variants" };
    expect(warningStepIndex(warning, [other, merge])).toBe(1);
    expect(warningStepIndex({ ...warning, suggestion: "parse_dates" }, steps)).toBeNull();
    expect(warningStepIndex({ ...warning, suggestion: null }, steps)).toBeNull();
    expect(warningStepIndex({ ...warning, code: "duplicate_rows", column: null, suggestion: "remove_exact_duplicates" }, steps)).toBe(3);
  });
});

describe("cleaning errors", () => {
  it("keeps the API's message for a changed dataset and offers Preview again", () => {
    const error = new ApiError("dataset_changed", "This dataset changed since you opened it.", 409);
    expect(friendlyApiError(error)).toMatchObject({ title: "This dataset has changed", message: "This dataset changed since you opened it." });
    expect(prepareFailure(error)).toMatchObject({ message: error.message, action: "preview-again", clearPreview: true, reload: "all" });
  });
  it("reloads the suggestions after invalid parameters and keeps the preview at the daily limit", () => {
    expect(prepareFailure(new ApiError("invalid_parameters", "A step is not valid.", 422))).toMatchObject({ message: "A step is not valid.", reload: "suggestions", action: null });
    expect(prepareFailure(new ApiError("daily_limit", "Applying counts as an upload.", 429))).toMatchObject({ message: "Applying counts as an upload.", clearPreview: false, reload: "none", action: null });
  });
  it("shows the API's own 503 message with Try again, unless the version may have been saved", () => {
    const running = "Your previous request on this data is still running. Please try again in a few seconds.";
    expect(prepareFailure(new ApiError("service_unavailable", running, 503, null, 5))).toMatchObject({ message: running, action: "retry", retryAfter: 5, reload: "none" });
    const saved = "We lost the connection. The new version may have been saved.";
    expect(prepareFailure(new ApiError("service_unavailable", saved, 503))).toMatchObject({ message: saved, action: null, reload: "all" });
  });
});

describe("cleaning API calls", () => {
  it("uses the three prepare endpoints with the request as the body", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}", { status: 200 }));
    const request = buildRequest(suggestions, initialSelection(steps));
    await api.prepareSuggestions("a/b");
    await api.preparePreview("a/b", request);
    await api.prepareApply("a/b", request);
    expect(f.mock.calls.map((c) => [String(c[0]).replace(/^.*\/api/, "/api"), c[1]?.method ?? "GET"])).toEqual([
      ["/api/datasets/a%2Fb/prepare/suggestions", "GET"],
      ["/api/datasets/a%2Fb/prepare/preview", "POST"],
      ["/api/datasets/a%2Fb/prepare/apply", "POST"],
    ]);
    expect(JSON.parse(String(f.mock.calls[2]![1]!.body))).toEqual(request);
    f.mockRestore();
  });
});
