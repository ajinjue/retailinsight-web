import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) } },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a> }));

import { toast } from "sonner";
import { OverviewTab } from "@/components/data/OverviewTab";
import { DatasetVersionBadge } from "@/components/data/DatasetVersionBadge";
import type { CleanAccess } from "@/components/data/CleanDataCard";
import { api, ApiError, type PreparePreviewResponse, type ProfileResponse, type SuggestionsResponse } from "@/lib/api/client";

const warning = { code: "duplicate_rows", message: "6 rows are exact duplicates.", severity: "warning", values: [], count: 6, suggestion: "remove_exact_duplicates" };
const profile = (versionNo: number) => ({
  dataset_id: "d", version_id: `v${versionNo}`, version_no: versionNo, columns: [],
  profile: { row_count: 100, column_count: 4, duplicate_rows: 6, duplicate_pct: 6, source: { file_type: "csv" }, columns: [], warnings: [warning] },
}) as unknown as ProfileResponse;
const zero = { group: "clean" as const, failed_values: 0, other_currency: 0 };
const suggestions: SuggestionsResponse = { dataset_id: "d", version_id: "v1", version_no: 1, steps: [
  { ...zero, rows: 14, selected: true, step: { operation: "merge_category_variants", column: "category", mapping: [] },
    merges: [{ from_value: "electronics ", to_value: "Electronics", rows: 9 }, { from_value: "ELECTRONICS", to_value: "Electronics", rows: 5 }] },
  { ...zero, failed_values: 3, other_currency: 1, rows: 40, selected: true, step: { operation: "convert_to_numeric", columns: ["price"] } },
  { ...zero, rows: 6, selected: true, step: { operation: "remove_exact_duplicates" } },
  { ...zero, rows: 11, selected: false, step: { operation: "remove_exact_duplicates", columns: ["order_id"] } },
] };
const effect = { cells_changed: 0, rows_changed: 0, rows_removed: 0, failed_values: 0, other_currency: 0 };
const previewOf = (failed: number): PreparePreviewResponse => ({
  base_version_id: "v1", base_version_no: 1, next_version_no: 2, dataset_id: "d", failed_values: failed, rows_before: 100, rows_after: 94, warnings_before: 3, warnings_after: 1,
  type_changes: [{ column: "price", before: "text", after: "decimal" }],
  warnings: [{ code: "high_missing", message: "Price has many empty values.", severity: "info", values: [] }],
  steps: [
    { ...effect, operation: "convert_to_numeric", columns: ["price"], rows_changed: 40, failed_values: failed, other_currency: 1, example_columns: ["price"],
      examples: [{ row_number: 7, before: ["$12.50"], after: [12.5] }, { row_number: 9, before: ["n/a"], after: [null] }] },
    { ...effect, operation: "remove_exact_duplicates", columns: [], rows_removed: 6, example_columns: ["order_id"],
      examples: [{ row_number: 31, before: ["A-1"], after: null, duplicate_of: 12 }] },
  ],
});

let client: QueryClient;
function setup(access: CleanAccess = "owner") {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["dataset-profile", "d"], profile(1));
  render(<QueryClientProvider client={client}><OverviewTab datasetId="d" datasetName="Spring sales" access={access} locale="en-CA" /></QueryClientProvider>);
}
const box = (name: string | RegExp) => screen.getByRole("checkbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
async function previewed(failed = 0) {
  vi.spyOn(api, "preparePreview").mockResolvedValue(previewOf(failed));
  setup();
  fireEvent.click(await screen.findByRole("button", { name: "Preview changes" }));
  await screen.findByText("100 rows → 94 rows");
}
async function confirmApply() {
  fireEvent.click(button("Apply and create version 2"));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Apply" }));
}

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => {
  vi.restoreAllMocks(); vi.mocked(toast.error).mockClear(); vi.mocked(toast.success).mockClear();
  vi.spyOn(api, "datasetProfile").mockImplementation(() => new Promise(() => {}));
  vi.spyOn(api, "datasetPreview").mockImplementation(() => new Promise(() => {}));
  vi.spyOn(api, "prepareSuggestions").mockResolvedValue(suggestions);
});
afterEach(cleanup);

describe("version badge", () => {
  it("marks a later version as updated", () => {
    for (const [no, text] of [[1, "Version 1"], [2, "Version 2 · updated"]] as const) {
      const qc = new QueryClient();
      qc.setQueryData(["dataset-profile", "d"], profile(no));
      render(<QueryClientProvider client={qc}><DatasetVersionBadge datasetId="d" /></QueryClientProvider>);
      expect(screen.getByText(text, { exact: true })).toBeInTheDocument();
      cleanup();
    }
  });
});

describe("Clean data card", () => {
  it("is locked for guests and the sample dataset, without calling the API", () => {
    setup("guest");
    expect(screen.getByText(/Guests can explore the sample dataset\./).textContent).toBe("Guests can explore the sample dataset. Create a free account to upload, clean and enrich your own data.");
    expect(screen.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", "/sign-up");
    expect(button("Preview changes")).toBeDisabled();
    expect(screen.queryByRole("tab", { name: "Enrich data" })).toBeNull();
    cleanup();
    setup("demo");
    expect(screen.getByText("The sample dataset can't be changed. Upload your own file to clean it.")).toBeInTheDocument();
    expect(button("Reset")).toBeDisabled();
    expect(screen.queryByRole("tab", { name: "Enrich data" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Fix in Clean data" })).toBeNull();
    expect(api.prepareSuggestions).not.toHaveBeenCalled();
  });
  it("says so when nothing is suggested", async () => {
    vi.mocked(api.prepareSuggestions).mockResolvedValue({ ...suggestions, steps: [] });
    setup();
    expect(await screen.findByText("Your data looks clean: no cleaning steps are suggested.")).toBeInTheDocument();
  });
  it("lists the steps with the API's ticks and resets to them", async () => {
    setup();
    expect(await screen.findByRole("checkbox", { name: "Merge spelling variants in category (14 rows)" })).toBeChecked();
    expect(box("“electronics␣” → “Electronics” (9 rows)")).toBeChecked();
    expect(screen.getByText("3 values can't be read as numbers and will become empty (1 in another currency)")).toBeInTheDocument();
    const full = () => box("Remove 6 duplicate rows (identical in every column)");
    const keyed = () => box(/^Remove rows that repeat a order_id/);
    expect(keyed()).not.toBeChecked();
    fireEvent.click(keyed());
    expect(full()).not.toBeChecked();
    fireEvent.click(box(/“electronics␣”/));
    fireEvent.click(box(/“ELECTRONICS”/));
    expect(box(/^Merge spelling variants/)).not.toBeChecked();
    fireEvent.click(button("Reset"));
    expect(box(/^Merge spelling variants/)).toBeChecked();
    expect(full()).toBeChecked();
    expect(keyed()).not.toBeChecked();
    for (const name of [/^Merge/, /^Convert/, /^Remove 6/]) fireEvent.click(box(name));
    expect(button("Preview changes")).toBeDisabled();
  });
  it("highlights the matching step from a quality warning for two seconds", async () => {
    setup();
    const link = await screen.findByRole("button", { name: "Fix in Clean data" });
    vi.useFakeTimers();
    try {
      fireEvent.click(link);
      const row = box("Remove 6 duplicate rows (identical in every column)").closest("li");
      expect(row).toHaveAttribute("data-highlighted", "true");
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
      vi.advanceTimersByTime(2000);
      await vi.waitFor(() => expect(row).not.toHaveAttribute("data-highlighted"));
    } finally { vi.useRealTimers(); }
  });
  it("returns to the Clean tab when a quality warning asks for a fix", async () => {
    setup();
    const enrich = await screen.findByRole("tab", { name: "Enrich data" });
    fireEvent.mouseDown(enrich, { button: 0 });
    fireEvent.click(enrich);
    await waitFor(() => expect(enrich).toHaveAttribute("aria-selected", "true"));
    fireEvent.click(await screen.findByRole("button", { name: "Fix in Clean data" }));
    const clean = screen.getByRole("tab", { name: "Clean data" });
    await waitFor(() => expect(clean).toHaveAttribute("aria-selected", "true"));
    expect(box("Remove 6 duplicate rows (identical in every column)").closest("li")).toHaveAttribute("data-highlighted", "true");
  });
  it("previews the ticked steps and clears the preview when a tick changes", async () => {
    await previewed();
    expect(api.preparePreview).toHaveBeenCalledWith("d", { base_version_id: "v1", steps: [
      { operation: "merge_category_variants", column: "category", mapping: [{ from_value: "electronics ", to_value: "Electronics" }, { from_value: "ELECTRONICS", to_value: "Electronics" }] },
      { operation: "convert_to_numeric", columns: ["price"] },
      { operation: "remove_exact_duplicates" },
    ] });
    expect(screen.getByText("Quality warnings: 3 → 1")).toBeInTheDocument();
    expect(screen.getByText("price: text → decimal")).toBeInTheDocument();
    expect(screen.getByText("$12.50 → 12.5")).toBeInTheDocument();
    expect(screen.getByText("n/a → (empty)")).toBeInTheDocument();
    expect(screen.getByText("Removed: same as row 12")).toBeInTheDocument();
    expect(screen.getByText("Price has many empty values.")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Row", "price", "Row", "order_id"]);
    fireEvent.click(box(/^Convert/));
    expect(screen.queryByText("100 rows → 94 rows")).toBeNull();
    expect(screen.queryByRole("button", { name: "Apply and create version 2" })).toBeNull();
  });
  it("formats preview row counts in the business locale", async () => {
    const data = previewOf(0);
    data.rows_before = 19883;
    data.rows_after = 19883;
    data.steps[0]!.rows_changed = 12345;
    vi.spyOn(api, "preparePreview").mockResolvedValue(data);
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Preview changes" }));
    expect(await screen.findByText("19,883 rows → 19,883 rows")).toBeInTheDocument();
    expect(screen.getByText("12,345 rows changed")).toBeInTheDocument();
    expect(screen.getByText("Convert price to numbers (12,345 rows)")).toBeInTheDocument();
  });
  it("uses next version 3 after returning to base version 1", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue({ ...previewOf(0), next_version_no: 3 });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Preview changes" }));
    const apply = await screen.findByRole("button", { name: "Apply and create version 3" });
    fireEvent.click(apply);
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("Version 1 and your original file are kept unchanged.");
  });
  it("needs the empty-values box ticked before applying", async () => {
    await previewed(3);
    expect(screen.getByText("3 values will become empty")).toBeInTheDocument();
    expect(button("Apply and create version 2")).toBeDisabled();
    fireEvent.click(box("I understand that 3 values will become empty."));
    expect(button("Apply and create version 2")).toBeEnabled();
  });
  it("applies after confirmation and shows the new version", async () => {
    await previewed();
    const next = profile(2);
    vi.spyOn(api, "prepareApply").mockResolvedValue({ ...next, parent_version_id: "v1", steps: [] });
    fireEvent.click(button("Apply and create version 2"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("This creates version 2 of Spring sales and makes it the active version. Version 1 and your original file are kept unchanged. Applying counts as one of today's uploads.");
    expect(api.prepareApply).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Version 2 is now active. Version 1 is kept."));
    expect(api.prepareApply).toHaveBeenCalledWith("d", vi.mocked(api.preparePreview).mock.calls[0]![1]);
    expect(client.getQueryData<ProfileResponse>(["dataset-profile", "d"])?.version_no).toBe(2);
    await waitFor(() => expect(screen.queryByText("100 rows → 94 rows")).toBeNull());
    await waitFor(() => expect(api.prepareSuggestions).toHaveBeenCalledTimes(2));
  });
  it("never reports success after a failed apply, and offers Try again with the API's message", async () => {
    await previewed();
    const message = "Your previous request on this data is still running. Please try again in a few seconds.";
    const apply = vi.spyOn(api, "prepareApply").mockRejectedValue(new ApiError("service_unavailable", message, 503));
    await confirmApply();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByText("100 rows → 94 rows")).toBeInTheDocument();
    expect(box(/^Convert/)).toBeChecked();
    fireEvent.click(button("Try again"));
    await waitFor(() => expect(apply).toHaveBeenCalledTimes(2));
  });
  it("reloads instead of offering Try again when the version may have been saved", async () => {
    await previewed();
    const message = "The request timed out. The new version may have been saved.";
    vi.spyOn(api, "prepareApply").mockRejectedValue(new ApiError("service_unavailable", message, 503));
    await confirmApply();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    await waitFor(() => expect(api.datasetProfile).toHaveBeenCalled());
  });
  it("clears the preview and offers Preview again when the dataset has changed", async () => {
    await previewed();
    const message = "This dataset was changed in another tab.";
    vi.spyOn(api, "prepareApply").mockRejectedValue(new ApiError("dataset_changed", message, 409));
    await confirmApply();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.queryByText("100 rows → 94 rows")).toBeNull();
    expect(button("Preview again")).toBeInTheDocument();
    expect(box(/^Convert/)).toBeChecked();
    await waitFor(() => expect(api.datasetProfile).toHaveBeenCalled());
  });
  it("keeps the preview when the daily limit is reached", async () => {
    await previewed();
    const message = "You've reached today's upload limit. Applying counts as an upload.";
    vi.spyOn(api, "prepareApply").mockRejectedValue(new ApiError("daily_limit", message, 429));
    await confirmApply();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.getByText("100 rows → 94 rows")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
