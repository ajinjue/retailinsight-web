import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) } },
}));
import { apiRequest, ApiError } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";

describe("api client", () => {
  beforeEach(() => vi.restoreAllMocks());
  it("sends bearer token and parses typed errors", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "internal_error", message: "x", request_id: "r1", retry_after: 5 } }), { status: 500 }),
    );
    const err = await apiRequest("/api/me").catch((e) => e);
    expect((f.mock.calls[0]![1]!.headers as Headers).get("Authorization")).toBe("Bearer tok");
    expect(err).toMatchObject({ code: "internal_error", requestId: "r1", retryAfter: 5, status: 500 });
    expect(friendlyApiError(err).reference).toBe("r1");
  });
  it("network failure becomes network_error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fail"));
    const err = await apiRequest("/api/me").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe("network_error");
  });
  it("maps unauthorized and unknown codes", () => {
    expect(friendlyApiError(new ApiError("unauthorized", "", 401)).signInAgain).toBe(true);
    expect(friendlyApiError(new ApiError("quota_exceeded", "Daily limit reached.", 429)).message).toBe("Daily limit reached.");
  });
});
