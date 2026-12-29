import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerCard } from "@/components/analyst/AnswerCard";
import { ChatTranscript } from "@/components/analyst/ChatTranscript";
import type { QuestionResponse } from "@/lib/api/client";
import type { ConversationMessage } from "@/lib/analyst";

const base: QuestionResponse = {
  analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
  message_id: "assistant", schema_version: 1, user_message_id: "user",
  answer: { headline: "Headline", details: ["Detail"], caveats: [], explanation_source: "ai" },
};

describe("Analyst answers", () => {
  it("renders HTML in a clarification option as plain text", () => {
    const option = "<img src=x onerror=alert(1)>";
    const onOption = vi.fn();
    const { container } = render(<AnswerCard response={{ ...base, kind: "clarification", answer: null, clarification: { question: "Which?", options: [option] } }} onOption={onOption} />);
    fireEvent.click(screen.getByRole("button", { name: option }));
    expect(onOption).toHaveBeenCalledWith(option);
    expect(container.querySelector("img")).toBeNull();
  });

  it("sends a clarification option as a new question", () => {
    const onOption = vi.fn();
    render(<AnswerCard response={{ ...base, kind: "clarification", answer: null, clarification: { question: "Which period?", options: ["This month", "Last month"] } }} onOption={onOption} />);
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(onOption).toHaveBeenCalledWith("This month");
  });

  it("shows unsupported reasons, missing fields and alternatives", () => {
    render(<AnswerCard response={{ ...base, kind: "unsupported", answer: null, unsupported: { reason: "Profit is unavailable.", missing_fields: ["cost"], suggested_alternative: "Ask for revenue." } }} onOption={vi.fn()} />);
    expect(screen.getByText("Profit is unavailable.")).toBeInTheDocument();
    expect(screen.getByText("cost")).toBeInTheDocument();
    expect(screen.getByText("Ask for revenue.")).toBeInTheDocument();
  });

  it("shows the same Explanation heading for every answer", () => {
    render(<AnswerCard response={{ ...base, explanation_source: "template" }} onOption={vi.fn()} />);
    expect(screen.getByRole("region", { name: "Explanation" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "AI explanation" })).not.toBeInTheDocument();
  });

  it("notes standard wording only for template explanations", () => {
    const note = "Standard wording is shown for this answer. The numbers and chart are not affected.";
    const template = render(<AnswerCard response={{ ...base, explanation_source: "template" }} onOption={vi.fn()} />);
    expect(template.getByText(note)).toBeInTheDocument();
    expect(template.queryByText("Explanation simplified")).not.toBeInTheDocument();
    template.unmount();
    const ai = render(<AnswerCard response={base} onOption={vi.fn()} />);
    expect(ai.queryByText(note)).not.toBeInTheDocument();
    expect(ai.getByRole("region", { name: "Explanation" })).toBeInTheDocument();
  });

  it("renders HTML in AI text literally, never as markup", () => {
    const { container } = render(<AnswerCard response={{ ...base, answer: { headline: "<img src=x onerror=alert(1)>", details: ["<b>Bold</b>"], caveats: [], explanation_source: "ai" } }} onOption={vi.fn()} />);
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(screen.getByText("<b>Bold</b>")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });

  it("reopens saved answers and retries a failed question with its saved message", () => {
    const retry = vi.fn();
    const messages: ConversationMessage[] = [
      { id: "user", role: "user", content: "Saved question", status: "failed", created_at: "1", client_message_id: "saved-id", analysis_run_id: null, answer_json: null },
      { id: "assistant", role: "assistant", content: "fallback", status: "done", created_at: "2", client_message_id: null, analysis_run_id: null, answer_json: base },
    ];
    render(<ChatTranscript messages={messages} run={null} onRetrySaved={retry} onOption={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Headline" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledWith(messages[0]);
  });

  it("falls back to saved plain content when answer_json has the wrong schema", () => {
    const messages: ConversationMessage[] = [{ id: "assistant", role: "assistant", content: "<i>Plain fallback</i>", status: "done", created_at: "1", client_message_id: null, analysis_run_id: null, answer_json: { ...base, schema_version: 2 } }];
    const { container } = render(<ChatTranscript messages={messages} run={null} onRetrySaved={vi.fn()} onOption={vi.fn()} />);
    expect(screen.getByText("<i>Plain fallback</i>")).toBeInTheDocument();
    expect(container.querySelector("i")).toBeNull();
  });
});
