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
import { api, ApiError, type FillCounts, type PreparePreviewResponse, type ProfileResponse, type SuggestionsResponse } from "@/lib/api/client";

const col = (name: string, null_count: number, inferred_type = "string") => ({ name, null_count, inferred_type });
const dateWarning = { code: "ambiguous_date_order", message: "order_date could be day/month or month/day.", severity: "warning", values: [], column: "order_date", count: 60, suggestion: "parse_dates" };
const profile = {
  dataset_id: "d", version_id: "v1", version_no: 1, columns: [],
  profile: { row_count: 100, column_count: 5, duplicate_rows: 0, duplicate_pct: 0, source: { file_type: "csv" }, warnings: [dateWarning],
    columns: [col("order_date", 0), col("category", 17), col("price", 8, "decimal"), col("quantity", 3, "integer"), col("city", 2)] },
} as unknown as ProfileResponse;
const zero = { group: "clean" as const, failed_values: 0, other_currency: 0 };
const counts = (over: Partial<FillCounts>): FillCounts => ({ filled_values: 0, invented_values: 0, no_value: 0, several_values: 0, single_row: 0, ...over });
const suggestions: SuggestionsResponse = { dataset_id: "d", version_id: "v1", version_no: 1, steps: [
  { ...zero, failed_values: 4, rows: 90, selected: false, step: { operation: "parse_dates", column: "order_date" },
    dates: { ambiguous_values: 60, failed_day_first: 4, failed_month_first: 9, order_proven: null, readings: [
      { value: "03/04/2026", day_first: "2026-04-03", day_first_display: "Apr 3, 2026", month_first: "2026-03-04", month_first_display: "Mar 4, 2026" },
      { value: "05/06/2026", day_first: "2026-06-05", day_first_display: "Jun 5, 2026", month_first: "2026-05-06", month_first_display: "May 6, 2026" },
    ] } },
  { ...zero, rows: 12, selected: true, step: { operation: "fill_missing", column: "category", method: "lookup", key_column: "product_name" },
    fill: counts({ filled_values: 12, several_values: 3, no_value: 2 }),
    fill_options: [{ step: { operation: "fill_missing", column: "category", method: "mode" }, fill: counts({ filled_values: 17, invented_values: 17, fill_display: "Shoes" }) }] },
  { ...zero, rows: 5, selected: false, step: { operation: "drop_rows_with_missing", columns: ["price", "quantity"] },
    drop: { sales_column: "sales_amount", sales_removed: 420, sales_removed_display: "$420.00", sales_share_display: "1.2%", sales_total: 35000 } },
] };
const effect = { cells_changed: 0, rows_changed: 0, rows_removed: 0, failed_values: 0, other_currency: 0 };
const preview: PreparePreviewResponse = {
  base_version_id: "v1", base_version_no: 1, next_version_no: 2, dataset_id: "d", failed_values: 0, rows_before: 100, rows_after: 95, warnings_before: 3, warnings_after: 1, type_changes: [], warnings: [],
  steps: [
    { ...effect, operation: "fill_missing", columns: ["category"], rows_changed: 17, fill: counts({ filled_values: 17, invented_values: 17, fill_display: "Shoes" }) },
    { ...effect, operation: "drop_rows_with_missing", columns: ["price", "quantity"], rows_removed: 5, drop: suggestions.steps[2]!.drop!,
      example_columns: ["price", "quantity"], examples: [{ row_number: 44, before: [null, 2], after: null }] },
  ],
};

function setup(profileData: ProfileResponse = profile) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["dataset-profile", "d"], profileData);
  render(<QueryClientProvider client={client}><OverviewTab datasetId="d" datasetName="Spring sales" access="owner" locale="en-CA" /></QueryClientProvider>);
}
const box = (name: string | RegExp) => screen.getByRole("checkbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
const ready = () => screen.findByRole("checkbox", { name: "Fill 12 empty category values from product_name" });
async function pickMethod(option: string | RegExp) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Method for category" }), { key: "ArrowDown" });
  fireEvent.keyDown(await screen.findByRole("option", { name: option }), { key: "Enter" });
}

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); Element.prototype.hasPointerCapture = () => false; });
beforeEach(() => {
  vi.restoreAllMocks(); vi.mocked(toast.error).mockClear();
  vi.spyOn(api, "datasetProfile").mockImplementation(() => new Promise(() => {}));
  vi.spyOn(api, "prepareSuggestions").mockResolvedValue(suggestions);
});
afterEach(cleanup);

describe("Clean data: fill, drop and dates", () => {
  it("shows the rows in the API's order, with their notes and the order of steps", async () => {
    setup();
    expect(await ready()).toBeChecked();
    const labels = screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-label") ?? document.querySelector(`label[for="${c.id}"]`)?.textContent);
    expect(labels.filter((l) => /^(Read|Fill|Remove 5)/.test(l ?? ""))).toEqual([
      "Read order_date as dates (90 values)", "Fill 12 empty category values from product_name", "Remove 5 rows with no price or quantity",
    ]);
    expect(screen.getByText("Copied from other rows with the same product_name. Nothing is invented.")).toBeInTheDocument();
    expect(screen.getByText("Left empty: 3 where product_name has several values, 2 with no product_name or no value to copy")).toBeInTheDocument();
    expect(screen.getByText("4 values can't be read as dates and will become empty")).toBeInTheDocument();
    expect(screen.getByText("This removes $420.00 of sales_amount (1.2% of the total).")).toBeInTheDocument();
    expect(screen.getByText("Counted after the fills above, if you tick them too.")).toBeInTheDocument();
    expect(screen.getByText("Steps run in this order: spelling and spaces, numbers, dates, duplicates, filling empty values, then removing rows that are still empty.")).toBeInTheDocument();
    expect(box("Remove 5 rows with no price or quantity")).not.toBeChecked();
  });
  it("shows the unclear date order warning without a fix link", async () => {
    setup();
    await ready();
    expect(screen.getByText("order_date could be day/month or month/day.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fix in Clean data" })).toBeNull();
  });
  it("keeps the date row locked until an order is chosen, then sends it", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue(preview);
    setup();
    await ready();
    const row = () => box("Read order_date as dates (90 values)");
    expect(row()).toBeDisabled();
    expect(screen.getByText("Dates like 03/04/2026 could be day/month or month/day. Which is it?")).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "false"]);
    expect(screen.getByRole("radio", { name: "Day first: 03/04/2026 is Apr 3, 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Value", "Day first", "Month first"]);
    expect(screen.getByText("May 6, 2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Month first: 03/04/2026 is Mar 4, 2026" }));
    expect(screen.getByText("9 values will become empty")).toBeInTheDocument();
    expect(row()).toBeEnabled();
    expect(row()).not.toBeChecked();
    fireEvent.click(row());
    fireEvent.click(button("Preview changes"));
    await waitFor(() => expect(api.preparePreview).toHaveBeenCalled());
    expect(vi.mocked(api.preparePreview).mock.calls[0]![1].steps).toEqual([
      { operation: "parse_dates", column: "order_date", order: "month_first" },
      { operation: "fill_missing", column: "category", method: "lookup", key_column: "product_name" },
    ]);
  });
  it("offers a proven order with a Change link", async () => {
    const first = suggestions.steps[0]!;
    vi.mocked(api.prepareSuggestions).mockResolvedValue({ ...suggestions, steps: [{ ...first, selected: true, dates: { ...first.dates!, order_proven: "day_first" } }] });
    setup();
    expect(await screen.findByRole("checkbox", { name: "Read order_date as dates (90 values)" })).toBeChecked();
    expect(screen.getByText(/Read as day\/month: some values only fit that order\./)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    fireEvent.click(button("Change"));
    expect(screen.getByRole("radio", { name: /^Day first/ })).toBeChecked();
  });
  it("switches the fill method, warns about invented values and needs a typed value", async () => {
    setup();
    await ready();
    await pickMethod("Fill 17 empty category values with the most frequent value (Shoes)");
    expect(box("Fill 17 empty category values with the most frequent value (Shoes)")).toBeChecked();
    expect(screen.getByText("17 values will be invented: they are not in your data.")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing is invented/)).toBeNull();
    await pickMethod("A value I type…");
    const input = screen.getByRole("textbox", { name: "Value for empty category cells" });
    expect(input).toHaveAttribute("maxlength", "200");
    expect(button("Preview changes")).toBeDisabled();
    fireEvent.change(input, { target: { value: " Unknown " } });
    expect(button("Preview changes")).toBeEnabled();
    vi.spyOn(api, "preparePreview").mockResolvedValue(preview);
    fireEvent.click(button("Preview changes"));
    await waitFor(() => expect(api.preparePreview).toHaveBeenCalledWith("d", { base_version_id: "v1", steps: [
      { operation: "fill_missing", column: "category", method: "constant", value: "Unknown" },
    ] }));
  });
  it("lets the columns of a drop step be chosen and hides the row when none is ticked", async () => {
    setup();
    await ready();
    const group = within(screen.getByRole("group", { name: "Remove rows where any of these columns is empty" }));
    expect(group.getAllByRole("checkbox").map((c) => [document.querySelector(`label[for="${c.id}"]`)?.textContent, c.getAttribute("aria-checked")]))
      .toEqual([["category", "false"], ["price", "true"], ["quantity", "true"], ["city", "false"]]);
    fireEvent.click(box("Remove 5 rows with no price or quantity"));
    fireEvent.click(group.getByRole("checkbox", { name: "quantity" }));
    expect(box("Remove rows with no price")).toBeChecked();
    expect(screen.queryByText(/This removes/)).toBeNull();
    fireEvent.click(group.getByRole("checkbox", { name: "price" }));
    expect(screen.queryByRole("checkbox", { name: /^Remove/ })).toBeNull();
    fireEvent.click(group.getByRole("checkbox", { name: "city" }));
    expect(box("Remove rows with no city")).not.toBeChecked();
  });
  it("never offers derived columns as Clean choices", async () => {
    const withDerived = { ...profile, columns: [{ column_name: "city", is_derived: true }] } as unknown as ProfileResponse;
    setup(withDerived);
    await ready();
    const group = within(screen.getByRole("group", { name: "Remove rows where any of these columns is empty" }));
    expect(group.queryByRole("checkbox", { name: "city" })).toBeNull();
    expect(group.getByRole("checkbox", { name: "price" })).toBeInTheDocument();
  });
  it("previews fills and removed rows, and needs both new boxes ticked before applying", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue(preview);
    setup();
    await ready();
    fireEvent.click(box("Remove 5 rows with no price or quantity"));
    fireEvent.click(button("Preview changes"));
    expect(await screen.findByText("17 values filled")).toBeInTheDocument();
    expect(screen.getByText("17 values invented")).toBeInTheDocument();
    expect(screen.getByText("5 rows removed")).toBeInTheDocument();
    expect(screen.getByText("$420.00 of sales_amount removed (1.2%)")).toBeInTheDocument();
    expect(screen.getByText("Removed: empty price or quantity")).toBeInTheDocument();
    const apply = button("Apply and create version 2");
    expect(apply).toBeDisabled();
    fireEvent.click(box("I understand that 17 values will be invented."));
    expect(apply).toBeDisabled();
    fireEvent.click(box("I understand that 5 rows will be removed ($420.00 of sales_amount)."));
    expect(apply).toBeEnabled();
  });
  it("shows a 422 message as it comes and keeps the ticks", async () => {
    const message = "These steps change nothing in this version, so no new version was made.";
    vi.spyOn(api, "preparePreview").mockRejectedValue(new ApiError("invalid_parameters", message, 422));
    setup();
    await ready();
    fireEvent.click(box("Remove 5 rows with no price or quantity"));
    fireEvent.click(button("Preview changes"));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(await screen.findByText(message)).toBeInTheDocument();
    await waitFor(() => expect(api.prepareSuggestions).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(button("Preview changes")).toBeEnabled());
    expect(box("Remove 5 rows with no price or quantity")).toBeChecked();
    expect(box("Fill 12 empty category values from product_name")).toBeChecked();
  });
});
