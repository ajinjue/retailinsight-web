import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api/client";
import { AnalystControllerProvider } from "@/hooks/use-analyst-controller";
import { AnalystWorkspace } from "@/components/analyst/AnalystWorkspace";

const db = vi.hoisted(() => ({
  used: 0,
  conversations: [{ id: "c1", dataset_id: "d1", title: "Open conversation", created_at: "2026-01-01", updated_at: "2026-01-01" }],
}));
const dataset = vi.hoisted(() => ({
  id: "d1", name: "Sales", status: "ready", created_at: "2026-01-01", is_demo: false, user_id: "u",
  version: { version_no: 1, row_count: 10, column_count: 3, status: "ready" },
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      type Query = {
        select: () => Query;
        eq: () => Query;
        not: () => Query;
        order: () => Query;
        maybeSingle: () => Promise<{ data: unknown; error: null }>;
        then: (resolve: (value: unknown) => unknown) => Promise<unknown>;
      };
      const query: Query = {
        select: () => query,
        eq: () => query,
        not: () => query,
        order: () => query,
        maybeSingle: async () => ({ data: table === "conversations" ? db.conversations[0] ?? null : null, error: null }),
        then: (resolve) => Promise.resolve({ data: table === "conversations" ? db.conversations : [], error: null, count: 0 }).then(resolve),
      };
      return query;
    },
  },
}));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ userId: "u", isGuest: false, ready: true }) }));
vi.mock("@/hooks/use-active-dataset", () => ({
  useActiveDataset: () => ({
    activeDataset: dataset, datasets: [dataset], readyDatasets: [dataset], loading: false, error: null,
    retry: () => undefined, selectDataset: () => undefined,
  }),
}));
vi.mock("@/hooks/use-api-me", () => ({ useApiMe: () => ({ data: { usage: { questions_used: db.used, questions_limit: 30 } } }) }));
vi.mock("@/components/data/DatasetVersionBadge", () => ({ DatasetVersionBadge: () => null }));

beforeEach(() => {
  db.used = 0;
  db.conversations = [{ id: "c1", dataset_id: "d1", title: "Open conversation", created_at: "2026-01-01", updated_at: "2026-01-01" }];
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function renderOpenConversation() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(["business-profile", "u"], { business_name: "Shop" });
  const root = createRootRoute({
    component: () => <QueryClientProvider client={client}><AnalystControllerProvider userId="u"><Outlet /></AnalystControllerProvider></QueryClientProvider>,
  });
  const analyst = createRoute({ getParentRoute: () => root, path: "/analyst", component: () => <AnalystWorkspace conversationId={null} /> });
  const conversation = createRoute({ getParentRoute: () => root, path: "/analyst/$conversationId", component: ConversationPage });
  function ConversationPage() {
    const { conversationId } = conversation.useParams();
    return <AnalystWorkspace conversationId={conversationId} />;
  }
  const router = createRouter({
    routeTree: root.addChildren([analyst, conversation]),
    history: createMemoryHistory({ initialEntries: ["/analyst/c1"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Options for Open conversation" });
  return router;
}

describe("deleting the open conversation", () => {
  it("returns to /analyst without showing Conversation not found", async () => {
    const remove = vi.spyOn(api, "deleteConversation").mockImplementation(async () => { db.conversations = []; });
    const router = await renderOpenConversation();
    const notFoundSeen = vi.fn();
    const observer = new MutationObserver(() => {
      if (screen.queryByText("Conversation not found")) notFoundSeen();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    fireEvent.keyDown(screen.getByRole("button", { name: "Options for Open conversation" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/analyst"));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("c1"));
    expect(screen.queryByText("Conversation not found")).not.toBeInTheDocument();
    expect(notFoundSeen).not.toHaveBeenCalled();
    observer.disconnect();
  });
});

it("exhausted quota disables workspace starters and Send while leaving history available", async () => {
  db.used = 30;
  const router = await renderOpenConversation();
  expect(await screen.findByText("You've reached today's question limit (30)")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Send/ })).toBeDisabled();
  await router.navigate({ to: "/analyst" });
  expect(await screen.findByText("What would you like to know?")).toBeInTheDocument();
  const starters = screen.getAllByRole("button").filter(button => button.className.includes("rounded-full"));
  expect(starters.length).toBeGreaterThan(0);
  starters.forEach(button => expect(button).toBeDisabled());
});
