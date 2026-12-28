import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) } },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, search, children }: { to: string; params?: { datasetId?: string }; search?: { tab?: string }; children: ReactNode }) => {
    const path = to.replace("$datasetId", params?.datasetId ?? "");
    return <a href={`${path}${search?.tab ? `?tab=${search.tab}` : ""}`}>{children}</a>;
  },
}));

import { toast } from "sonner";
import { OverviewTab } from "@/components/data/OverviewTab";
import { api, ApiError, type PreparePreviewResponse, type ProfileResponse, type SuggestionsResponse } from "@/lib/api/client";

const profile = {
  dataset_id: "d", version_id: "v1", version_no: 1, columns: [],
  profile: { row_count: 19883, column_count: 4, duplicate_rows: 0, duplicate_pct: 0, source: { file_type: "csv" }, columns: [], warnings: [] },
} as unknown as ProfileResponse;
const clean = { group: "clean" as const, failed_values: 0, other_currency: 0, rows: 4, selected: true,
  step: { operation: "trim_and_normalise_text" as const, columns: ["city"], case: "keep" as const } };
const renamed = { formula: "weekend(order_date)", name: "is_weekend_2", output: "is_weekend", renamed: true, replaces: false, role: "attribute" };
const renameText = "is_weekend is added as is_weekend_2: your file already has a column called is_weekend.";
const calendar = {
  country: "CA", country_name: "Canada", region: "ON", region_name: "Ontario", holiday_count: 1, holidays_version: "1", national_only: false, season_added: true,
  holidays: [{ date: "2026-08-03", date_display: "Aug 3, 2026", name: "Civic Holiday", name_display: "Civic Holiday" }],
  notes: [renameText, "National and regional holidays are included."],
};
const suggestions: SuggestionsResponse = { dataset_id: "d", version_id: "v1", version_no: 1, steps: [
  clean,
  { group: "enrich", failed_values: 0, other_currency: 0, rows: 19883, selected: true, step: { operation: "add_date_parts", column: "order_date" },
    added_columns: [{ formula: "year(order_date)", name: "order_year", output: "order_year", renamed: false, replaces: false, role: "attribute" }] },
  { group: "enrich", failed_values: 0, other_currency: 0, rows: 19883, selected: true, step: { operation: "add_calendar_features", column: "order_date" },
    calendar, added_columns: [renamed] },
  { group: "enrich", failed_values: 0, other_currency: 0, rows: 0, selected: true, step: { operation: "add_calendar_features", column: "other_date" },
    blocked: { reason: "country_missing", message: "Add your country in Business profile first." } },
  { group: "enrich", failed_values: 0, other_currency: 0, rows: 0, selected: true, step: { operation: "add_date_parts", column: "missing_date" },
    blocked: { reason: "no_date_column", message: "Confirm a date column first." } },
] };
const effect = { cells_changed: 0, rows_changed: 19883, rows_removed: 0, failed_values: 0, other_currency: 0 };
const preview: PreparePreviewResponse = {
  base_version_id: "v1", base_version_no: 1, next_version_no: 2, dataset_id: "d", failed_values: 0, rows_before: 19883, rows_after: 19883,
  warnings_before: 0, warnings_after: 0, type_changes: [], warnings: [], derived: { rows_changed: 1, notes: ["One derived holiday value changed."] },
  steps: [
    { ...effect, operation: "add_date_parts", columns: ["order_date"], example_columns: ["order_date", "order_year"],
      examples: [{ row_number: 1, before: ["2026-08-03", null], after: ["2026-08-03", 2026] }] },
    { ...effect, operation: "add_calendar_features", columns: ["order_date"], calendar, added_columns: [renamed], example_columns: ["order_date", "is_weekend_2"],
      examples: [{ row_number: 1, before: ["2026-08-03", null], after: ["2026-08-03", true] }] },
  ],
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["dataset-profile", "d"], profile);
  render(<QueryClientProvider client={client}><OverviewTab datasetId="d" datasetName="Sales" access="owner" locale="en-CA" /></QueryClientProvider>);
}
const enrichTab = () => screen.findByRole("tab", { name: "Enrich data" });
async function openEnrich() {
  const tab = await enrichTab();
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
  await waitFor(() => expect(tab).toHaveAttribute("aria-selected", "true"));
}

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => {
  vi.restoreAllMocks(); vi.mocked(toast.error).mockClear();
  vi.spyOn(api, "datasetProfile").mockImplementation(() => new Promise(() => {}));
  vi.spyOn(api, "prepareSuggestions").mockResolvedValue(suggestions);
});
afterEach(cleanup);

describe("Enrich data", () => {
  it("shows enrichment rows, holidays, one renamed-column note and blocked guidance", async () => {
    setup();
    await openEnrich();
    expect(screen.getByRole("checkbox", { name: "Add date parts from order_date" })).toBeChecked();
    expect(screen.getByText("order_year")).toBeInTheDocument();
    expect(screen.getByText("Holidays for Canada, Ontario (1 in your data's dates)")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Civic Holiday" })).toBeInTheDocument();
    expect(screen.getAllByText(renameText)).toHaveLength(1);
    const blocked = screen.getByRole("checkbox", { name: "Add public holidays and seasons from other_date" });
    expect(blocked).toBeDisabled();
    expect(blocked).not.toBeChecked();
    expect(screen.getByText("Add your country in Business profile first.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Business profile" })).toHaveAttribute("href", "/business-profile");
    expect(screen.getByRole("link", { name: "Open Columns" })).toHaveAttribute("href", "/data/d?tab=columns");
  });

  it("previews only its own steps with localized row counts, examples, holidays and derived notes", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue(preview);
    setup();
    await openEnrich();
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
    expect(await screen.findByText("19,883 rows → 19,883 rows")).toBeInTheDocument();
    expect(api.preparePreview).toHaveBeenCalledWith("d", { base_version_id: "v1", steps: [
      { operation: "add_date_parts", column: "order_date" },
      { operation: "add_calendar_features", column: "order_date" },
    ] });
    expect(screen.getAllByText("19,883 rows get values")).toHaveLength(2);
    expect(screen.getByText("— → 2026")).toBeInTheDocument();
    expect(screen.getAllByText("Aug 3, 2026").length).toBeGreaterThan(1);
    expect(screen.getByText("One derived holiday value changed.")).toBeInTheDocument();
  });

  it("uses API next version 3 in the enrich panel from base version 1", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue({ ...preview, next_version_no: 3 });
    setup(); await openEnrich();
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
    expect(await screen.findByRole("button", { name: "Apply and create version 3" })).toBeInTheDocument();
  });

  it("keeps a 422 message and the ticks", async () => {
    const message = "Adding these columns would give 105 columns; the limit is 100. Nothing was changed.";
    vi.spyOn(api, "preparePreview").mockRejectedValue(new ApiError("invalid_parameters", message, 422));
    setup();
    await openEnrich();
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.getByRole("checkbox", { name: "Add date parts from order_date" })).toBeChecked();
  });

  it("sends only Clean steps from the Clean tab", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue({ ...preview, steps: [] });
    setup();
    await enrichTab();
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
    await waitFor(() => expect(api.preparePreview).toHaveBeenCalledWith("d", { base_version_id: "v1", steps: [clean.step] }));
  });

  it("explains when everything is already up to date", async () => {
    vi.mocked(api.prepareSuggestions).mockResolvedValue({ ...suggestions, steps: [clean] });
    setup();
    await openEnrich();
    expect(screen.getByText("Nothing to add: date parts and holiday features are already up to date.")).toBeInTheDocument();
  });
});
