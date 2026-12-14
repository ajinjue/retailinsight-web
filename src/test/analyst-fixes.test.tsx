import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { api, ApiError, type QuestionResponse } from "@/lib/api/client";
import { answerForClientMessage, type ConversationMessage } from "@/lib/analyst";
import { columnHeading, toolLabel } from "@/lib/analyst-result";

const mocks = vi.hoisted(() => ({
  request: vi.fn(), navigate: vi.fn(), params: {} as Record<string, string>, select: vi.fn(),
  active: { id: "d1", name: "Store A" }, sending: false, newConversation: vi.fn(),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useNavigate: () => mocks.navigate,
  useParams: () => mocks.params,
}));
vi.mock("@/lib/analyst", async (original) => ({ ...await original<typeof import("@/lib/analyst")>(), requestAnswer: mocks.request }));
import { AnalystControllerProvider, useAnalystController } from "@/hooks/use-analyst-controller";
import { ProgressStages } from "@/components/analyst/ProgressStages";

const answer = (headline: string, run: string): QuestionResponse => ({
  analysis_run_id: run, conversation_id: "c", data_lists_truncated: [], kind: "answer", message_id: `a-${run}`,
  schema_version: 1, user_message_id: "u", answer: { headline, details: [], caveats: [], explanation_source: "ai" },
});
const msg = (m: Partial<ConversationMessage>): ConversationMessage => ({
  id: "x", role: "user", content: "", status: "done", created_at: "1", client_message_id: null, analysis_run_id: null, answer_json: null, ...m,
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); mocks.request.mockReset(); mocks.navigate.mockReset(); });

describe("1. answer matching after a retry", () => {
  const later = [
    msg({ id: "q2", client_message_id: "two", analysis_run_id: "run2" }),
    msg({ id: "a2", role: "assistant", analysis_run_id: "run2", answer_json: answer("Question 2 answer", "run2") }),
  ];
  it("never returns question 2's answer for retried question 1", () => {
    const messages = [msg({ id: "q1", client_message_id: "one", status: "failed" }), ...later];
    expect(answerForClientMessage(messages, "one")).toBeNull();
    const retried = [msg({ id: "q1", client_message_id: "one", analysis_run_id: "run1" }), ...later];
    expect(answerForClientMessage(retried, "one")).toBeNull();
    const answered = [...retried, msg({ id: "a1", role: "assistant", analysis_run_id: "run1", answer_json: answer("Question 1 answer", "run1") })];
    expect(answerForClientMessage(answered, "one")?.answer?.headline).toBe("Question 1 answer");
  });
});

describe("2. waking-up message", () => {
  it("shows only before the first stage arrives", () => {
    vi.useFakeTimers();
    const { rerender } = render(<ProgressStages current={null} />);
    act(() => { vi.advanceTimersByTime(3500); });
    expect(screen.getByText("Waking up the server…")).toBeTruthy();
    rerender(<ProgressStages current="understanding" />);
    expect(screen.queryByText("Waking up the server…")).toBeNull();
  });
});

function setupController() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><AnalystControllerProvider userId="user">{children}</AnalystControllerProvider></QueryClientProvider>;
  return renderHook(() => useAnalystController(), { wrapper });
}

describe("4. drafts per conversation", () => {
  beforeEach(() => {
    vi.spyOn(api, "me").mockResolvedValue({ user_id: "user", is_anonymous: false, usage: { questions_used: 1, questions_limit: 10, uploads_used: 0, uploads_limit: 3 } });
  });
  it("keeps separate drafts and clears only the sent one", async () => {
    mocks.request.mockResolvedValue(answer("Done", "r"));
    const { result } = setupController();
    act(() => { result.current.setDraft("a", "Text for A"); result.current.setDraft(null, "New text"); });
    expect(result.current.draftFor("b")).toBe("");
    act(() => result.current.send("Text for A", "d1", "a"));
    expect(result.current.draftFor("a")).toBe("");
    expect(result.current.draftFor(null)).toBe("New text");
    await waitFor(() => expect(result.current.run?.status).toBe("done"));
  });
  it("restores the text after a daily limit error", async () => {
    mocks.request.mockRejectedValue(new ApiError("daily_limit", "Limit", 429));
    const { result } = setupController();
    act(() => result.current.send("Limited question", "d1", "a"));
    await waitFor(() => expect(result.current.run?.status).toBe("error"));
    expect(result.current.draftFor("a")).toBe("Limited question");
    expect(result.current.draftFor("b")).toBe("");
  });
});

describe("5. readable labels", () => {
  it("names every API tool and humanizes unknown keys", () => {
    expect(toolLabel("aggregate_metric")).toBe("Total or average");
    expect(toolLabel("compare_periods")).toBe("Period comparison");
    expect(toolLabel("correlation_check")).toBe("Correlation");
    expect(toolLabel("dataset_overview")).toBe("Dataset overview");
    expect(toolLabel("duplicate_report")).toBe("Duplicate check");
    expect(toolLabel("group_by_dimension")).toBe("Breakdown by group");
    expect(toolLabel("missingness_report")).toBe("Missing data check");
    expect(toolLabel("outlier_check")).toBe("Unusual values");
    expect(toolLabel("time_series_summary")).toBe("Trend over time");
    expect(toolLabel("top_bottom_n")).toBe("Top and bottom items");
    expect(columnHeading("product_name")).toBe("Product name");
    expect(columnHeading("value")).toBe("Value");
  });
});
