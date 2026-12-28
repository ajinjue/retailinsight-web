import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const db = vi.hoisted(() => ({ rows: [] as unknown[], count: 0, error: null as unknown, calls: [] as Array<[string, ...unknown[]]> }));
vi.mock("@/lib/supabase", () => ({ supabase: {
  auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) },
  from: (table: string) => {
    db.calls.push(["from", table]);
    const q: Record<string, unknown> = {};
    for (const method of ["select", "eq", "in", "order", "range", "not"]) q[method] = (...args: unknown[]) => { db.calls.push([method, ...args]); return q; };
    q["then"] = (resolve: (v: unknown) => unknown) => Promise.resolve({ data: db.rows, count: db.count, error: db.error }).then(resolve);
    q["maybeSingle"] = async () => ({ data: db.rows[0] ?? null, error: db.error });
    return q;
  },
} }));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ userId: "user", ready: true, isGuest: false }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => <a href={to.replace(/\$\w+/, Object.values(params ?? {})[0] ?? "")}>{children}</a>, useNavigate: () => vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/use-datasets", () => ({ useDatasetVersions: () => ({ data: [] }), useDeleteDataset: () => ({ isPending: false, reset: vi.fn(), mutate: vi.fn() }) }));
import { toast } from "sonner";
import { api, ApiError, type QuestionResponse, type InsightResponse } from "@/lib/api/client";
import { SaveInsightButton } from "@/components/insights/SaveInsightButton";
import { InsightActions } from "@/components/insights/InsightActions";
import { InsightPage } from "@/components/insights/InsightPage";
import { AnswerCard } from "@/components/analyst/AnswerCard";
import { DeleteConversationDialog } from "@/components/analyst/DeleteConversationDialog";
import { DeleteDatasetButton } from "@/components/data/DeleteDatasetButton";
import { INSIGHTS_SELECT, useInsights, useSavedInsights } from "@/hooks/use-insights";
import { insightChanges, readableInsight, type InsightItem } from "@/lib/insights";
const item: InsightItem = { id: "insight", title: "Sales", note: "note", pinned: false, created_at: "2026-12-25T00:00:00Z", dataset_id: null, analysis_run_id: "run", conversation_id: "conv", message_id: "msg", headline: "Sales", version_id: null };
const response: QuestionResponse = { kind: "answer", schema_version: 1, analysis_run_id: "run", conversation_id: "conv", message_id: "msg", user_message_id: "q", data_lists_truncated: [], table_rows_total: null, answer: { headline: "Sales", details: ["Detail"], caveats: [], explanation_source: "ai" }, result: null };
const result = { ...item } as InsightResponse;
function setup(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  render(node, { wrapper });
  return { client, wrapper };
}
beforeEach(() => { db.rows = []; db.count = 0; db.error = null; db.calls = []; vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("saving insights", () => {
  it.each([201, 200])("saves with status %s and links the saved button", async status => {
    const save = vi.spyOn(api, "createInsight").mockResolvedValue({ insight: result, status });
    setup(<SaveInsightButton runId="run" headline="Sales" />);
    fireEvent.click(screen.getByRole("button", { name: "Save as insight" }));
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("link", { name: "Saved" })).toHaveAttribute("href", "/insights/insight");
    expect(save).toHaveBeenCalledWith({ analysis_run_id: "run", title: "Sales", note: null });
    expect(toast.success).toHaveBeenCalledWith(status === 201 ? "Saved to Insights." : "Already in your Insights.");
  });
  it.each([404, 422, 500])("keeps typed fields and the dialog open after %s", async status => {
    vi.spyOn(api, "createInsight").mockRejectedValue(new ApiError("validation_error", "Try another title.", status));
    setup(<SaveInsightButton runId="run" headline="Sales" />);
    fireEvent.click(screen.getByRole("button", { name: "Save as insight" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New title" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "Keep my note" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(status === 404 ? "This answer can no longer be saved." : "Try another title.");
    expect(screen.getByLabelText("Title")).toHaveValue("New title");
    expect(screen.getByLabelText("Note")).toHaveValue("Keep my note");
    expect(toast.success).not.toHaveBeenCalled();
  });
  it("cuts the headline to 120 and validates trimmed titles", () => {
    setup(<SaveInsightButton runId="run" headline={"x".repeat(150)} />);
    fireEvent.click(screen.getByRole("button", { name: "Save as insight" }));
    expect(screen.getByLabelText("Title")).toHaveValue("x".repeat(120));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: " " } });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "x".repeat(121) } });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
  it.each(["clarification", "unsupported"] as const)("does not offer Save for %s", kind => {
    setup(<AnswerCard response={{ ...response, kind, clarification: { question: "Which?", options: [] }, unsupported: { reason: "No", missing_fields: [], suggested_alternative: "" } }} onOption={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Save as insight" })).not.toBeInTheDocument();
  });
});
describe("insight reads", () => {
  it("selects only projections in a paginated list with user scope and pin order", async () => {
    db.rows = [item];
    const { wrapper } = setup(null);
    const hook = renderHook(() => useInsights("user"), { wrapper });
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
    expect(db.calls).toContainEqual(["select", INSIGHTS_SELECT]);
    expect(INSIGHTS_SELECT.split(", ")).not.toContain("answer_json");
    expect(db.calls).toContainEqual(["eq", "user_id", "user"]);
    expect(db.calls).toContainEqual(["range", 0, 19]);
    expect(db.calls.filter(call => call[0] === "order")).toEqual([["order", "pinned", { ascending: false }], ["order", "created_at", { ascending: false }]]);
  });
  it("skips saved-answer lookup with no run IDs", () => {
    const { wrapper } = setup(null);
    renderHook(() => useSavedInsights("user", []), { wrapper });
    expect(db.calls).toEqual([]);
  });
  it("looks up every shown run in one small query", async () => {
    db.rows = [{ id: "i", analysis_run_id: "a" }];
    const { wrapper } = setup(null);
    const hook = renderHook(() => useSavedInsights("user", ["b", "a", "a"]), { wrapper });
    await waitFor(() => expect(hook.result.current.get("a")).toBe("i"));
    expect(db.calls).toContainEqual(["select", "id, analysis_run_id"]);
    expect(db.calls).toContainEqual(["in", "analysis_run_id", ["a", "b"]]);
  });
  it.each(["run", null])("opens a snapshot with surviving run %s", async run => {
    db.rows = [{ ...item, analysis_run_id: run, answer_json: response }];
    setup(<InsightPage insightId="insight" />);
    expect(await screen.findByText("Detail")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save as insight" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Helpful" })).not.toBeInTheDocument();
    if (run) expect(screen.getByRole("link", { name: "Open conversation" })).toHaveAttribute("href", "/analyst/conv");
    else { expect(screen.getByText("Conversation deleted")).toBeInTheDocument(); expect(screen.queryByRole("button", { name: "Export CSV" })).not.toBeInTheDocument(); }
  });
  it("shows an old one-bar answer as its table, with Export CSV", async () => {
    db.rows = [{ ...item, answer_json: { ...response, result: {
      status: "ok", tool_name: "top_bottom_n", chart_spec: { type: "bar", x: "key", y: "value", locale: "en-CA", currency: "CAD", unit: "currency", sorted: true },
      data: { rows: [{ key: "Tent", value: 900 }] }, metric: { agg: "sum", column: "net_sales" }, grouping: { column: "product_name" }, unit: "currency",
      dataset_id: "d", dataset_version_id: "v", duration_ms: 1, executed_at: "2026-12-25T00:00:00Z", filters: [], warnings: [], row_count_used: 4,
      display: { locale: "en-CA", currency: "CAD", derived_notes: [], values: {}, point_labels: ["CA$900.00"], table: { columns: ["key", "value"], rows: [["Tent", "CA$900.00"]] } },
    } } }];
    setup(<InsightPage insightId="insight" />);
    const toggle = await screen.findByRole("button", { name: "View data" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(document.querySelector("[data-chart]")).toBeNull();
    fireEvent.click(toggle);
    expect(await screen.findByRole("cell", { name: "CA$900.00" })).toBeInTheDocument();
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled();
  });
  it("handles an unreadable saved copy", async () => {
    db.rows = [{ ...item, answer_json: { kind: "clarification" } }];
    setup(<InsightPage insightId="insight" />);
    expect(await screen.findByText("This saved answer can't be shown.")).toBeInTheDocument();
    expect(readableInsight({ kind: "answer" })).toBeNull();
  });
  it("handles a missing insight", async () => {
    setup(<InsightPage insightId="missing" />);
    expect(await screen.findByText("This insight no longer exists.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Insights" })).toBeInTheDocument();
  });
});
describe("insight actions", () => {
  it("pins through the API", async () => {
    const patch = vi.spyOn(api, "updateInsight").mockResolvedValue(result);
    setup(<InsightActions item={item} userId="user" onGone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith("insight", { pinned: true }));
  });
  it("edits only changed fields and clears notes with null", async () => {
    const patch = vi.spyOn(api, "updateInsight").mockResolvedValue(result);
    setup(<InsightActions item={item} userId="user" onGone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith("insight", { note: null }));
    expect(insightChanges("Changed", "note", item)).toEqual({ title: "Changed" });
  });
  it("confirms before deletion and returns to the list", async () => {
    const remove = vi.spyOn(api, "deleteInsight").mockResolvedValue(undefined);
    const gone = vi.fn();
    setup(<InsightActions item={item} userId="user" onGone={gone} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText(/The answer stays in its conversation/)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(gone).toHaveBeenCalled());
    expect(remove).toHaveBeenCalledWith("insight");
  });
  it.each(["pin", "edit", "delete"])("removes stale insight after a 404 on %s", async action => {
    vi.spyOn(api, "updateInsight").mockRejectedValue(new ApiError("not_found", "Missing", 404));
    vi.spyOn(api, "deleteInsight").mockRejectedValue(new ApiError("not_found", "Missing", 404));
    const gone = vi.fn();
    const { client } = setup(<InsightActions item={item} userId="user" onGone={gone} />);
    client.setQueryData(["insights", "user", "list"], { pages: [[item]], pageParams: [0] });
    fireEvent.click(screen.getByRole("button", { name: action === "pin" ? "Pin" : action === "edit" ? "Edit" : "Delete" }));
    if (action === "edit") { fireEvent.change(screen.getByLabelText("Note"), { target: { value: "changed" } }); fireEvent.click(screen.getByRole("button", { name: "Save" })); }
    if (action === "delete") fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(gone).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith("This insight no longer exists.");
    expect(client.getQueryData(["insights", "user", "list"])).toEqual({ pages: [[]], pageParams: [0] });
  });
});
describe("delete notices", () => {
  it.each([0, 1, 4, null])("conversation count %s never blocks Delete", async count => {
    db.count = count ?? 0; db.error = count === null ? { message: "Failed" } : null;
    setup(<DeleteConversationDialog open conversationId="conv" title="Sales" deleting={false} error={null} onConfirm={vi.fn()} onOpenChange={vi.fn()} />);
    const text = count === null ? "Saved insights will stay on your Insights page." : count > 0 ? `Its ${count} saved insight${count === 1 ? "" : "s"} will stay on your Insights page.` : null;
    if (text) await waitFor(() => expect(screen.getByRole("alertdialog")).toHaveTextContent(text));
    else await waitFor(() => expect(db.calls).toContainEqual(["not", "analysis_run_id", "is", null]));
    expect(screen.getByRole("alertdialog")).toHaveTextContent('This permanently deletes "Sales" with its questions, answers and ratings. This can\'t be undone.');
    expect(screen.getByRole("button", { name: "Delete" })).not.toBeDisabled();
    expect(db.calls).toContainEqual(["select", "id", { count: "exact", head: true }]);
    expect(db.calls).toContainEqual(["eq", "answer_json->>conversation_id", "conv"]);
  });
  it.each([0, 1, 4, null])("dataset count %s never blocks Delete", async count => {
    db.count = count ?? 0; db.error = count === null ? { message: "Failed" } : null;
    setup(<DeleteDatasetButton id="data" name="Sales" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete Sales" }));
    if (count) await waitFor(() => expect(screen.getByRole("alertdialog")).toHaveTextContent(`This includes ${count} saved insight${count === 1 ? "" : "s"}.`));
    else await waitFor(() => expect(db.calls).toContainEqual(["eq", "dataset_id", "data"]));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("This permanently deletes the dataset, its files, conversations and saved insights.");
    expect(screen.getByRole("button", { name: "Delete" })).not.toBeDisabled();
  });
});
