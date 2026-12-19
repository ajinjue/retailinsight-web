import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { profileFields } from "@/lib/business-profile";

const api = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: api.from } }));
import { businessProfileQuery, useSaveBusinessProfile } from "@/hooks/use-business-profile";
const userId = "71b5a74d-8b18-405b-a53f-a3b0366b61a4";
const fields = { ...profileFields(), business_name: "Maple Retail" };
function setup(profileId?: string) {
  api.from.mockReturnValue(api); api.insert.mockReturnValue(api); api.update.mockReturnValue(api);
  api.eq.mockReturnValue(api); api.select.mockReturnValue(api);
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  const hook = renderHook(() => useSaveBusinessProfile(userId, profileId), { wrapper });
  return { ...hook, queryClient };
}
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe("business profile writes", () => {
  it("inserts during onboarding and caches only the confirmed row", async () => {
    const { result, queryClient } = setup();
    const row = { ...fields, id: "profile-id", user_id: userId };
    api.single.mockResolvedValue({ data: row, error: null });
    await act(async () => { await result.current.mutateAsync(fields); });
    expect(api.insert).toHaveBeenCalledWith({ ...fields, user_id: userId });
    expect(api.update).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(businessProfileQuery(userId).queryKey)).toEqual(row);
  });
  it("updates later edits without identity or timestamp fields", async () => {
    const { result } = setup("profile-id");
    api.single.mockResolvedValue({ data: { ...fields, id: "profile-id" }, error: null });
    await act(async () => { await result.current.mutateAsync(fields); });
    expect(api.update).toHaveBeenCalledWith(fields); expect(api.insert).not.toHaveBeenCalled();
    expect(api.eq).toHaveBeenCalledWith("id", "profile-id"); expect(api.eq).toHaveBeenCalledWith("user_id", userId);
  });
  it("never reports success or replaces cached data after a Supabase error", async () => {
    const { result, queryClient } = setup("profile-id");
    const old = { ...fields, business_name: "Existing business", id: "profile-id", user_id: userId, created_at: "2026-11-30T12:00:00Z", updated_at: "2026-11-30T12:00:00Z" };
    queryClient.setQueryData(businessProfileQuery(userId).queryKey, old);
    api.single.mockResolvedValue({ data: null, error: { code: "42501" } });
    await act(async () => { await expect(result.current.mutateAsync(fields)).rejects.toEqual({ code: "42501" }); });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false);
      expect(result.current.isError).toBe(true);
    });
    expect(queryClient.getQueryData(businessProfileQuery(userId).queryKey)).toEqual(old);
  });
  it("does not mistake a profile read error for a missing row", async () => {
    setup(); api.maybeSingle.mockResolvedValue({ data: null, error: { code: "42501" } });
    const queryClient = new QueryClient();
    await expect(queryClient.fetchQuery(businessProfileQuery(userId))).rejects.toThrow();
    expect(queryClient.getQueryData(businessProfileQuery(userId).queryKey)).toBeUndefined();
  });
});
