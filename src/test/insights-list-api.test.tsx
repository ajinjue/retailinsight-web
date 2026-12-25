import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const db = vi.hoisted(() => ({ rows: [] as unknown[], error: null as unknown, ranges: [] as number[][], selects: [] as string[] }));
vi.mock("@/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { access_token: "token" } } }) },
  from: () => {
    const q = { select: (value: string) => { db.selects.push(value); return q; }, eq: () => q, order: () => q,
      range: (start: number, end: number) => { db.ranges.push([start, end]); return q; }, in: () => q,
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: db.rows, error: db.error }).then(resolve) };
    return q;
  },
} }));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ userId: "user", ready: true, isGuest: false }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a href="#analyst">{children}</a> }));
vi.mock("@/components/insights/InsightActions", () => ({ InsightActions: () => null }));
import { InsightsList } from "@/components/insights/InsightsList";
import { api } from "@/lib/api/client";
function setup() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InsightsList /></QueryClientProvider>); }
beforeEach(() => { db.rows = []; db.error = null; db.ranges = []; db.selects = []; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("shows empty state and an Analyst link", async () => {
  setup();
  expect(await screen.findByText("No saved insights yet. Save an answer from a conversation to keep it here.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to AI Analyst" })).toBeInTheDocument();
});
it("shows a retryable read error", async () => {
  db.error = { message: "Failed" }; setup();
  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your insights. Please try again.");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});
it("shows 20 rows, omits duplicate headlines and loads the next page", async () => {
  db.rows = Array.from({ length: 20 }, (_, i) => ({ id: `i${i}`, title: `Title ${i}`, headline: `Title ${i}`, note: null, pinned: false, created_at: "2026-12-25", dataset_id: null, analysis_run_id: null }));
  setup();
  expect(await screen.findByRole("button", { name: "Show more" })).toBeInTheDocument();
  expect(screen.getAllByText("Title 0")).toHaveLength(1);
  expect(screen.getAllByRole("article")).toHaveLength(20);
  db.rows = [{ id: "last", title: "Last", headline: "Different", note: "My note", pinned: true, created_at: "2026-12-25", dataset_id: null, analysis_run_id: null }];
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findByRole("link", { name: "Last" })).toBeInTheDocument();
  expect(screen.getByText("Different")).toBeInTheDocument();
  expect(screen.getByText("My note")).toBeInTheDocument();
  expect(screen.getByLabelText("Pinned")).toBeInTheDocument();
  expect(db.ranges).toEqual([[0, 19], [20, 39]]);
  expect(db.selects.every(select => !select.split(", ").includes("answer_json"))).toBe(true);
  await waitFor(() => expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument());
});
it.each([201, 200])("preserves create status %s, endpoint and bearer authentication", async status => {
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ id: "saved" }), { status }));
  expect(await api.createInsight({ analysis_run_id: "run", title: "Sales", note: null })).toEqual({ insight: { id: "saved" }, status });
  const [url, options] = fetch.mock.calls[0]!;
  expect(String(url)).toMatch(/\/api\/insights$/);
  expect(options?.method).toBe("POST");
  expect((options?.headers as Headers).get("Authorization")).toBe("Bearer token");
  expect(JSON.parse(String(options?.body))).toEqual({ analysis_run_id: "run", title: "Sales", note: null });
});
