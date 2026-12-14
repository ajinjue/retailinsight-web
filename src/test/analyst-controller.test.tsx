import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { api, ApiError, type QuestionResponse } from "@/lib/api/client";

const mocks = vi.hoisted(() => ({ request: vi.fn(), navigate: vi.fn() }));
vi.mock("@tanstack/react-router", async (original) => ({ ...await original<typeof import("@tanstack/react-router")>(), useNavigate: () => mocks.navigate }));
vi.mock("@/lib/analyst", async (original) => ({ ...await original<typeof import("@/lib/analyst")>(), requestAnswer: mocks.request }));
import { AnalystControllerProvider, useAnalystController } from "@/hooks/use-analyst-controller";

const answer: QuestionResponse = {
  analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
  message_id: "assistant", schema_version: 1, user_message_id: "user",
  answer: { headline: "Answer", details: [], caveats: [], explanation_source: "ai" },
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><AnalystControllerProvider userId="user">{children}</AnalystControllerProvider></QueryClientProvider>;
  return renderHook(() => useAnalystController(), { wrapper });
}

beforeEach(() => {
  vi.spyOn(api, "me").mockResolvedValue({ user_id: "user", is_anonymous: false, usage: { questions_used: 1, questions_limit: 10, uploads_used: 0, uploads_limit: 3 } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); mocks.request.mockReset(); mocks.navigate.mockReset(); vi.useRealTimers(); });

describe("Analyst question identity and retry", () => {
  it("reuses the same client_message_id and text on a manual retry", async () => {
    mocks.request.mockRejectedValueOnce(new ApiError("service_unavailable", "Unavailable", 503, null, 0)).mockResolvedValueOnce(answer);
    const { result } = setup();
    act(() => result.current.send("Exact question", "dataset", "conversation"));
    await waitFor(() => expect(result.current.run?.status).toBe("error"));
    const first = mocks.request.mock.calls[0]?.[1];
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.run?.status).toBe("done"));
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.request.mock.calls[1]?.[1]).toEqual(first);
    expect(mocks.request.mock.calls[1]?.[1]).toEqual({ client_message_id: expect.any(String), content: "Exact question" });
  });

  it("retries llm_busy automatically only once", async () => {
    vi.useFakeTimers();
    mocks.request.mockRejectedValue(new ApiError("llm_busy", "Busy", 429, null, 5));
    const { result } = setup();
    act(() => result.current.send("Busy question", "dataset", "conversation"));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(result.current.run?.autoRetryUsed).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(result.current.run?.busyRepeated).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(20000); });
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.request.mock.calls[1]?.[1]).toEqual(mocks.request.mock.calls[0]?.[1]);
    vi.useRealTimers();
  });

  it("does not save a conversation until the first question is sent", async () => {
    const create = vi.spyOn(api, "createConversation").mockResolvedValue({ id: "new-conversation", dataset_id: "dataset", title: "First question", created_at: "now" });
    mocks.request.mockResolvedValue(answer);
    const { result } = setup();
    act(() => result.current.newConversation());
    expect(create).not.toHaveBeenCalled();
    act(() => result.current.send("First question", "dataset", null));
    await waitFor(() => expect(result.current.run?.status).toBe("done"));
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith({ dataset_id: "dataset", title: "First question" });
  });
  it("clears the run and returns to /analyst when the open conversation is deleted", async () => {
    mocks.request.mockRejectedValueOnce(new ApiError("service_unavailable", "Unavailable", 503, null, 0));
    const { result } = setup();
    act(() => result.current.send("Q", "dataset", "conversation"));
    await waitFor(() => expect(result.current.run?.status).toBe("error"));
    act(() => result.current.forgetConversation("conversation", true));
    expect(result.current.run).toBeNull();
    expect(mocks.navigate).toHaveBeenLastCalledWith({ to: "/analyst" });
  });
});
