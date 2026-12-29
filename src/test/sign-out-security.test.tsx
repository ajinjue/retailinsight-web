import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ signOut: vi.fn(), getSession: vi.fn(), navigate: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signOut: mocks.signOut, getSession: mocks.getSession } } }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
import { useSignOut } from "@/hooks/use-sign-out";
import { verifiedSignOut, SIGN_OUT_ERROR } from "@/lib/sign-out";
import { clearEndedGuest, isIntentionalSignOut } from "@/lib/guest-session";

beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); mocks.signOut.mockResolvedValue({ error: null }); });
afterEach(cleanup);
function show(guest: boolean, remaining: boolean) {
  const session = { user: { id: "user", is_anonymous: guest } };
  mocks.getSession.mockResolvedValueOnce({ data: { session }, error: null }).mockResolvedValue({ data: { session: remaining ? session : null }, error: null });
  const client = new QueryClient();
  client.setQueryData(["private"], "saved data");
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...renderHook(() => useSignOut(), { wrapper }), client };
}

describe("verified sign-out", () => {
  it.each([true, false])("uses local fallback for a returned sign-out error (guest %s)", async (guest) => {
    mocks.signOut.mockResolvedValueOnce({ error: new Error("offline") }).mockResolvedValueOnce({ error: null });
    const { result, client } = show(guest, false);
    await act(async () => { await result.current(); });
    expect(mocks.signOut.mock.calls).toEqual([[], [{ scope: "local" }]]);
    expect(mocks.getSession).toHaveBeenCalledTimes(2);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: guest ? "/" : "/sign-in", replace: true });
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(mocks.error).not.toHaveBeenCalled();
  });
  it("uses local fallback when sign-out throws", async () => {
    mocks.signOut.mockRejectedValueOnce(new Error("offline"));
    const { result } = show(true, false);
    await act(async () => { await result.current(); });
    expect(mocks.signOut.mock.calls).toEqual([[], [{ scope: "local" }]]);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/", replace: true });
  });
  it("removes only the app's two prefixes after verified success", async () => {
    for (const key of ["retailinsight.dataset", "retailinsight:guest-session", "retailinsight:guest-banner", "retailinsight.dataset2", "other.app", "retailinsight-other", "sb-session"]) localStorage.setItem(key, "value");
    const { result } = show(true, false);
    await act(async () => { await result.current(); });
    expect(Object.keys(localStorage).sort()).toEqual(["other.app", "retailinsight-other", "sb-session"]);
    expect(mocks.getSession.mock.invocationCallOrder[1]).toBeLessThan(mocks.navigate.mock.invocationCallOrder[0]!);
  });
  it.each(["returned", "thrown", "success"])("stays on the page when a session survives %s sign-out", async (kind) => {
    localStorage.setItem("retailinsight:guest-session", "marker");
    if (kind === "returned") mocks.signOut.mockResolvedValue({ error: new Error("offline") });
    if (kind === "thrown") mocks.signOut.mockRejectedValue(new Error("offline"));
    const { result, client } = show(true, true);
    await act(async () => { await result.current(); });
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(SIGN_OUT_ERROR);
    expect(localStorage.getItem("retailinsight:guest-session")).toBe("marker");
    expect(client.getQueryData(["private"])).toBe("saved data");
    expect(isIntentionalSignOut()).toBe(false);
  });
  it("does not navigate when session verification returns an error", async () => {
    const { result } = show(false, false);
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: new Error("storage") });
    await act(async () => { await result.current(); });
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(SIGN_OUT_ERROR);
  });
  it("guest expiry verifies local removal and preserves data when removal fails", async () => {
    const client = new QueryClient(); client.setQueryData(["private"], "data");
    mocks.getSession.mockResolvedValue({ data: { session: { user: { is_anonymous: true } } }, error: null });
    await expect(clearEndedGuest(client)).rejects.toThrow(SIGN_OUT_ERROR);
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(client.getQueryData(["private"])).toBe("data");
  });
  it("rejects a thrown verification error instead of claiming success", async () => {
    mocks.getSession.mockRejectedValue(new Error("private details"));
    await expect(verifiedSignOut()).rejects.toThrow(SIGN_OUT_ERROR);
  });
});