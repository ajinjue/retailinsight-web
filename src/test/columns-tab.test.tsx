import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ColumnsTab } from "@/components/data/ColumnsTab";
import type { DatasetColumn } from "@/lib/api/client";

const api = vi.hoisted(() => ({ datasetProfile: vi.fn(), updateColumns: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ api }));
vi.mock("@/components/data/ApiErrorNotice", () => ({ ApiErrorNotice: () => <div role="alert">Save failed</div> }));

const column: DatasetColumn = {
  column_name: "sales", confirmed_role: null, description: null, inferred_type: "decimal", is_derived: false, needs_confirmation: true,
  position: 0, role_confidence: 0.8, source_name: null, suggested_role: "revenue", unit: null,
};
function setup(readOnly = false, columns = [column]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["dataset-profile", "dataset"], { columns, profile: { columns: [] } });
  api.datasetProfile.mockImplementation(() => new Promise(() => {}));
  render(<QueryClientProvider client={client}><ColumnsTab datasetId="dataset" readOnly={readOnly} /></QueryClientProvider>);
  return client;
}
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("column confirmation", () => {
  it("renders HTML in a column name as plain text", () => {
    setup(true, [{ ...column, column_name: "<img src=x onerror=alert(1)>" }]);
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });

  it("individual confirmation enables saving the displayed suggestion", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
    api.updateColumns.mockResolvedValue({ columns: [{ ...column, confirmed_role: "revenue", needs_confirmation: false }] });
    fireEvent.click(screen.getByRole("button", { name: "Save column definitions" }));
    await waitFor(() => expect(api.updateColumns).toHaveBeenCalledWith("dataset", {
      columns: [{ column_name: "sales", confirmed_role: "revenue" }],
    }));
  });
  it("selecting the suggestion itself drafts a confirmation", async () => {
    setup();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.keyDown(await screen.findByRole("option", { name: "revenue" }), { key: "Enter" });
    expect(screen.getByRole("button", { name: "Save column definitions" })).toBeEnabled();
  });
  it("bulk confirmation leaves the saved count unchanged until the response succeeds", async () => {
    const second = { ...column, column_name: "qty", position: 1, suggested_role: "quantity" as const };
    const client = setup(false, [column, second]);
    let resolve: ((value: { columns: DatasetColumn[] }) => void) | undefined;
    api.updateColumns.mockImplementation(() => new Promise((done) => { resolve = done; }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm all suggestions" }));
    expect(client.getQueryData<{ columns: DatasetColumn[] }>(["dataset-profile", "dataset"])?.columns.filter((c) => !c.confirmed_role)).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Save column definitions" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Save column definitions" }));
    await waitFor(() => expect(api.updateColumns).toHaveBeenCalled());
    expect(api.updateColumns).toHaveBeenCalledWith("dataset", { columns: [
      { column_name: "sales", confirmed_role: "revenue" }, { column_name: "qty", confirmed_role: "quantity" },
    ] });
    await act(async () => { resolve?.({ columns: [
      { ...column, confirmed_role: "revenue", needs_confirmation: false },
      { ...second, confirmed_role: "quantity", needs_confirmation: false },
    ] }); });
    await waitFor(() => expect(client.getQueryData<{ columns: DatasetColumn[] }>(["dataset-profile", "dataset"])?.columns.filter((c) => !c.confirmed_role)).toHaveLength(0));
    expect(screen.getByRole("button", { name: "Save column definitions" })).toBeDisabled();
  });
  it("failed saves retain the draft and leave confirmed roles unchanged", async () => {
    const client = setup();
    api.updateColumns.mockRejectedValue(new Error("Unavailable"));
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save column definitions" }));
    await screen.findByRole("alert");
    expect(client.getQueryData<{ columns: DatasetColumn[] }>(["dataset-profile", "dataset"])?.columns[0]?.confirmed_role).toBeNull();
    expect(screen.getByRole("button", { name: "Save column definitions" })).toBeEnabled();
  });
  it("read-only columns cannot confirm or save roles", () => {
    setup(true);
    expect(within(screen.getByRole("list")).getByRole("combobox")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save column definitions" })).toBeNull();
  });
  it("marks derived columns, fixes their role and explains the formula", () => {
    const derived: DatasetColumn = { ...column, column_name: "is_weekend", confirmed_role: "attribute", suggested_role: "attribute",
      needs_confirmation: false, is_derived: true, derivation: { formula: "day of week is Saturday or Sunday" } };
    setup(false, [derived]);
    expect(screen.getByText("Added by Enrich")).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(screen.getByRole("combobox")).toHaveTextContent("attribute");
    fireEvent.click(screen.getByText("How this column is added"));
    expect(screen.getByText("day of week is Saturday or Sunday")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm all suggestions" })).toBeNull();
  });
});

describe("incompatible suggestions", () => {
  const textSales = { ...column, inferred_type: "string" as const };
  const product = { ...column, column_name: "product", position: 1, inferred_type: "category" as const, suggested_role: "product" as const };
  it("bulk save skips text revenue and sends only the product", async () => {
    setup(false, [textSales, product]);
    expect(screen.getByText("1 column needs your confirmation. 1 column needs cleaning first.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm all suggestions" }));
    api.updateColumns.mockResolvedValue({ columns: [textSales, { ...product, confirmed_role: "product", needs_confirmation: false }] });
    fireEvent.click(screen.getByRole("button", { name: "Save column definitions" }));
    await waitFor(() => expect(api.updateColumns).toHaveBeenCalledWith("dataset", { columns: [{ column_name: "product", confirmed_role: "product" }] }));
    await screen.findByText("1 column needs cleaning first.");
  });
  it("explains text numbers, disables Confirm and incompatible role options", async () => {
    setup(false, [textSales]);
    const note = screen.getByText("These numbers are stored as text. Clean this column first, then confirm its role.");
    expect(screen.getByText("Needs cleaning")).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-describedby", note.id);
    expect(screen.getByRole("button", { name: /^Confirm$/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Confirm all suggestions" })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    expect(await screen.findByRole("option", { name: /^revenue$/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("option", { name: /^product$/ })).not.toHaveAttribute("aria-disabled", "true");
  });
  it("allows the same text revenue column to be confirmed after it becomes decimal", async () => {
    const client = setup(false, [textSales]);
    expect(screen.getByRole("button", { name: /^Confirm$/ })).toBeDisabled();
    await act(async () => { client.setQueryData(["dataset-profile", "dataset"], { columns: [column], profile: { columns: [] } }); });
    await waitFor(() => expect(screen.getByRole("button", { name: /^Confirm$/ })).toBeEnabled());
    expect(screen.queryByText("Needs cleaning")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
    api.updateColumns.mockResolvedValue({ columns: [{ ...column, confirmed_role: "revenue", needs_confirmation: false }] });
    fireEvent.click(screen.getByRole("button", { name: "Save column definitions" }));
    await waitFor(() => expect(api.updateColumns).toHaveBeenCalledWith("dataset", { columns: [{ column_name: "sales", confirmed_role: "revenue" }] }));
  });
  it("explains text dates", () => {
    setup(false, [{ ...textSales, suggested_role: "date" }]);
    expect(screen.getByText("These dates are stored as text. Clean this column first, then confirm its role.")).toBeInTheDocument();
  });
  it.each([
    [[column], "1 column needs your confirmation."],
    [[column, { ...column, column_name: "second", position: 1 }], "2 columns need your confirmation."],
    [[textSales], "1 column needs cleaning first."],
    [[textSales, { ...textSales, column_name: "second", position: 1 }], "2 columns need cleaning first."],
    [[{ ...column, confirmed_role: "revenue" as const }], "All columns are confirmed."],
  ])("uses saved counts and singular/plural wording", (columns, text) => {
    setup(false, columns);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
  it("discards a role draft when refreshed types no longer fit", async () => {
    const client = setup();
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
    expect(screen.getByRole("button", { name: "Save column definitions" })).toBeEnabled();
    await act(async () => { client.setQueryData(["dataset-profile", "dataset"], { columns: [textSales], profile: { columns: [] } }); });
    await waitFor(() => expect(screen.getByRole("button", { name: "Save column definitions" })).toBeDisabled());
    expect(screen.queryByText("Unsaved")).toBeNull();
  });
});


it("clears old drafts when switching datasets", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  api.datasetProfile.mockImplementation(() => new Promise(() => {}));
  client.setQueryData(["dataset-profile", "first"], { columns: [column], profile: { columns: [] } });
  client.setQueryData(["dataset-profile", "second"], { columns: [{ ...column, inferred_type: "string" }], profile: { columns: [] } });
  const view = render(<QueryClientProvider client={client}><ColumnsTab datasetId="first" readOnly={false} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
  expect(screen.getByRole("button", { name: "Save column definitions" })).toBeEnabled();
  view.rerender(<QueryClientProvider client={client}><ColumnsTab datasetId="second" readOnly={false} /></QueryClientProvider>);
  expect(screen.getByRole("button", { name: "Save column definitions" })).toBeDisabled();
  expect(screen.queryByText("Unsaved")).toBeNull();
});
