import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
interface Read { table: string; select: string; filters: Row; orders: [string, boolean][]; count: number | null }
const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, failing: new Set<string>(), reads: [] as Read[] }));

// Applies the filters, order and limits the app asks for, so a missing one changes what is shown.
vi.mock("@/lib/supabase", () => ({ supabase: {
  from: (table: string) => {
    const read: Read = { table, select: "", filters: {}, orders: [], count: null };
    db.reads.push(read);
    const result = () => {
      if (db.failing.has(table)) return { data: null, error: { message: "raw database error" } };
      let rows = (db.tables[table] ?? []).filter((row) => Object.entries(read.filters).every(([key, value]) => row[key] === value));
      for (const [key, ascending] of [...read.orders].reverse()) {
        rows = [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1));
      }
      return { data: read.count === null ? rows : rows.slice(0, read.count), error: null };
    };
    const query = {
      select: (value: string) => { read.select = value; return query; },
      eq: (key: string, value: unknown) => { read.filters[key] = value; return query; },
      order: (key: string, options: { ascending: boolean }) => { read.orders.push([key, options.ascending]); return query; },
      limit: (count: number) => { read.count = count; return query; },
      range: (from: number, to: number) => { read.count = to - from + 1; return query; },
      maybeSingle: async () => { const { data, error } = result(); return { data: data?.[0] ?? null, error }; },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return query;
  },
} }));

import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardPage } from "@/components/dashboard/DashboardPage";
import { ActiveDatasetProvider } from "@/hooks/use-active-dataset";

const profile = { user_id: "u", business_name: "North Shore Outfitters", business_type: "Sporting goods", country: "Canada", region: "Ontario", currency: "CAD", timezone: "America/Toronto", locale: "fr-CA" };
const dataset = (n: number, extra: Row = {}) => ({
  id: `d${n}`, name: `Sales ${n}`, status: "ready", is_demo: false, user_id: "u", created_at: `2026-12-0${n}T12:00:00Z`,
  current_version: { version_no: n, row_count: 19883, column_count: 4, status: "ready" }, ...extra,
});
const demo = dataset(9, { id: "demo", name: "Sample store", is_demo: true, user_id: "owner" });
const conversation = (n: number) => ({ id: `c${n}`, user_id: "u", title: `Question ${n}`, updated_at: `2026-12-0${n}T12:00:00Z`, dataset: { name: `Sales ${n}` } });
const insight = (n: number, pinned = false) => ({ id: `i${n}`, user_id: "u", title: `Insight ${n}`, pinned, created_at: `2026-12-0${n}T12:00:00Z` });

async function show(guest = false) {
  const client = new QueryClient();
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}><ActiveDatasetProvider userId="u"><DashboardPage userId="u" isGuest={guest} /></ActiveDatasetProvider></QueryClientProvider>, notFoundComponent: () => null });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  render(<RouterProvider router={router} />);
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
}
const section = (name: string) => within(screen.getByRole("region", { name }));
const titles = (name: string) => section(name).getAllByRole("listitem").map((item) => within(item).getByRole("link").textContent);

beforeEach(() => { db.tables = {}; db.failing.clear(); db.reads = []; localStorage.clear(); });
afterEach(cleanup);

it("guides a new user through three unfinished steps and gives each empty section one link", async () => {
  await show();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Welcome back$/);
  const steps = (await screen.findByRole("region", { name: "Getting started" }));
  expect(within(steps).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "Add your business profile (to do)", "Upload a dataset (to do)", "Ask your first question (to do)",
  ]);
  expect(screen.getByRole("button", { name: "Ask a question" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Ask a question" })).toHaveAccessibleDescription("You can ask questions once a dataset is ready.");
  expect(section("Business profile").getByRole("link", { name: "Add your business details" })).toHaveAttribute("href", "/business-profile");
  for (const name of ["Business profile", "Datasets", "Recent conversations"]) expect(section(name).getAllByRole("link")).toHaveLength(1);
  expect(section("Your data story").getByText(/Choose a dataset/)).toBeInTheDocument();
});

it("shows a user's real data, linked and formatted for their locale", async () => {
  db.tables = { business_profiles: [profile], datasets: [dataset(2)], conversations: [conversation(3)], saved_insights: [insight(4)], analysis_runs: [{ id: "r", user_id: "u" }] };
  await show();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome back, North Shore Outfitters");
  expect(screen.getByRole("link", { name: "Ask a question" })).toHaveAttribute("href", "/analyst");
  expect(screen.queryByRole("region", { name: "Getting started" })).not.toBeInTheDocument();
  expect(section("Business profile").getByText("Ontario, Canada")).toBeInTheDocument();
  expect(section("Business profile").getByRole("link", { name: "Edit business profile" })).toHaveAttribute("href", "/business-profile");
  expect(section("Datasets").getByRole("link", { name: "Sales 2" }).getAttribute("href")).toMatch(/^\/data\/d2/);
  expect(section("Datasets").getByText(/Version 2 · 19\s883 rows/)).toBeInTheDocument();
  expect(section("Recent conversations").getByRole("link", { name: "Question 3" })).toHaveAttribute("href", "/analyst/c3");
  expect(section("Recent conversations").getByText("Sales 3 · 3 déc. 2026")).toBeInTheDocument();
  expect(section("Your data story").getByRole("link", { name: "View all insights" })).toHaveAttribute("href", "/insights");
  expect(screen.queryByRole("region", { name: "Recent insights" })).not.toBeInTheDocument();
});

it("labels the demo dataset and never counts it as the user's own", async () => {
  db.tables = { business_profiles: [profile], datasets: [demo] };
  await show();
  expect(section("Datasets").getByText("Demo")).toBeInTheDocument();
  expect(section("Datasets").getByText("You have no datasets of your own yet.")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Getting started" })).toHaveTextContent("Upload a dataset (to do)");
  expect(screen.getByRole("region", { name: "Getting started" })).toHaveTextContent("Add your business profile (done)");
  cleanup();
  db.tables["datasets"] = [demo, dataset(1)];
  await show();
  expect(section("Datasets").getByText("You have 1 dataset.")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Getting started" })).toHaveTextContent("Upload a dataset (done)");
});

it("keeps Ask a question disabled while the only dataset is processing", async () => {
  db.tables = { datasets: [dataset(1, { status: "processing" })] };
  await show();
  expect(screen.getByRole("button", { name: "Ask a question" })).toBeDisabled();
});

it("limits every list to five in the right order", async () => {
  const seven = [1, 2, 3, 4, 5, 6, 7];
  db.tables = { business_profiles: [profile], datasets: seven.map((n) => dataset(n)), conversations: seven.map(conversation), saved_insights: seven.map((n) => insight(n, n === 1)) };
  await show();
  expect(section("Datasets").getByText("You have 7 datasets.")).toBeInTheDocument();
  expect(titles("Datasets")).toEqual(["Sales 7", "Sales 6", "Sales 5", "Sales 4", "Sales 3"]);
  expect(titles("Recent conversations")).toEqual(["Question 7", "Question 6", "Question 5", "Question 4", "Question 3"]);
});

it("keeps other sections when one fails, and recovers on retry", async () => {
  db.tables = { business_profiles: [profile], datasets: [dataset(1)], conversations: [conversation(1)], saved_insights: [insight(1)], analysis_runs: [{ id: "r", user_id: "u" }] };
  db.failing.add("conversations");
  await show();
  expect(section("Recent conversations").getByRole("alert")).toHaveTextContent("We couldn't load your conversations. Please try again.");
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(titles("Datasets")).toEqual(["Sales 1"]);
  expect(section("Your data story").getByText("Save answers from AI Analyst to build your data story.")).toBeInTheDocument();
  db.failing.clear();
  fireEvent.click(section("Recent conversations").getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Question 1" })).toBeInTheDocument();
});

it("reads twenty dataset-scoped light insight rows and never the whole saved answer", async () => {
  db.tables = { datasets: [dataset(1)] };
  await show();
  const reads = db.reads.filter((read) => read.table === "saved_insights");
  expect(reads).toHaveLength(1);
  expect(reads[0]?.count).toBe(20);
  expect(reads[0]?.filters).toEqual({ user_id: "u", dataset_id: "d1" });
  const columns = (reads[0]?.select ?? "").split(",").map((column) => column.trim());
  expect(columns).toContain("title");
  expect(columns.filter((column) => column.includes("answer_json") && !column.includes("->"))).toEqual([]);
});

it("guest dashboard has only sample exploration and question steps, no uploads", async () => {
  db.tables = { business_profiles: [{ ...profile, id: "demo-profile", user_id: "owner" }], datasets: [{ ...demo, business_profile_id: "demo-profile" }] };
  await show(true);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome to the demo");
  expect(screen.queryByRole("button", { name: "Upload dataset" })).not.toBeInTheDocument();
  const steps = within(screen.getByRole("region", { name: "Getting started" }));
  expect(steps.getAllByRole("listitem")).toHaveLength(2);
  expect(steps.getByRole("link", { name: /Explore the sample dataset/ })).toHaveAttribute("href", "/data/demo?tab=overview");
  expect(steps.queryByText(/Upload a dataset/)).not.toBeInTheDocument();
  expect(screen.getByText("You're exploring the sample dataset.")).toBeInTheDocument();
  expect(screen.queryByText("You have no datasets of your own yet.")).not.toBeInTheDocument();
});
it("guest empty story never asks for an upload", async () => {
  await show(true);
  expect(section("Your data story").getByText("The demo isn't available right now. Please try again later.")).toBeInTheDocument();
  expect(section("Your data story").queryByText(/upload one/)).not.toBeInTheDocument();
});

it("dashboard header never flashes an upload control before guest status is known", async () => {
  const client = new QueryClient();
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}><DashboardHeader userId="u" /></QueryClientProvider> });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load(); render(<RouterProvider router={router} />);
  expect(screen.queryByRole("button", { name: "Upload dataset" })).not.toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText("Checking your datasets…")).not.toBeInTheDocument());
  expect(screen.queryByRole("button", { name: "Upload dataset" })).not.toBeInTheDocument();
});

it("guest exploration step is done only after opening a dataset page", async () => {
  localStorage.setItem("retailinsight:guest-session", "session-token");
  localStorage.setItem("retailinsight:guest-dataset-opened", "session-token");
  db.tables = { business_profiles: [{ ...profile, id: "demo-profile" }], datasets: [{ ...demo, business_profile_id: "demo-profile" }] };
  await show(true);
  expect(screen.getByRole("region", { name: "Getting started" })).toHaveTextContent("Explore the sample dataset (done)");
});
