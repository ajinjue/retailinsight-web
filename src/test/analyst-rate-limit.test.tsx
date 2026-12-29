import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { analystErrorCopy, friendlyApiError } from "@/lib/api/errors";
import { AnalystErrorNotice } from "@/components/analyst/AnalystErrorNotice";
import type { AnalystRun } from "@/hooks/use-analyst-controller";

afterEach(() => { cleanup(); vi.useRealTimers(); });

function notice(retryAfter: number, message: string) {
  const onRetry = vi.fn();
  const run: AnalystRun = {
    clientId: "request", text: "My typed question", datasetId: "dataset", conversationId: "conversation",
    status: "error", answer: null, error: new ApiError("rate_limited", message, 429, null, retryAfter),
    stage: null, preserveText: true, autoRetryUsed: false, busyRepeated: false,
  };
  render(<AnalystErrorNotice run={run} questionsLimit={null} onRetry={onRetry} onTryNow={vi.fn()} />);
  return onRetry;
}

describe("Analyst rate limits", () => {
  it("keeps the server message in the friendly error", () => {
    expect(friendlyApiError(new ApiError("rate_limited", "Too many requests.", 429))).toMatchObject({
      title: "Slow down a little", message: "Too many requests.",
    });
  });

  it("counts down a short wait and enables manual Retry without retrying automatically", async () => {
    vi.useFakeTimers();
    const retry = notice(5, "Too many requests.");
    expect(screen.getByRole("heading", { name: "Slow down a little" })).toBeInTheDocument();
    expect(screen.getByText("Too many requests. Retry in 5 seconds.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry in 5 seconds" })).toBeDisabled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.getByText("Too many requests. Retry in 4 seconds.")).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    const button = screen.getByRole("button", { name: /^Retry$/ });
    expect(button).toBeEnabled();
    expect(retry).not.toHaveBeenCalled();
    act(() => button.click());
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows only the reset message for a wait until midnight, even after time passes", async () => {
    vi.useFakeTimers();
    const message = "You've reached today's limit. Your limit resets at midnight UTC.";
    const retry = notice(7200, message);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/seconds/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Retry$/ })).toBeEnabled();
    await act(async () => { await vi.advanceTimersByTimeAsync(3601000); });
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/seconds/)).not.toBeInTheDocument();
    expect(retry).not.toHaveBeenCalled();
  });

  it("includes the countdown at exactly one hour, but not above it", () => {
    expect(analystErrorCopy(new ApiError("rate_limited", "Wait.", 429, null, 3600), null, false, 3600).message).toBe("Wait. Retry in 3600 seconds.");
    expect(analystErrorCopy(new ApiError("rate_limited", "Wait until reset.", 429, null, 3601), null, false, 3601).message).toBe("Wait until reset.");
  });
});