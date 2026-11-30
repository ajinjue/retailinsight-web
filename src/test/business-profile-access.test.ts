import { describe, expect, it, vi } from "vitest";
const getUser = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getUser } } }));
import { Route } from "@/routes/_app";
async function guard() {
  const beforeLoad = Route.options.beforeLoad;
  if (typeof beforeLoad !== "function") throw new Error("Missing app access guard");
  return beforeLoad({ location: { href: "/business-profile" } } as Parameters<typeof beforeLoad>[0]);
}
describe("business profile access", () => {
  it("blocks anonymous users", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "guest", is_anonymous: true } } });
    await expect(guard()).rejects.toMatchObject({ options: { to: "/sign-in" } });
  });
  it("allows a registered user and scopes profile reads to their id", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "registered", is_anonymous: false } } });
    await expect(guard()).resolves.toEqual({ profileUserId: "registered" });
  });
});
