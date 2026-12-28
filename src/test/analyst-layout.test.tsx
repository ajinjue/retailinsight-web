import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QuestionComposer } from "@/components/analyst/QuestionComposer";
import { AnalystHeader } from "@/components/analyst/AnalystHeader";
import { useConversationListVisibility } from "@/hooks/use-conversation-list-visibility";
import { useAnalystAutoScroll } from "@/hooks/use-analyst-auto-scroll";
import { ChatTranscript } from "@/components/analyst/ChatTranscript";
import type { AnalystRun } from "@/hooks/use-analyst-controller";
import type { ConversationMessage } from "@/lib/analyst";
import type { QuestionResponse } from "@/lib/api/client";

vi.mock("@/hooks/use-api-me", () => ({
  useApiMe: () => ({ data: { usage: { questions_used: 2, questions_limit: 10 } } }),
}));

const answer = (id: string): QuestionResponse => ({
  analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
  message_id: id, schema_version: 1, user_message_id: "user",
  answer: { headline: "Headline", details: [], caveats: [], explanation_source: "ai" },
} as QuestionResponse);
const saved = (id: string): ConversationMessage => ({ id, role: "assistant", content: "", status: "done", created_at: "1", client_message_id: null, analysis_run_id: null, answer_json: answer(id) });
const run = (id: string, status: AnalystRun["status"], response: QuestionResponse | null = null): AnalystRun => ({
  clientId: "client", text: "Question", datasetId: "dataset", conversationId: "conversation", status,
  answer: response, error: null, stage: null, preserveText: false, autoRetryUsed: false, busyRepeated: false,
});

function ScrollHarness({ current, messages }: { current: AnalystRun | null; messages: ConversationMessage[] }) {
  const scroll = useAnalystAutoScroll(current, messages);
  return <div data-testid="scroll-area" ref={scroll.containerRef} onScroll={scroll.onScroll}>
    <ChatTranscript messages={messages} run={current} questionRef={scroll.questionRef} answerRef={scroll.answerRef} onRetrySaved={vi.fn()} onOption={vi.fn()} />
  </div>;
}

describe("Analyst layout controls", () => {
  it("shows calendar-relative date guidance before any messages", () => {
    render(<AnalystHeader businessName={null} dataset={null} listVisible={false} onToggleList={vi.fn()} onOpenConversations={vi.fn()} />);
    expect(screen.getByText("Dates like \"this month\" follow today's calendar")).toBeInTheDocument();
    expect(screen.queryByText(/Relative dates are measured from/)).not.toBeInTheDocument();
  });

  it("grows the question box with its draft up to five lines", () => {
    const { rerender } = render(<QuestionComposer userId="user" draft="" setDraft={vi.fn()} sending={false} disabled={false} onSend={vi.fn()} />);
    const textarea = screen.getByRole("textbox", { name: "Ask a question about your sales data" });
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, value: 40 });
    rerender(<QuestionComposer userId="user" draft="One line" setDraft={vi.fn()} sending={false} disabled={false} onSend={vi.fn()} />);
    expect(textarea).toHaveStyle({ height: "40px" });
    Object.defineProperty(textarea, "scrollHeight", { configurable: true, value: 180 });
    rerender(<QuestionComposer userId="user" draft="Several\nlines\nof\nquestion\ntext\nhere" setDraft={vi.fn()} sending={false} disabled={false} onSend={vi.fn()} />);
    expect(textarea).toHaveStyle({ height: "128px" });
    expect(textarea).toHaveAttribute("rows", "1");
  });

  it("remembers the desktop conversation list choice for the same user", () => {
    window.localStorage.clear();
    const first = renderHook(() => useConversationListVisibility("user"));
    expect(first.result.current.visible).toBe(true);
    act(() => first.result.current.toggle());
    expect(first.result.current.visible).toBe(false);
    expect(window.localStorage.getItem("retailinsight.analyst-conversations.user")).toBe("false");
    first.unmount();
    const second = renderHook(() => useConversationListVisibility("user"));
    expect(second.result.current.visible).toBe(false);
  });

  it("keeps sending with Enter and allows Shift+Enter for a new line", () => {
    const send = vi.fn();
    render(<QuestionComposer userId="user" draft="Sales this month" setDraft={vi.fn()} sending={false} disabled={false} onSend={send} />);
    const textarea = screen.getByRole("textbox", { name: "Ask a question about your sales data" });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(send).not.toHaveBeenCalled();
    fireEvent.keyDown(textarea, { key: "Enter" });
    expect(send).toHaveBeenCalledOnce();
  });

  it("scrolls to a sent question and its answer unless the reader scrolled up", () => {
    const first = saved("answer-1");
    const view = render(<ScrollHarness current={null} messages={[first]} />);
    const container = screen.getByTestId("scroll-area");
    const scrollTo = vi.fn();
    Object.defineProperties(container, {
      scrollHeight: { configurable: true, value: 1000 }, clientHeight: { configurable: true, value: 300 }, scrollTo: { configurable: true, value: scrollTo },
    });
    container.scrollTop = 40;
    container.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    view.rerender(<ScrollHarness current={run("client", "sending")} messages={[first]} />);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: "auto" });
    const answerStart = screen.getByRole("region", { name: "Explanation" }).parentElement;
    expect(answerStart).not.toBeNull();
    answerStart!.getBoundingClientRect = () => ({ top: 500 }) as DOMRect;
    view.rerender(<ScrollHarness current={run("client", "done", answer("answer-1"))} messages={[first]} />);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 428, behavior: "auto" });
    container.scrollTop = 0;
    fireEvent.scroll(container);
    const calls = scrollTo.mock.calls.length;
    view.rerender(<ScrollHarness current={run("client", "done", answer("answer-2"))} messages={[saved("answer-2")]} />);
    expect(scrollTo).toHaveBeenCalledTimes(calls);
  });
});
