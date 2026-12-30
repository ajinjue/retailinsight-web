import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreviewTab } from "@/components/data/PreviewTab";
import { CleanExampleTable } from "@/components/data/CleanExampleTable";
import { CleanDateReadings } from "@/components/data/CleanDateReadings";
import { EnrichCalendar } from "@/components/data/EnrichCalendar";
import { ResultTable } from "@/components/analyst/ResultTable";
import { routeTree } from "@/routeTree.gen";

vi.mock("@/lib/supabase", () => ({ supabase: { auth: {
  getUser: vi.fn(async () => ({ data: { user: null } })),
  getSession: vi.fn(async () => ({ data: { session: null } })),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
} } }));
afterEach(cleanup);
function oneScrollRegion(label: string) {
  const region = screen.getByRole("region", { name: label });
  expect(region).toHaveAttribute("tabindex", "0");
  expect(region).toHaveClass("overflow-auto", "focus-visible:ring-2");
  expect(screen.getAllByRole("region")).toHaveLength(1);
  expect(region.querySelectorAll('[tabindex="0"]')).toHaveLength(0);
  for (let parent = region.parentElement; parent; parent = parent.parentElement) {
    expect(parent.className).not.toMatch(/overflow-(auto|x-auto|y-auto)/);
    expect(parent).not.toHaveAttribute("tabindex", "0");
  }
}
describe("one labelled keyboard scroll region per table", () => {
  it("dataset Preview", () => {
    const client = new QueryClient();
    client.setQueryData(["dataset-preview", "d"], { columns: [{ name: "Sales", inferred_type: "decimal" }], rows: [["12.50"]], row_count: 1 });
    render(<QueryClientProvider client={client}><PreviewTab datasetId="d" /></QueryClientProvider>);
    oneScrollRegion("Dataset preview table");
  });
  it("cleaning examples use their specific caption", () => {
    render(<CleanExampleTable caption="Numeric conversion examples" columns={["Sales"]} examples={[{ row_number: 1, before: ["$12.50"], after: [12.5] }]} />);
    oneScrollRegion("Numeric conversion examples");
  });
  it("cleaning date examples", () => {
    render(<CleanDateReadings readings={[{ value: "01/02/2026", day_first: "2026-02-01", month_first: "2026-01-02" }]} />);
    oneScrollRegion("Example dates read day first and month first");
  });
  it("existing holiday table does not acquire a second stop", () => {
    render(<EnrichCalendar calendar={{ country: "CA", country_name: "Canada", holidays_version: "2026", national_only: true, season_added: false, holiday_count: 1, holidays: [{ date: "2026-01-01", name: "New Year" }] }} />);
    oneScrollRegion("Scrollable holiday list");
  });
  it("existing answer table does not acquire a second stop", () => {
    render(<ResultTable table={{ columns: ["Sales"], rows: [["$12.50"]] }} />);
    oneScrollRegion("Scrollable result data");
  });
});
it.each([
  ["/sign-in", "Create one"], ["/sign-up", "Sign in"], ["/forgot-password", "Back to sign in"],
])("%s sentence link is underlined without hover", async (path, name) => {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }), context: { queryClient: new QueryClient() } });
  await router.load();
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole("link", { name })).toHaveClass("underline");
});
