import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QuestionComposer } from "@/components/analyst/QuestionComposer";
import { resultTitle, type PresentedResult } from "@/lib/analyst-result";
import { QUESTION_MAX_LENGTH } from "@/lib/question-limit";

let usageLoaded = true;
vi.mock("@/hooks/use-api-me", () => ({
  useApiMe: () => ({ data: usageLoaded ? { usage: { questions_used: 4, questions_limit: 30 } } : undefined }),
}));

function Composer({ initial = "", onSend = vi.fn() }: { initial?: string; onSend?: () => void }) {
  const [draft, setDraft] = useState(initial);
  return <QuestionComposer userId="user" draft={draft} setDraft={setDraft} sending={false} disabled={false} onSend={() => { onSend(); setDraft(""); }} />;
}
const counter = () => screen.getByTestId("question-character-counter");
const accessibleCounter = () => screen.getByTestId("question-character-counter-accessible");
const desktopCounter = () => screen.getByTestId("question-character-counter-desktop");
const mobileCounter = () => screen.getByTestId("question-character-counter-mobile");
const status = () => screen.getByRole("status");

describe("Question character counter", () => {
  beforeEach(() => { usageLoaded = true; });

  it("starts at 0, links the full text to the text box and omits the keyboard hint", () => {
    render(<Composer />);
    expect(accessibleCounter()).toHaveTextContent(/^0 \/ 1,000 characters$/);
    expect(desktopCounter()).toHaveTextContent(/^0 \/ 1,000 characters$/);
    expect(mobileCounter()).toHaveTextContent(/^0 \/ 1,000$/);
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-describedby", counter().id);
    expect(screen.getByRole("textbox")).toHaveAttribute("maxLength", String(QUESTION_MAX_LENGTH));
    expect(screen.getByText("4 of 30 questions used today")).toBeInTheDocument();
    expect(screen.queryByText(/Enter to send/)).not.toBeInTheDocument();
    expect(screen.queryByTestId("question-keyboard-hint")).not.toBeInTheDocument();
    expect(screen.queryByText(/characters maximum/)).not.toBeInTheDocument();
  });

  it("counts 37 characters in the normal colour without announcing", () => {
    render(<Composer />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(37) } });
    expect(accessibleCounter()).toHaveTextContent(/^37 \/ 1,000 characters$/);
    expect(desktopCounter()).toHaveTextContent(/^37 \/ 1,000 characters$/);
    expect(mobileCounter()).toHaveTextContent(/^37 \/ 1,000$/);
    expect(counter().className).not.toMatch(/amber|destructive/);
    expect(status()).toHaveTextContent("");
  });

  it("warns from 900 characters and announces it once", () => {
    render(<Composer />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(900) } });
    expect(accessibleCounter()).toHaveTextContent(/^900 \/ 1,000 characters$/);
    expect(counter()).toHaveClass("text-amber-700");
    expect(status()).toHaveTextContent("900 characters used. The limit is 1,000.");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(950) } });
    expect(status()).toHaveTextContent("900 characters used. The limit is 1,000.");
  });

  it("shows the limit at 1,000 characters in the error colour on both layouts", () => {
    render(<Composer initial={"x".repeat(1000)} />);
    expect(accessibleCounter()).toHaveTextContent(/^1,000 \/ 1,000 characters · limit reached$/);
    expect(desktopCounter()).toHaveTextContent(/^1,000 \/ 1,000 characters · limit reached$/);
    expect(mobileCounter()).toHaveTextContent(/^1,000 \/ 1,000 · limit reached$/);
    expect(counter()).toHaveClass("text-destructive");
    expect(status()).toHaveTextContent("Character limit reached: 1,000 characters.");
    expect(screen.getByRole("button", { name: /send/i })).toBeEnabled();
  });

  it("returns to 0 after the question is sent", () => {
    const onSend = vi.fn();
    render(<Composer initial="What were sales last month?" onSend={onSend} />);
    expect(accessibleCounter()).toHaveTextContent(/^27 \/ 1,000 characters$/);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(accessibleCounter()).toHaveTextContent(/^0 \/ 1,000 characters$/);
  });

  it("keeps both phone values together and the desktop counter on the right without truncation", () => {
    render(<Composer initial={"x".repeat(1000)} />);
    expect(desktopCounter()).toHaveClass("hidden", "sm:inline");
    expect(mobileCounter()).toHaveClass("sm:hidden");
    expect(counter()).toHaveClass("shrink-0", "whitespace-nowrap", "sm:ml-auto");
    expect(counter()).not.toHaveClass("ml-auto", "truncate");
    expect(screen.getByText("4 of 30 questions used today")).toHaveClass("shrink-0", "whitespace-nowrap");
  });

  it("still shows the counter while daily usage is loading", () => {
    usageLoaded = false;
    render(<Composer initial="Hello" />);
    expect(accessibleCounter()).toHaveTextContent(/^5 \/ 1,000 characters$/);
    expect(mobileCounter()).toHaveTextContent(/^5 \/ 1,000$/);
    expect(screen.queryByText(/questions used today/)).not.toBeInTheDocument();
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
