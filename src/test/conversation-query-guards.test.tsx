import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AnalystControllerProvider, useAnalystController } from "@/hooks/use-analyst-controller";
import { AnalystWorkspace } from "@/components/analyst/AnalystWorkspace";
import { useConversations, useConversation, useMessages, recentConversationsQuery } from "@/hooks/use-conversations";
import { questionAskedQuery } from "@/hooks/use-question-asked";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { insightQuery } from "@/hooks/use-insights";
import type { ConversationMessage } from "@/lib/analyst";

const db = vi.hoisted(() => ({
  userId: null as string | null,
  ready: false,
  reads: [] as Array<{ table: string; filters: Record<string, unknown>; single: boolean }>,
  conversation: { id: "c1", dataset_id: "d1", title: "Saved question", created_at: "2026-01-01", updated_at: "2026-01-01" },
  messages: [{ id: "m1", role: "user", content: "How are sales?", status: "done", created_at: "2026-01-01", client_message_id: "client-1", analysis_run_id: null, answer_json: null }],
}));
const dataset = vi.hoisted(() => ({
  id: "d1", name: "Sales", status: "ready", created_at: "2026-01-01", is_demo: false, user_id: "u",
  version: { version_no: 1, row_count: 10, column_count: 3, status: "ready" },
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const read: { table: string; filters: Record<string, unknown>; single: boolean } = { table, filters: {}, single: false };
      db.reads.push(read);
      const query = {
        select: (..._args: unknown[]) => query,
        eq: (key: string, value: unknown) => { read.filters[key] = value; return query; },
        order: (..._args: unknown[]) => query,
        limit: (..._args: unknown[]) => query,
        maybeSingle: async () => {
          read.single = true;
          return { data: table === "conversations" ? db.conversation : null, error: null };
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({
          data: table === "messages" ? db.messages : table === "conversations" ? [db.conversation] : [],
          error: null,
        }).then(resolve),
      };
      return query;
    },
  },
}));
vi.mock("@/hooks/use-is-guest", () => ({
  useViewer: () => ({ userId: db.userId, isGuest: false, ready: db.ready }),
}));
vi.mock("@/hooks/use-active-dataset", () => ({
  useActiveDataset: () => ({
    activeDataset: dataset, datasets: [dataset], readyDatasets: [dataset], loading: false, error: null,
    retry: () => undefined, selectDataset: () => undefined,
  }),
}));
vi.mock("@/hooks/use-api-me", () => ({
  useApiMe: () => ({ data: { usage: { questions_used: 0, questions_limit: 30 } } }),
}));
vi.mock("@/components/data/DatasetVersionBadge", () => ({ DatasetVersionBadge: () => null }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useNavigate: () => vi.fn(),
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: Record<string, string> }) => (
    <a href={to.replace(/\$\w+/, Object.values(params ?? {})[0] ?? "")}>{children}</a>
  ),
}));

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

type QueryState = { isSuccess: boolean };
type GuardedQuery = (userId: string) => QueryState;

async function expectQueryToWaitForUser(query: GuardedQuery, table: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = renderHook(({ userId }: { userId: string }) => query(userId), {
    initialProps: { userId: "" }, wrapper: wrapper(client),
  });
  expect(db.reads).toHaveLength(0);
  view.rerender({ userId: "u" });
  await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
  const reads = db.reads.filter((read) => read.table === table);
  expect(reads).toHaveLength(1);
  expect(reads[0]?.filters["user_id"]).toBe("u");
}

function Workspace({ conversationId, client }: { conversationId: string | null; client: QueryClient }) {
  return <QueryClientProvider client={client}>
    <AnalystControllerProvider userId={db.userId ?? ""}>
      <AnalystWorkspace conversationId={conversationId} />
    </AnalystControllerProvider>
  </QueryClientProvider>;
}

beforeEach(() => {
  db.userId = null;
  db.ready = false;
  db.reads = [];
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("user-scoped query guards", () => {
  it("does not read conversations until both user and dataset are known", async () => {
    await expectQueryToWaitForUser((userId) => useConversations(userId, "d1"), "conversations");
  });
  it("does not read a conversation until both user and conversation are known", async () => {
    await expectQueryToWaitForUser((userId) => useConversation(userId, "c1"), "conversations");
  });
  it("does not read messages until both user and conversation are known", async () => {
    await expectQueryToWaitForUser((userId) => useMessages(userId, "c1"), "messages");
  });
  it("does not read recent conversations with an empty user ID", async () => {
    await expectQueryToWaitForUser((userId) => useQuery(recentConversationsQuery(userId)), "conversations");
  });
  it("does not read question progress with an empty user ID", async () => {
    await expectQueryToWaitForUser((userId) => useQuery(questionAskedQuery(userId)), "analysis_runs");
  });
  it("does not read a saved insight with an empty user ID", async () => {
    await expectQueryToWaitForUser((userId) => useQuery(insightQuery(userId, "i1")), "saved_insights");
  });
  it("does not read a business profile with an empty user ID", async () => {
    await expectQueryToWaitForUser((userId) => useQuery(businessProfileQuery(userId)), "business_profiles");
  });

  it("does not poll for an answer before the controller has a user ID", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = renderHook(() => useAnalystController(), {
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>
        <AnalystControllerProvider userId="">{children}</AnalystControllerProvider>
      </QueryClientProvider>,
    });
    const message: ConversationMessage = {
      id: "m1", role: "user", content: "Question", status: "pending", created_at: "2026-01-01",
      client_message_id: "client-1", analysis_run_id: null, answer_json: null,
    };
    act(() => view.result.current.resumePending("d1", "c1", message));
    expect(db.reads).toHaveLength(0);
    expect(view.result.current.run).toBeNull();
  });
});

describe("Analyst loading without a user ID", () => {
  it("opens a saved conversation without flashing not found", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<Workspace conversationId="c1" client={client} />);
    const notFoundSeen = vi.fn();
    const observer = new MutationObserver(() => {
      if (screen.queryByText("Conversation not found")) notFoundSeen();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    expect(screen.getByText("Loading the AI Analyst…")).toBeInTheDocument();
    expect(db.reads).toHaveLength(0);

    db.userId = "u";
    db.ready = true;
    view.rerender(<Workspace conversationId="c1" client={client} />);
    expect(await screen.findByText("How are sales?")).toBeInTheDocument();
    expect(screen.queryByText("Conversation not found")).not.toBeInTheDocument();
    expect(notFoundSeen).not.toHaveBeenCalled();
    expect(db.reads.filter((read) => read.table === "messages")).toHaveLength(1);
    observer.disconnect();
  });

  it("starts a new conversation without flashing not found", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<Workspace conversationId={null} client={client} />);
    expect(screen.getByText("Loading the AI Analyst…")).toBeInTheDocument();
    expect(db.reads).toHaveLength(0);

    db.userId = "u";
    db.ready = true;
    view.rerender(<Workspace conversationId={null} client={client} />);
    expect(await screen.findByText("What would you like to know?")).toBeInTheDocument();
    expect(screen.queryByText("Conversation not found")).not.toBeInTheDocument();
    expect(db.reads.filter((read) => read.table === "messages")).toHaveLength(0);
  });
});
