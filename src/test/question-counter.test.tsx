import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QuestionComposer } from "@/components/analyst/QuestionComposer";
import { resultTitle, type PresentedResult } from "@/lib/analyst-result";
import { QUESTION_MAX_LENGTH } from "@/lib/question-limit";

vi.mock("@/hooks/use-api-me", () => ({
  useApiMe: () => ({ data: { usage: { questions_used: 4, questions_limit: 30 } } }),
}));

function Composer({ initial = "", onSend = vi.fn() }: { initial?: string; onSend?: () => void }) {
  const [draft, setDraft] = useState(initial);
  return <QuestionComposer userId="user" draft={draft} setDraft={setDraft} sending={false} disabled={false} onSend={() => { onSend(); setDraft(""); }} />;
}
const counter = () => screen.getByTestId("question-character-counter");
const status = () => screen.getByRole("status");

describe("Question character counter", () => {
  it("starts at 0 and links to the text box", () => {
    render(<Composer />);
    expect(counter()).toHaveTextContent(/^0 \/ 1,000 characters$/);
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-describedby", counter().id);
    expect(screen.getByRole("textbox")).toHaveAttribute("maxLength", String(QUESTION_MAX_LENGTH));
    expect(screen.getByText("4 of 30 questions used today")).toBeInTheDocument();
    expect(screen.getByText("Enter to send · Shift+Enter for a new line")).toBeInTheDocument();
    expect(screen.queryByText(/characters maximum/)).not.toBeInTheDocument();
  });

  it("counts 37 characters in the normal colour without announcing", () => {
    render(<Composer />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(37) } });
    expect(counter()).toHaveTextContent(/^37 \/ 1,000 characters$/);
    expect(counter().className).not.toMatch(/amber|destructive/);
    expect(status()).toHaveTextContent("");
  });

  it("warns from 900 characters and announces it once", () => {
    render(<Composer />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(900) } });
    expect(counter()).toHaveTextContent(/^900 \/ 1,000 characters$/);
    expect(counter()).toHaveClass("text-amber-700");
    expect(status()).toHaveTextContent("900 characters used. The limit is 1,000.");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(950) } });
    expect(status()).toHaveTextContent("900 characters used. The limit is 1,000.");
  });

  it("shows the limit at 1,000 characters in the error colour", () => {
    render(<Composer initial={"x".repeat(1000)} />);
    expect(counter()).toHaveTextContent(/^1,000 \/ 1,000 characters · limit reached$/);
    expect(counter()).toHaveClass("text-destructive");
    expect(status()).toHaveTextContent("Character limit reached: 1,000 characters.");
    expect(screen.getByRole("button", { name: /send/i })).toBeEnabled();
  });

  it("returns to 0 after the question is sent", () => {
    const onSend = vi.fn();
    render(<Composer initial="What were sales last month?" onSend={onSend} />);
    expect(counter()).toHaveTextContent(/^27 \/ 1,000 characters$/);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(counter()).toHaveTextContent(/^0 \/ 1,000 characters$/);
  });

  it("on small screens hides the hint but never shortens the counter", () => {
    render(<Composer initial={"x".repeat(1000)} />);
    expect(screen.getByTestId("question-keyboard-hint")).toHaveClass("hidden", "sm:block");
    expect(counter()).toHaveClass("shrink-0", "whitespace-nowrap");
    expect(counter()).not.toHaveClass("truncate");
  });
});

describe("Correlation title", () => {
  const result = (grouping: Record<string, unknown> | null) => ({
    tool_name: "correlation_check", grouping, metric: null,
    chart_spec: { type: "scatter", x: "sales_amount", y: "cost_amount" },
  } as unknown as PresentedResult);

  it("names both columns", () => {
    expect(resultTitle(result({ x: "sales_amount", y: "cost_amount" }))).toBe("Correlation: Sales amount and Cost amount");
  });

  it("falls back to Correlation when a name is missing", () => {
    expect(resultTitle(result({ x: "sales_amount" }))).toBe("Correlation");
    expect(resultTitle(result(null))).toBe("Correlation");
  });

  it("keeps other titles unchanged", () => {
    const other = { tool_name: "group_by_dimension", grouping: { column: "region" }, metric: { agg: "sum", column: "sales_amount" }, chart_spec: { type: "bar", x: "key", y: "value" } } as unknown as PresentedResult;
    expect(resultTitle(other)).toBe("Total of Sales amount by Region");
  });
});
