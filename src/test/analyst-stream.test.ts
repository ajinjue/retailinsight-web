import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, QuestionStreamParser, type QuestionResponse } from "@/lib/api/client";
import { requestAnswer } from "@/lib/analyst";

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: vi.fn() } } }));

const response: QuestionResponse = {
  analysis_run_id: "run", conversation_id: "conversation", data_lists_truncated: [], kind: "answer",
  message_id: "assistant", schema_version: 1, user_message_id: "user",
  answer: { headline: "Sales", details: [], caveats: [], explanation_source: "ai" },
};
const request = { client_message_id: "6c9134c2-52df-4f87-bb77-c8ae942a3b01", content: "What are my total sales?" };

afterEach(() => vi.restoreAllMocks());

describe("Analyst stream parsing", () => {
  it("reassembles an event split across chunks and ignores comment lines", () => {
    const parser = new QuestionStreamParser();
    expect(parser.push(": heartbeat\r\n\r\ndata: {\"event\":\"stage\",\"stage\":\"under")).toEqual([]);
    expect(parser.push("standing\"}\r\n\r\nda")).toEqual([{ event: "stage", stage: "understanding" }]);
    expect(parser.push("ta: {\"event\":\"result\",\"data\":" + JSON.stringify(response) + "}\n\n")).toEqual([{ event: "result", data: response }]);
  });

  it("parses an error event without treating it as transport failure", () => {
    const parser = new QuestionStreamParser();
    const events = parser.push("data: {\"event\":\"error\",\"error\":{\"code\":\"llm_busy\",\"message\":\"Busy\",\"request_id\":\"r\",\"retry_after\":5}}\n\n");
    expect(events).toEqual([{ event: "error", error: { code: "llm_busy", message: "Busy", request_id: "r", retry_after: 5 } }]);
  });
});

describe("Analyst JSON fallback", () => {
  it("does not fall back or resend a rate-limited request", async () => {
    const stream = vi.spyOn(api, "askQuestionStream").mockRejectedValue(new ApiError("rate_limited", "Please wait.", 429, null, 5));
    const fallback = vi.spyOn(api, "askQuestion");
    await expect(requestAnswer("conversation", request, vi.fn())).rejects.toMatchObject({ code: "rate_limited", retryAfter: 5 });
    expect(stream).toHaveBeenCalledOnce();
    expect(fallback).not.toHaveBeenCalled();
  });

  it("reuses exactly the same id and text after a pre-start network failure", async () => {
    vi.spyOn(api, "askQuestionStream").mockRejectedValue(new ApiError("network_error", "Offline", 0));
    const fallback = vi.spyOn(api, "askQuestion").mockResolvedValue(response);
    await expect(requestAnswer("conversation", request, vi.fn())).resolves.toEqual(response);
    expect(fallback).toHaveBeenCalledOnce();
    expect(fallback).toHaveBeenCalledWith("conversation", request);
  });

  it("does not resend after a started stream breaks or returns an AI error", async () => {
    const fallback = vi.spyOn(api, "askQuestion");
    vi.spyOn(api, "askQuestionStream").mockRejectedValueOnce(new ApiError("stream_interrupted", "Broken", 0));
    await expect(requestAnswer("conversation", request, vi.fn())).rejects.toMatchObject({ code: "stream_interrupted" });
    vi.spyOn(api, "askQuestionStream").mockRejectedValueOnce(new ApiError("llm_busy", "Busy", 200));
    await expect(requestAnswer("conversation", request, vi.fn())).rejects.toMatchObject({ code: "llm_busy" });
    expect(fallback).not.toHaveBeenCalled();
  });
});
