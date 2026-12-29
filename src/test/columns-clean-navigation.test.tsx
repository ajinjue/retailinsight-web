import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DatasetDetail, type DatasetTab } from "@/components/data/DatasetDetail";

const state = vi.hoisted(() => ({ guest: false, demo: false, owner: true, loading: false }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("@/hooks/use-datasets", () => ({ useDatasetRow: () => ({ isPending: false, isError: false, data: { name: "Sales", is_demo: state.demo, user_id: state.owner ? "owner" : "other", version: { version_no: 1 } } }) }));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ isGuest: state.guest, ready: true, userId: "owner" }) }));
vi.mock("@/hooks/use-business-profile", () => ({ businessProfileQuery: () => ({ queryKey: ["business"], queryFn: () => ({ locale: "en-CA" }) }) }));
vi.mock("@/hooks/use-prepare", () => ({ usePrepareSuggestions: () => ({ isError: false, isFetching: false, data: state.loading ? undefined : { steps: [] } }) }));
vi.mock("@/components/data/VersionsTab", () => ({ VersionsTab: () => null }));
vi.mock("@/components/data/PreviewTab", () => ({ PreviewTab: () => null }));
vi.mock("@/lib/api/client", () => ({ api: { datasetProfile: () => new Promise(() => {}) } }));

function Page() {
  const [tab, onTab] = useState<DatasetTab>("columns");
  return <DatasetDetail datasetId="d" tab={tab} onTab={onTab} />;
}
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["dataset-profile", "d"], {
    version_id: "v1", version_no: 1,
    columns: [{ column_name: "sales", position: 0, inferred_type: "string", suggested_role: "revenue", confirmed_role: null, needs_confirmation: true }],
    profile: { row_count: 2, column_count: 1, duplicate_rows: 0, duplicate_pct: 0, source: { file_type: "csv" }, columns: [], warnings: [] },
  });
  const view = render(<QueryClientProvider client={client}><Page /></QueryClientProvider>);
  return { ...view, client };
}
beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); state.guest = false; state.demo = false; state.owner = true; state.loading = false; vi.clearAllMocks(); });

describe("Columns to existing Clean data", () => {
  it("opens Overview and scrolls/focuses the existing card without starting cleaning", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /^Go to Clean data$/ }));
    expect(screen.getByRole("tab", { name: /^Overview$/ })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(document.getElementById("clean-data")).toHaveFocus());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    expect(screen.getByText("Your data looks clean: no cleaning steps are suggested.")).toBeInTheDocument();
  });
  it("waits until the existing card has loaded before moving focus", async () => {
    state.loading = true;
    const view = setup();
    fireEvent.click(screen.getByRole("button", { name: /^Go to Clean data$/ }));
    expect(document.getElementById("clean-data")).not.toHaveFocus();
    state.loading = false;
    await act(async () => { view.rerender(<QueryClientProvider client={view.client}><Page /></QueryClientProvider>); });
    await waitFor(() => expect(document.getElementById("clean-data")).toHaveFocus());
  });
  it.each(["guest", "demo", "non-owner"])("hides the action for %s while keeping counts and notes", (access) => {
    state.guest = access === "guest"; state.demo = access === "demo"; state.owner = access !== "non-owner";
    setup();
    expect(screen.queryByRole("button", { name: /^Go to Clean data$/ })).toBeNull();
    expect(screen.getByText("1 column needs cleaning first.")).toBeInTheDocument();
    expect(screen.getByText("These numbers are stored as text. Clean this column first, then confirm its role.")).toBeInTheDocument();
  });
});
