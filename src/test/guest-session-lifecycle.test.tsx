import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
const auth = vi.hoisted(() => ({ getSession: vi.fn(), getUser: vi.fn(), signOut: vi.fn(), listener: null as ((event: AuthChangeEvent, session: Session | null) => void) | null }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: {
  getSession: auth.getSession, getUser: auth.getUser, signOut: auth.signOut,
  onAuthStateChange: (listener: typeof auth.listener) => { auth.listener = listener; return { data: { subscription: { unsubscribe: () => {} } } }; },
} } }));
import { useSessionLifecycle } from "@/hooks/use-session-lifecycle";
import { useSignOut } from "@/hooks/use-sign-out";
import { Route as AppRoute } from "@/routes/_app";
import { clearEndedGuest, DEMO_ENDED_MESSAGE, SESSION_UNAUTHORIZED_EVENT } from "@/lib/guest-session";
const session = (id: string, guest: boolean) => ({ user: { id, is_anonymous: guest } as User } as Session);
beforeEach(() => { vi.resetAllMocks(); auth.listener = null; auth.signOut.mockImplementation(async () => { auth.listener?.("SIGNED_OUT", null); return { error: null }; }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
async function show(guest = true) {
  const initial = session("first", guest);
  auth.getSession.mockResolvedValue({ data: { session: initial } });
  const client = new QueryClient();
  function Lifecycle() { useSessionLifecycle(); return <Outlet />; }
  function Page() { const signOut = useSignOut(); return <><p>App content</p><button onClick={() => void signOut()}>Sign out</button></>; }
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}><Lifecycle /></QueryClientProvider> });
  const home = createRoute({ getParentRoute: () => root, path: "/", validateSearch: (s: Record<string, unknown>): { demoEnded?: boolean } => s["demoEnded"] ? { demoEnded: true } : {}, component: () => home.useSearch().demoEnded ? <p>{DEMO_ENDED_MESSAGE}</p> : <p>Home</p> });
  const routes = [home, createRoute({ getParentRoute: () => root, path: "/analyst", component: Page }), createRoute({ getParentRoute: () => root, path: "/sign-in", component: () => <p>Sign in page</p> })];
  const router = createRouter({ routeTree: root.addChildren(routes), history: createMemoryHistory({ initialEntries: ["/analyst"] }) });
  await router.load(); render(<RouterProvider router={router} />);
  await screen.findByText("App content");
  await waitFor(() => expect(auth.getSession).toHaveBeenCalled());
  await act(async () => {});
  return { client, router };
}
describe("shared session lifecycle", () => {
  it.each(["api", "refresh"])("ends a guest session once after %s failure", async (cause) => {
    const { client, router } = await show(); client.setQueryData(["messages"], ["private"]);
    act(() => { if (cause === "api") { window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT)); window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT)); } else auth.listener?.("SIGNED_OUT", null); });
    expect(await screen.findByText(DEMO_ENDED_MESSAGE)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/"); expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(auth.signOut).toHaveBeenCalledTimes(1); expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
  it("keeps registered expiry on sign-in", async () => {
    const { router } = await show(false);
    vi.useFakeTimers();
    act(() => window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT)));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    vi.useRealTimers();
    expect(await screen.findByText("Sign in page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sign-in"); expect(screen.queryByText(DEMO_ENDED_MESSAGE)).not.toBeInTheDocument();
  });
  it("clears every guest cache before an identity change but not on repeated same-user SIGNED_IN", async () => {
    const { client } = await show();
    for (const key of ["datasets", "conversations", "insights", "business-profile", "api-me"]) client.setQueryData([key], ["guest data"]);
    act(() => auth.listener?.("SIGNED_IN", session("first", true)));
    expect(client.getQueryCache().getAll()).toHaveLength(5);
    act(() => auth.listener?.("SIGNED_IN", session("registered", false)));
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    client.setQueryData(["draft"], "unsent question");
    act(() => auth.listener?.("SIGNED_IN", session("registered", false)));
    expect(client.getQueryData(["draft"])).toBe("unsent question");
  });
  it("deliberate guest sign-out returns home without an ended message", async () => {
    const { router } = await show();
    await act(async () => screen.getByRole("button", { name: "Sign out" }).click());
    expect(await screen.findByText("Home")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/"); expect(screen.queryByText(DEMO_ENDED_MESSAGE)).not.toBeInTheDocument();
  });
  it("guest sign-out on the landing page cannot interrupt starting a replacement demo", async () => {
    const { router } = await show();
    await act(async () => { await router.navigate({ to: "/" }); });
    act(() => auth.listener?.("SIGNED_OUT", null));
    act(() => auth.listener?.("SIGNED_IN", session("replacement", true)));
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/");
    expect(screen.queryByText(DEMO_ENDED_MESSAGE)).not.toBeInTheDocument();
  });
});
async function guard(client: QueryClient) {
  const beforeLoad = AppRoute.options.beforeLoad;
  if (typeof beforeLoad !== "function") throw new Error("Missing app guard");
  return beforeLoad({ location: { href: "/analyst" }, context: { queryClient: client } } as Parameters<typeof beforeLoad>[0]);
}
describe("app gate session checks", () => {
  it("shares one cleanup when the gate and auth listener report the same ended guest", async () => {
    const client = new QueryClient();
    await Promise.all([clearEndedGuest(client), clearEndedGuest(client)]);
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });
  it("clears deleted guests and sends them home with the ended message flag", async () => {
    const client = new QueryClient(); client.setQueryData(["private"], "guest data");
    auth.getSession.mockResolvedValue({ data: { session: session("deleted", true) } });
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: "user_not_found" } });
    await expect(guard(client)).rejects.toMatchObject({ options: { to: "/", search: { demoEnded: true } } });
    expect(client.getQueryCache().getAll()).toHaveLength(0); expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
  it("sends a deleted registered session to sign-in instead", async () => {
    auth.getSession.mockResolvedValue({ data: { session: session("deleted", false) } });
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: "user_not_found" } });
    await expect(guard(new QueryClient())).rejects.toMatchObject({ options: { to: "/sign-in" } });
    expect(auth.signOut).not.toHaveBeenCalled();
  });
  it("does not clear guest data or redirect on a network failure", async () => {
    const client = new QueryClient(); client.setQueryData(["private"], "guest data");
    auth.getSession.mockResolvedValue({ data: { session: session("guest", true) } });
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 0 } });
    await expect(guard(client)).rejects.toThrow("We couldn't check your session. Please try again.");
    expect(client.getQueryData(["private"])).toBe("guest data"); expect(auth.signOut).not.toHaveBeenCalled();
  });
});
