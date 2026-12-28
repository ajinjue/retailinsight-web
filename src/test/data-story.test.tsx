import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

type Row = Record<string, unknown>;
interface Read { table: string; select: string; filters: Row; orders: [string, boolean][]; limit: number | null }
const db = vi.hoisted(() => ({ insights: [] as Row[], reads: [] as Read[], failedIds: new Set<string>(), failList: false, datasets: [] as Row[] }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: (table: string) => {
  const read: Read = { table, select: "", filters: {}, orders: [], limit: null }; db.reads.push(read);
  const result = () => {
    if (table === "saved_insights" && (db.failedIds.has(String(read.filters["id"])) || (db.failList && !read.filters["id"]))) return { data: null, error: {} };
    let rows = table === "saved_insights" ? db.insights : table === "datasets" ? db.datasets : [{ id: "old", dataset_id: "d1", version_no: 1 }, { id: "current", dataset_id: "d1", version_no: 2 }];
    rows = rows.filter(row => Object.entries(read.filters).every(([key, value]) => row[key] === value));
    for (const [key, ascending] of [...read.orders].reverse()) rows = [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1));
    return { data: read.limit === null ? rows : rows.slice(0, read.limit), error: null };
  };
  const q = { select: (s: string) => { read.select = s; return q; }, eq: (k: string, v: unknown) => { read.filters[k] = v; return q; },
    order: (k: string, o: { ascending: boolean }) => { read.orders.push([k, o.ascending]); return q; },
    limit: (n: number) => { read.limit = n; return q; }, maybeSingle: async () => { const r = result(); return { ...r, data: r.data?.[0] ?? null }; },
    then: (resolve: (r: unknown) => unknown) => Promise.resolve(result()).then(resolve) };
  return q;
} } }));
// Chart rendering itself is covered by the Analyst chart suite. Keep this suite focused on story reads and cards.
vi.mock("@/components/analyst/ResultChart", () => ({ ResultChart: ({ response }: { response: { answer: { headline: string } } }) => <div role="img" aria-label={response.answer.headline}>Saved chart</div> }));
import { ActiveDatasetProvider, useActiveDataset } from "@/hooks/use-active-dataset";
import { DataStory } from "@/components/dashboard/DataStory";
import { chooseStoryInsights, sortStoryInsights, storyPart, type StoryInsight } from "@/hooks/use-data-story";
import { TopBar } from "@/components/layout/TopBar";
import { KpiResult } from "@/components/analyst/KpiResult";
vi.mock("@/hooks/use-session-user", () => ({ useSessionUser: () => ({ email: "", is_anonymous: false }) }));
vi.mock("@/hooks/use-sign-out", () => ({ useSignOut: () => vi.fn() }));
vi.mock("@/hooks/use-analyst-controller", () => ({ useAnalystController: () => ({ sending: false, newConversation: vi.fn() }) }));

function insight(id: string, type: string | null = "kpi", extra: Row = {}): Row {
  const headline = `Takeaway ${id}`;
  return { id, user_id: "u", dataset_id: "d1", title: `Title ${id}`, headline, note: "My saved note", pinned: false,
    created_at: "2026-12-26T00:00:00Z", version_id: "old", chart_type: type, result_status: "ok", tool_name: "aggregate_metric", result_unit: "currency", chart_unit: "currency",
    answer_json: { schema_version: 1, kind: "answer", answer: { headline, details: [], caveats: [] },
      result: { status: "ok", dataset_version_id: "old", tool_name: "aggregate_metric", chart_spec: { type, x: "date", y: "value", unit: "currency" }, unit: "currency",
        data: { rows: [{ date: "2026-12-01", value: 12 }, { date: "2026-12-02", value: 14 }] }, display: { currency: "CAD", point_labels: ["$12.00", "$14.00"], values: {},
          kpi: type === "kpi" ? { value: `$${id} saved`, change: "+$2 saved", period: "December saved" } : null, date_range: "Saved date range" } } }, ...extra };
}
function SelectDataset() { const active = useActiveDataset(); return <button onClick={() => active.selectDataset("d2")}>Choose second dataset</button>; }
async function show(children: ReactNode = <><SelectDataset /><DataStory userId="u" locale="en-CA" /></>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}><ActiveDatasetProvider userId="u">{children}</ActiveDatasetProvider></QueryClientProvider> });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load(); render(<RouterProvider router={router} />);
  await waitFor(() => expect(screen.queryAllByRole("status")).toHaveLength(0));
  return client;
}
const fullReads = () => db.reads.filter(r => r.table === "saved_insights" && r.select.split(",").some(s => s.trim() === "answer_json"));
beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear(); db.reads = []; db.insights = []; db.failedIds.clear(); db.failList = false;
  db.datasets = [1, 2].map(n => ({ id: `d${n}`, name: `Dataset ${n}`, user_id: "u", status: "ready", created_at: n === 1 ? "2026-12-26" : "2026-12-25", current_version_id: "current" })); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("shows only the selected dataset and changes the story with the top-bar selection", async () => {
  db.insights = [insight("one"), insight("two", "kpi", { dataset_id: "d2" }), insight("other-user", "kpi", { user_id: "someone" })];
  await show(); expect(screen.getByText("$one saved")).toBeInTheDocument(); expect(screen.queryByText("$two saved")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Choose second dataset" }));
  expect(await screen.findByText("$two saved")).toBeInTheDocument(); expect(screen.queryByText("$one saved")).not.toBeInTheDocument();
  expect(screen.queryByText("Title other-user")).not.toBeInTheDocument();
});
it("keeps pinned first, selects four numbers and six charts, and loads only their full answers", async () => {
  db.insights = [insight("pinned", "kpi", { pinned: true, created_at: "2026-01-01" }),
    ...[1, 2, 3, 4, 5].map(n => insight(`number${n}`, "kpi", { created_at: `2026-12-2${n}` })),
    ...[1, 2, 3, 4, 5, 6, 7].map(n => insight(`chart${n}`, "line", { created_at: `2026-12-2${n}` })),
    insight("failed-status", "kpi", { result_status: "error", pinned: true })];
  await show();
  expect(screen.getAllByRole("article")).toHaveLength(10);
  expect(screen.getAllByRole("article").slice(0, 4).map(a => a.querySelector("h4")?.textContent)).toEqual(["Title pinned", "Title number3", "Title number4", "Title number5"]);
  expect(fullReads().map(r => r.filters["id"]).sort()).toEqual(["pinned", "number5", "number4", "number3", "chart7", "chart6", "chart5", "chart4", "chart3", "chart2"].sort());
  const light = db.reads.find(r => r.table === "saved_insights" && r.limit === 20)!;
  expect(light.select.split(",").map(s => s.trim())).not.toContain("answer_json");
  expect(light.select).toContain("result_status:answer_json->result->>status");
  expect(light.select).toContain("tool_name:answer_json->result->>tool_name");
  expect(light.select).toContain("chart_type:answer_json->result->chart_spec->>type");
  expect(light.select).toContain("result_unit:answer_json->result->>unit");
  expect(light.select).toContain("chart_unit:answer_json->result->chart_spec->>unit");
  expect(light.filters).toEqual({ user_id: "u", dataset_id: "d1" });
});
it("reads versions once for all cards and labels old and unavailable versions honestly", async () => {
  db.insights = [insight("old"), insight("gone", "kpi", { version_id: "gone", answer_json: null })];
  await show(); expect(screen.getByText("From an older version")).toBeInTheDocument();
  expect(screen.getByText("Version no longer available", { exact: false })).toBeInTheDocument();
  expect(db.reads.filter(r => r.table === "dataset_versions")).toHaveLength(1);
  expect(screen.getByText("Change: +$2 saved")).toBeInTheDocument(); expect(screen.getByText("December saved")).toBeInTheDocument();
});
it("shows title and stored headline for unreadable and undrawable answers without an empty chart", async () => {
  const bad = insight("undrawable", "line");
  (bad["answer_json"] as { result: { data: unknown } }).result.data = {};
  const malformed = insight("malformed", "kpi");
  delete (malformed["answer_json"] as { result: Row }).result["display"];
  db.insights = [insight("unreadable", "line", { answer_json: {} }), bad, malformed];
  await show(); expect(screen.getByRole("link", { name: "Title unreadable" })).toBeInTheDocument();
  expect(screen.getByText("Takeaway unreadable")).toBeInTheDocument(); expect(screen.getByText("Takeaway undrawable")).toBeInTheDocument();
  expect(screen.getByText("Takeaway malformed")).toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});
it("shows an old one-bar answer as text, without a chart, an error or a retry", async () => {
  const row = insight("one-bar", "bar", { tool_name: "top_bottom_n" });
  const result = (row["answer_json"] as { result: { tool_name: string; chart_spec: Row; data: unknown; display: Row } }).result;
  result.tool_name = "top_bottom_n";
  result.chart_spec = { type: "bar", x: "key", y: "value", unit: "currency" };
  result.data = { rows: [{ key: "Tent", value: 12 }] };
  result.display = { ...result.display, point_labels: ["$12.00"], table: { columns: ["key", "value"], rows: [["Tent", "$12.00"]] } };
  db.insights = [row]; await show();
  const card = screen.getByRole("article");
  expect(card.textContent).toMatch(/Title one-bar.*Takeaway one-bar.*Saved date range.*Currency: CAD.*Version 1 · Saved on.*From an older version.*My saved note/);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.queryByText(/can't be drawn/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Retry saved answer" })).not.toBeInTheDocument();
});
it("still draws a two-bar saved answer", async () => {
  const row = insight("two-bars", "bar", { tool_name: "top_bottom_n" });
  const result = (row["answer_json"] as { result: { chart_spec: Row; data: unknown; display: Row } }).result;
  result.chart_spec = { type: "bar", x: "key", y: "value", unit: "currency" };
  result.data = { rows: [{ key: "Tent", value: 12 }, { key: "Mug", value: 8 }] };
  result.display = { ...result.display, table: { columns: ["key", "value"], rows: [["Tent", "$12.00"], ["Mug", "$8.00"]] } };
  db.insights = [row]; await show();
  expect(screen.getByRole("img", { name: "Takeaway two-bars" })).toBeInTheDocument();
});
it("shows a table-only saved insight as a text card without loading its full answer", async () => {
  db.insights = [insight("table", "table")];
  await show();
  expect(screen.getByRole("heading", { name: "Other saved answers" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Title table" })).toHaveAttribute("href", "/insights/table");
  expect(screen.getByText("Takeaway table")).toBeInTheDocument();
  expect(screen.getByText("My saved note")).toBeInTheDocument();
  expect(screen.getByText(/Version 1 · Saved on/)).toBeInTheDocument();
  expect(screen.getByText("From an older version")).toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(fullReads()).toHaveLength(0);
});
it("chooses four other saved answers by pinned then newest, but displays ties oldest first", async () => {
  db.insights = [insight("pinned", "table", { pinned: true, created_at: "2026-01-01" }),
    ...[1, 2, 3, 4, 5].map(n => insight(`other${n}`, "table", { created_at: `2026-12-2${n}` }))];
  await show();
  const cards = screen.getAllByRole("article");
  expect(cards).toHaveLength(4);
  expect(cards.map(card => card.querySelector("h4")?.textContent)).toEqual(["Title pinned", "Title other3", "Title other4", "Title other5"]);
  expect(fullReads()).toHaveLength(0);
});
it("keeps other cards visible if one full read fails and retries that card", async () => {
  db.insights = [insight("failed"), insight("good")]; db.failedIds.add("failed"); await show();
  expect(screen.getByText("$good saved")).toBeInTheDocument(); expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load this insight.");
  db.failedIds.clear(); fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("$failed saved")).toBeInTheDocument();
});
it("handles empty and failed lists inside the section, with an Analyst link or Retry", async () => {
  await show(); expect(screen.getByText("Save answers from AI Analyst to build your data story.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to AI Analyst" })).toHaveAttribute("href", "/analyst");
  expect(screen.queryByRole("heading", { name: "Key numbers" })).not.toBeInTheDocument(); expect(fullReads()).toHaveLength(0);
  cleanup(); db.failList = true; await show(); expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load your data story.");
  db.failList = false; fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Save answers from AI Analyst to build your data story.")).toBeInTheDocument();
});
it("explains when saved insights exist but none can be shown", async () => {
  db.insights = [insight("failed", "kpi", { result_status: "error" })];
  await show();
  expect(screen.getByText("Your saved insights for this dataset can't be shown here.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to Insights" })).toHaveAttribute("href", "/insights");
  expect(screen.queryByText("Save answers from AI Analyst to build your data story.")).not.toBeInTheDocument();
});
it("refreshes the list and chosen snapshots on insight invalidation", async () => {
  db.insights = [insight("one")]; const client = await show();
  db.insights = [insight("one", "kpi", { title: "Edited title" })];
  await client.invalidateQueries({ queryKey: ["insights"] });
  expect(await screen.findByRole("link", { name: "Edited title" })).toBeInTheDocument();
});
it("puts unusual values and correlations in closer look regardless of chart type", () => {
  expect(storyPart(insight("outlier", "kpi", { tool_name: "outlier_check" }) as unknown as StoryInsight)).toBe("Worth a closer look");
  expect(storyPart(insight("correlation", "scatter", { tool_name: "correlation_check" }) as unknown as StoryInsight)).toBe("Worth a closer look");
  expect(storyPart(insight("compare", "bar", { tool_name: "compare_periods" }) as unknown as StoryInsight)).toBe("What changed over time");
  expect(storyPart(insight("table", "table") as unknown as StoryInsight)).toBe("Other saved answers");
  expect(storyPart(insight("missing", null) as unknown as StoryInsight)).toBe("Other saved answers");
  expect(chooseStoryInsights([insight("bad", "kpi", { result_status: "error" })] as unknown as StoryInsight[])).toEqual([]);
});
it("uses exactly one top-bar selector to change the story, without a hidden phone wrapper", async () => {
  db.insights = [insight("one"), insight("two", "kpi", { dataset_id: "d2" })];
  await show(<><TopBar businessName="My store" onOpenMenu={() => {}} /><DataStory userId="u" locale="en-CA" /></>);
  const selector = screen.getByRole("combobox", { name: "Active dataset" });
  expect(screen.getAllByRole("combobox", { name: "Active dataset" })).toHaveLength(1);
  expect(selector).toHaveClass("h-11");
  for (let node: HTMLElement | null = selector; node; node = node.parentElement) expect(node).not.toHaveClass("hidden");
  fireEvent.keyDown(selector, { key: "ArrowDown" });
  fireEvent.click(await screen.findByRole("option", { name: "Dataset 2" }));
  expect(await screen.findByText("$two saved")).toBeInTheDocument();
  expect(screen.queryByText("$one saved")).not.toBeInTheDocument();
});
it.each([2, 3, 4])("fills the wide number grid with %s columns", async count => {
  db.insights = Array.from({ length: count }, (_, n) => insight(`number${n}`));
  await show();
  const cards = screen.getAllByRole("article");
  expect(cards).toHaveLength(count);
  expect(cards[0]?.parentElement).toHaveClass(count === 2 ? "sm:grid-cols-2" : `xl:grid-cols-${count}`);
});
it("orders compact values before headlines, shows the period once, and omits redundant percent units", async () => {
  const row = insight("percent");
  const result = (row["answer_json"] as { result: { unit: string; display: { kpi: Row } } }).result;
  result.unit = "percent";
  result.display.kpi = { value: "12.34%", change: "+2.00%", pct_change: "+3.00%", period: "December saved", base_period: "November saved" };
  db.insights = [row]; await show();
  const card = screen.getByRole("article");
  expect(card.textContent).toMatch(/Title percent.*12.34%.*Change: \+2.00%.*Percentage change: \+3.00%.*Compared with November saved.*Takeaway percent.*December saved.*Version 1.*Saved on/);
  expect(screen.getAllByText("December saved")).toHaveLength(1);
  expect(screen.queryByText("Saved date range")).not.toBeInTheDocument();
  expect(screen.queryByText("Unit: %")).not.toBeInTheDocument();
  expect(card.querySelector(".bg-muted\\/30")).toBeNull();
});
it("suggests another dataset only when another ready dataset exists", async () => {
  await show(); expect(screen.getByText("Or choose another dataset at the top of the page.")).toBeInTheDocument();
  cleanup(); db.datasets = db.datasets.slice(0, 1); await show();
  expect(screen.queryByText("Or choose another dataset at the top of the page.")).not.toBeInTheDocument();
});
it("leaves the Analyst and Insight KPI presentation unchanged", () => {
  const { container } = render(<KpiResult kpi={{ value: "$12,822,602.61", change: "+$2.00", pct_change: "+3%", period: "December", base_period: "November" }} />);
  expect(container.firstElementChild).toHaveClass("rounded-lg", "border", "bg-muted/30", "p-5");
  expect(screen.getByText("$12,822,602.61")).toHaveClass("text-3xl");
  expect(Array.from(container.querySelectorAll("dt")).map(node => node.textContent)).toEqual(["Change", "Percentage change", "Period", "Compared with"]);
});
it("displays breakdowns before ranked lists, and stays ordered through list refreshes and resaving", async () => {
  const rows = [
    insight("rank-margin", "bar", { title: "Top 10 products by gross margin", tool_name: "top_bottom_n", result_unit: "percent" }),
    insight("rank-sales", "bar", { title: "Top 10 products by net sales", tool_name: "top_bottom_n" }),
    insight("category-margin", "bar", { title: "Gross margin by category", tool_name: "group_by_dimension", result_unit: "percent" }),
    insight("category-sales", "bar", { title: "Net sales by category", tool_name: "group_by_dimension" }),
  ];
  db.insights = rows;
  const client = await show();
  const titles = () => screen.getAllByRole("article").map(card => card.querySelector("h4")?.textContent);
  const expected = ["Net sales by category", "Gross margin by category", "Top 10 products by net sales", "Top 10 products by gross margin"];
  expect(titles()).toEqual(expected);
  for (const pinned of [true, false]) {
    db.insights = rows.map(row => ({ ...row, pinned: row["id"] === "rank-margin" && pinned }));
    await client.invalidateQueries({ queryKey: ["insights"] });
    await waitFor(() => expect(titles()).toEqual(expected));
  }
  db.insights = rows.map(row => row["id"] === "rank-margin" ? { ...row, title: "Edited ranked margin", note: "Changed note" } : row);
  await client.invalidateQueries({ queryKey: ["insights"] });
  await waitFor(() => expect(titles()).toEqual([...expected.slice(0, 3), "Edited ranked margin"]));
  db.insights = [...rows.filter(row => row["id"] !== "category-sales"),
    insight("sales-resaved", "bar", { title: "Net sales by category", tool_name: "group_by_dimension", created_at: "2026-12-27T12:00:00Z" })];
  await client.invalidateQueries({ queryKey: ["insights"] });
  await waitFor(() => expect(titles()).toEqual(expected));
  expect(fullReads().some(read => read.filters["id"] === "sales-resaved")).toBe(true);
});