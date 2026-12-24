import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { EnrichDataSteps } from "@/components/data/EnrichDataSteps";
import { ColumnCard } from "@/components/data/ColumnCard";
import { api, type DatasetColumn } from "@/lib/api/client";
import { buildRequest, canPreview, initialSelection, setChoice, toggleStep } from "@/lib/prepare";
import { marginLocked } from "@/lib/enrich-money";
import { moneyPreview, moneySuggestions } from "./fixtures/enrich-money";

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "test" } } })) } } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const steps = moneySuggestions.steps;
const box = (name: string) => screen.getByRole("checkbox", { name });
const netName = "Add net sales from sales_amount";
const marginName = "Add gross profit and gross margin (%) from sales_amount";
const bandName = "Add value bands of sales_amount";
function setup() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <EnrichDataSteps datasetId="d" datasetName="Sales" suggestions={moneySuggestions} refreshing={false} locale="en-CA" />
  </QueryClientProvider>);
}

describe("Money step request rules", () => {
  it("cannot tick or send a net-sales step without a definition, even with forced selection", () => {
    const only = { ...moneySuggestions, steps: [steps[0]!] };
    let sel = initialSelection(only.steps);
    expect(sel.steps).toEqual([false]);
    sel = toggleStep(only.steps, sel, 0, true);
    expect(canPreview(only.steps, sel)).toBe(false);
    expect(buildRequest(only, { ...sel, steps: [true] }).steps).toEqual([]);
    sel = setChoice(only.steps, sel, 0, { definition: "already_net" });
    sel = toggleStep(only.steps, sel, 0, true);
    expect(buildRequest(only, sel).steps).toEqual([steps[0]!.choices![1]!.step]);
    expect(buildRequest(only, sel).steps[0]).toBe(steps[0]!.choices![1]!.step);
  });

  it("unlocks dependent margin only with a ticked ready prerequisite, and relocks after unticking", () => {
    let sel = initialSelection(steps);
    expect(sel.steps[1]).toBe(false);
    sel = setChoice(steps, sel, 0, { definition: "subtract_discount" });
    expect(marginLocked(steps, sel.steps, sel.choices, 1)).toBe(true);
    sel = toggleStep(steps, sel, 0, true);
    sel = toggleStep(steps, sel, 1, true);
    expect(sel.steps[1]).toBe(true);
    sel = toggleStep(steps, sel, 0, false);
    expect(sel.steps[1]).toBe(false);
    expect(marginLocked(steps, sel.steps, sel.choices, 1)).toBe(true);
    sel = setChoice(steps, sel, 1, { basis: "revenue" });
    sel = toggleStep(steps, sel, 1, true);
    expect(buildRequest(moneySuggestions, sel).steps).toContainEqual(steps[1]!.choices![0]!.step);
    sel = setChoice(steps, sel, 1, { basis: "net_sales" });
    expect(sel.steps[1]).toBe(false);
    const noRequirements = [{ ...steps[1]!, requires: [] }];
    expect(initialSelection(noRequirements).steps).toEqual([true]);
  });

  it.each([["", "10"], ["10", "10"], ["20", "10"], ["NaN", "10"], ["Infinity", "10"]])("refuses invalid own limits %s/%s", (low, high) => {
    const only = { ...moneySuggestions, steps: [steps[3]!] };
    let sel = setChoice(only.steps, initialSelection(only.steps), 0, { bands: "own", low, high });
    sel = toggleStep(only.steps, sel, 0, true);
    expect(canPreview(only.steps, sel)).toBe(false);
    expect(buildRequest(only, sel).steps).toEqual([]);
  });
  it("sends increasing own limits without changing the API suggestion", () => {
    let sel = setChoice(steps, initialSelection(steps), 3, { bands: "own", low: "-5", high: "10.5" });
    sel = toggleStep(steps, sel, 3, true);
    expect(buildRequest(moneySuggestions, sel).steps).toContainEqual({ operation: "add_value_bands", column: "sales_amount", limits: [-5, 10.5] });
    expect(steps[3]!.step).toEqual({ operation: "add_value_bands", column: "sales_amount", limits: null });
    sel = setChoice(steps, sel, 3, { low: "20" });
    expect(sel.steps[3]).toBe(false);
  });
});

describe("Money Enrich controls and preview", () => {
  it.each(["no_revenue_column", "no_discount_column", "no_cost_column", "no_quantity_column"] as const)("links %s to Columns and never ticks the blocked row", (reason) => {
    render(<QueryClientProvider client={new QueryClient()}><EnrichDataSteps datasetId="d" datasetName="Sales" refreshing={false} locale="en-CA"
      suggestions={{ ...moneySuggestions, steps: [{ ...steps[2]!, blocked: { reason, message: "Confirm the source column first." } }] }} /></QueryClientProvider>);
    expect(box("Add unit price from sales_amount ÷ quantity")).toBeDisabled();
    expect(box("Add unit price from sales_amount ÷ quantity")).not.toBeChecked();
    expect(screen.getByText("Confirm the source column first.")).toBeInTheDocument();
    expect(screen.getByText("Open Columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Preview changes" })).toBeDisabled();
  });

  it("shows legends, no net default, unit-price selection, dependency guidance and own-limit validation", () => {
    setup();
    expect(screen.getByRole("group", { name: "Net sales definition" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Revenue minus discount" })).not.toBeChecked();
    expect(box(netName)).toBeDisabled();
    expect(box(marginName)).toBeDisabled();
    expect(box("Add unit price from sales_amount ÷ quantity")).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Revenue minus discount" }));
    expect(box(netName)).not.toBeDisabled();
    expect(box(marginName)).toBeDisabled();
    fireEvent.click(box(netName));
    expect(box(marginName)).not.toBeDisabled();
    fireEvent.click(box(marginName));
    fireEvent.click(box(netName));
    expect(box(marginName)).not.toBeChecked();
    expect(box(marginName)).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "On revenue" }));
    expect(box(marginName)).not.toBeDisabled();
    expect(screen.getByText("gross profit = sales_amount − cost_amount")).toBeInTheDocument();
    expect(box(bandName)).not.toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "My own limits" }));
    expect(box(bandName)).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Low up to"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("High above"), { target: { value: "10" } });
    expect(box(bandName)).toBeDisabled();
    fireEvent.change(screen.getByLabelText("High above"), { target: { value: "30" } });
    expect(box(bandName)).not.toBeDisabled();
  });

  it("previews and applies the same ready steps, with API formulas, notes, bands and examples", async () => {
    vi.spyOn(api, "preparePreview").mockResolvedValue(moneyPreview);
    const apply = vi.spyOn(api, "prepareApply").mockImplementation(() => new Promise(() => {}));
    setup();
    fireEvent.click(screen.getByRole("radio", { name: "Revenue minus discount" }));
    fireEvent.click(box(netName));
    fireEvent.click(box(marginName));
    fireEvent.click(box(bandName));
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
    const preview = await screen.findByRole("region", { name: "Preview of changes" });
    expect(within(preview).getByText("Preview net sales formula")).toBeInTheDocument();
    expect(within(preview).getByText("Preview gross profit formula")).toBeInTheDocument();
    expect(within(preview).getByText("Preview unit price formula")).toBeInTheDocument();
    expect(within(preview).getAllByText("592 rows have no cost_amount: gross_profit is left empty for them.")).toHaveLength(3);
    expect(within(preview).getByRole("cell", { name: "19,883" })).toBeInTheDocument();
    expect(within(preview).getByText("— → 100")).toBeInTheDocument();
    const request = { base_version_id: "v1", steps: [steps[0]!.choices![0]!.step, steps[1]!.step, steps[2]!.step, steps[3]!.step] };
    expect(api.preparePreview).toHaveBeenCalledWith("d", request);
    fireEvent.click(screen.getByRole("button", { name: "Apply and create version 2" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(apply).toHaveBeenCalledWith("d", request));
  });

  it("shows a derived column's confirmed money role as read-only", () => {
    const column = { column_name: "gross_margin_pct", confirmed_role: "margin", suggested_role: "attribute", is_derived: true, position: 0,
      inferred_type: "decimal", needs_confirmation: false, derivation: { formula: "gross_profit / net_sales × 100" } , description: null, role_confidence: null, source_name: null, unit: null } satisfies DatasetColumn;
    render(<ColumnCard column={column} stats={undefined} draft={{ role: null, description: "", unit: "" }} readOnly={false} onChange={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: "Role" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Role" })).toHaveTextContent("margin");
    expect(screen.getByText("gross_profit / net_sales × 100")).toBeInTheDocument();
  });
});