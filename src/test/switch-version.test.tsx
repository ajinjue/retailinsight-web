import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const db = vi.hoisted(() => ({ current: 2, hold: false, releases: [] as (() => void)[], reads: [] as string[], guest: false, ready: true, demo: false }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: (table: string) => {
  db.reads.push(table);
  const row = () => ({ id: "d", name: "Sales", user_id: "u", is_demo: db.demo, status: "ready", created_at: "2026-12-21", current_version_id: `v${db.current}`,
    current_version: { version_no: db.current, row_count: 19883, column_count: 18, status: "ready" } });
  const versions = [3, 2, 1].map(n => ({ id: `v${n}`, version_no: n, kind: "uploaded", status: n === 3 ? "processing" : "ready", row_count: 19883, column_count: 18, created_at: "2026-12-21" }));
  const result = (single: boolean) => ({ data: table === "datasets" ? single ? row() : [row()] : versions, error: null });
  const read = (single: boolean) => db.hold ? new Promise(resolve => db.releases.push(() => resolve(result(single)))) : Promise.resolve(result(single));
  const q = { select: () => q, eq: () => q, order: () => q, maybeSingle: () => read(true), then: (resolve: (r: unknown) => unknown) => read(false).then(resolve) };
  return q;
} } }));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ isGuest: db.guest, ready: db.ready, userId: "u" }) }));
vi.mock("@/hooks/use-business-profile", () => ({ businessProfileQuery: () => ({ queryKey: ["business"], queryFn: async () => ({ locale: "en-CA" }) }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { api, ApiError, type ProfileResponse } from "@/lib/api/client";
import { DatasetDetail } from "@/components/data/DatasetDetail";
import { OverviewTab } from "@/components/data/OverviewTab";
import { usePrepareApply, usePreparePreview } from "@/hooks/use-prepare";

const profile = (n: number) => ({ dataset_id: "d", version_id: `v${n}`, version_no: n, columns: [], profile: { row_count: n * 100, column_count: 18, columns: [], warnings: [], source: { file_type: "csv" }, duplicate_rows: 0, duplicate_pct: 0 } }) as unknown as ProfileResponse;
let qc: QueryClient;
function PreparationControls() {
  const preview = usePreparePreview("d"); const apply = usePrepareApply("d");
  return <><button onClick={() => preview.mutate({ base_version_id: "v2", steps: [] })}>Start preview</button>
    <button onClick={() => apply.mutate({ base_version_id: "v2", steps: [] })}>Start apply</button></>;
}
async function setup(extra: ReactNode = null) {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  qc.setQueryData(["dataset-profile", "d"], profile(2));
  qc.setQueryData(["prepare-suggestions", "d", "v2"], { dataset_id: "d", version_id: "v2", version_no: 2, steps: [] });
  render(<QueryClientProvider client={qc}><DatasetDetail datasetId="d" tab="versions" onTab={() => {}} />{extra}</QueryClientProvider>);
  await screen.findByText("Current", { exact: true });
}
const make = () => screen.getByRole("button", { name: "Make version 1 current" });
async function confirm() {
  fireEvent.click(make());
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Make current" }));
}
beforeEach(() => {
  db.current = 2; db.hold = false; db.releases = []; db.reads = []; db.guest = false; db.ready = true; db.demo = false;
  vi.restoreAllMocks(); vi.mocked(toast.success).mockClear();
  vi.spyOn(api, "datasetProfile").mockImplementation(async () => profile(db.current));
  vi.spyOn(api, "datasetPreview").mockResolvedValue({} as never);
  vi.spyOn(api, "prepareSuggestions").mockImplementation(() => new Promise(() => {}));
});
afterEach(() => { cleanup(); qc?.clear(); });

it("offers switching only for an owner's ready non-current version", async () => {
  await setup(); expect(make()).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Make version 2 current" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Make version 3 current" })).toBeNull();
  expect(screen.getByText("Cleaning and enriching create a new version. Earlier versions are kept, and you can make one current again.")).toBeInTheDocument();
});
it.each(["guest", "demo", "pending"])("hides switching for %s access", async (access) => {
  db.guest = access === "guest"; db.demo = access === "demo"; db.ready = access !== "pending";
  await setup(); expect(screen.queryByRole("button", { name: /Make version/ })).toBeNull();
  expect(screen.getByText("Cleaning creates a new version. Earlier versions are kept.")).toBeInTheDocument();
});
it("names both versions and Cancel sends nothing", async () => {
  const call = vi.spyOn(api, "switchVersion"); await setup(); fireEvent.click(make());
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByRole("heading", { name: "Make version 1 current?" })).toBeInTheDocument();
  expect(dialog).toHaveTextContent("New questions, cleaning and enriching will use version 1. Version 2 is kept");
  expect(dialog).toHaveTextContent("Column roles you confirmed on version 2 stay with version 2. This does not count as an upload.");
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" })); expect(call).not.toHaveBeenCalled();
});
it("sends once on double click, updates profile and badges, and holds the lock until both reads finish", async () => {
  vi.spyOn(api, "switchVersion").mockImplementation(async () => { db.current = 1; db.hold = true; return profile(1); });
  await setup();
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  fireEvent.click(make()); const dialog = await screen.findByRole("alertdialog");
  const button = within(dialog).getByRole("button", { name: "Make current" }); fireEvent.click(button); fireEvent.click(button);
  await waitFor(() => expect(api.switchVersion).toHaveBeenCalledExactlyOnceWith("d", { current_version_id: "v1", expected_version_id: "v2" }));
  await screen.findByText("Version 1", { exact: true });
  await waitFor(() => expect(db.releases).toHaveLength(2));
  expect(make()).toBeDisabled(); expect(make()).toHaveTextContent("Switching…");
  expect(qc.isMutating({ mutationKey: ["prepare-request", "d"] })).toBe(1);
  db.releases.shift()?.(); await waitFor(() => expect(qc.getQueryData<{ version: { version_no: number } }>(["datasets", "d"])?.version.version_no).toBe(1));
  expect(screen.getByRole("button", { name: "Make version 2 current" })).toBeDisabled(); expect(toast.success).not.toHaveBeenCalled();
  db.hold = false; db.releases.shift()?.();
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Version 1 is now current. Version 2 is kept."));
  expect(screen.getByText("Current").closest("li")).toHaveTextContent("v1");
  expect(screen.getByRole("button", { name: "Make version 2 current" })).toBeEnabled();
  expect(qc.getQueryData<ProfileResponse>(["dataset-profile", "d"])?.profile.row_count).toBe(100);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["prepare-suggestions", "d"], refetchType: "none" });
  for (const queryKey of [["datasets"], ["dataset-versions", "d"], ["dataset-preview", "d"], ["insights"]]) expect(invalidate).toHaveBeenCalledWith({ queryKey });
  expect(api.prepareSuggestions).not.toHaveBeenCalled();
});
it.each(["dataset_changed", "service_unavailable", "guest_not_allowed"])("handles %s without retry or false success", async code => {
  const message = "The dataset changed elsewhere. Nothing was switched.";
  vi.spyOn(api, "switchVersion").mockRejectedValue(new ApiError(code, message, 409));
  await setup(); const invalidate = vi.spyOn(qc, "invalidateQueries"); await confirm();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(code === "guest_not_allowed" ? "Not available in the guest demo" : message));
  await waitFor(() => expect(make()).toBeEnabled());
  expect(api.switchVersion).toHaveBeenCalledTimes(1); expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByText("Current").closest("li")).toHaveTextContent("v2");
  if (code === "dataset_changed") {
    expect(api.datasetProfile).toHaveBeenCalled();
    for (const key of [["datasets"], ["dataset-versions", "d"], ["dataset-preview", "d"]]) expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
  } else expect(invalidate).not.toHaveBeenCalled();
});
it.each(["preview", "apply"])("disables Make current during %s", async operation => {
  if (operation === "preview") vi.spyOn(api, "preparePreview").mockImplementation(() => new Promise(() => {}));
  else vi.spyOn(api, "prepareApply").mockImplementation(() => new Promise(() => {}));
  await setup(<PreparationControls />); fireEvent.click(screen.getByRole("button", { name: operation === "preview" ? "Start preview" : "Start apply" }));
  await waitFor(() => expect(make()).toBeDisabled());
});
it("disables real cleaning controls while switching", async () => {
  vi.spyOn(api, "switchVersion").mockImplementation(() => new Promise(() => {}));
  await setup(<OverviewTab datasetId="d" datasetName="Sales" access="owner" locale="en-CA" />);
  qc.setQueryData(["prepare-suggestions", "d", "v2"], { dataset_id: "d", version_id: "v2", version_no: 2, steps: [{ group: "clean", selected: true, rows: 1, step: { operation: "remove_exact_duplicates" } }] });
  const preview = await screen.findByRole("button", { name: "Preview changes" });
  expect(preview).toBeEnabled(); await confirm();
  await waitFor(() => expect(preview).toBeDisabled()); expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
});
