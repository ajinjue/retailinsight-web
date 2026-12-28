import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { DatasetListItem } from "@/hooks/use-datasets";

const datasets: DatasetListItem[] = [
  { id: "demo", name: "Demo", status: "ready", created_at: "2026-12-28T00:00:00Z", is_demo: true, user_id: "demo", version: null },
  { id: "newest", name: "Newest", status: "ready", created_at: "2026-12-13T00:00:00Z", is_demo: false, user_id: "user", version: null },
  { id: "older", name: "Older", status: "ready", created_at: "2026-12-01T00:00:00Z", is_demo: false, user_id: "user", version: null },
  { id: "processing", name: "Processing", status: "processing", created_at: "2026-12-15T00:00:00Z", is_demo: false, user_id: "user", version: null },
];
vi.mock("@/hooks/use-datasets", () => ({ useDatasets: () => ({ data: datasets, isPending: false, error: null, refetch: vi.fn() }) }));
import { ActiveDatasetProvider, useActiveDataset } from "@/hooks/use-active-dataset";

function setup(userId: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <ActiveDatasetProvider userId={userId}>{children}</ActiveDatasetProvider>;
  return renderHook(() => useActiveDataset(), { wrapper });
}

beforeEach(() => window.localStorage.clear());

describe("active dataset selection", () => {
  it("lists only ready datasets and defaults to the newest, not the demo-first row", () => {
    const { result } = setup("user");
    expect(result.current.readyDatasets.map((dataset) => dataset.id)).toEqual(["newest", "older", "demo"]);
    expect(result.current.activeDataset?.id).toBe("newest");
  });

  it("uses the demo when no own dataset is ready", () => {
    const own = datasets.filter((dataset) => !dataset.is_demo);
    own.forEach((dataset) => { dataset.status = "processing"; });
    try { expect(setup("user").result.current.activeDataset?.id).toBe("demo"); }
    finally { own.forEach((dataset) => { dataset.status = dataset.id === "processing" ? "processing" : "ready"; }); }
  });

  it("lists own datasets before a newer demo", () => {
    expect(setup("user").result.current.datasets.map((dataset) => dataset.id)).toEqual(["newest", "older", "processing", "demo"]);
  });

  it("remembers a choice per user and ignores another user's stored choice", async () => {
    const first = setup("user-one");
    act(() => first.result.current.selectDataset("older"));
    expect(window.localStorage.getItem("retailinsight.active-dataset.user-one")).toBe("older");
    first.unmount();
    const reopened = setup("user-one");
    await waitFor(() => expect(reopened.result.current.activeDataset?.id).toBe("older"));
    reopened.unmount();
    const other = setup("user-two");
    expect(other.result.current.activeDataset?.id).toBe("newest");
  });
});
