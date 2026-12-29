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
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); auth.getSession.mockResolvedValue({ data: { session: null }, error: null }); auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: "user_not_found" } }); auth.listener = null; auth.signOut.mockImplementation(async () => { auth.getSession.mockResolvedValue({ data: { session: null }, error: null }); auth.listener?.("SIGNED_OUT", null); return { error: null }; }); });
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
  it("keeps a registered user in place after API unauthorized", async () => {
    const { router } = await show(false);
    await act(async () => window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT)));
    expect(router.state.location.pathname).toBe("/analyst");
    expect(auth.getUser).not.toHaveBeenCalled();
  });
  it("real registered sign-out still reaches sign-in", async () => {
    const { router } = await show(false);
    act(() => auth.listener?.("SIGNED_OUT", null));
    // The actual protected gate redirects after invalidation; deliberate sign-out exercises navigation here.
    await act(async () => screen.getByRole("button", { name: "Sign out" }).click());
    expect(router.state.location.pathname).toBe("/sign-in");
  });
  it.each(["valid", "network", "rejection"])("keeps a guest after an unauthorized answer with a %s check", async (kind) => {
    const { client, router } = await show();
    client.setQueryData(["messages"], ["saved"]);
    if (kind === "rejection") auth.getUser.mockRejectedValue(new Error("offline"));
    else auth.getUser.mockResolvedValue({ data: { user: kind === "valid" ? session("first", true).user : null }, error: kind === "network" ? { status: 0 } : null });
    await act(async () => window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT)));
    expect(router.state.location.pathname).toBe("/analyst");
    expect(client.getQueryData(["messages"])).toEqual(["saved"]);
    expect(auth.signOut).not.toHaveBeenCalled();
  });
  it("clears every guest cache before an identity change but not on repeated same-user SIGNED_IN", async () => {
    const { client } = await show();
    for (const key of ["datasets", "conversations", "insights", "business-profile", "api-me"]) client.setQueryData([key], ["guest data"]);
    act(() => auth.listener?.("SIGNED_IN", session("first", true)));
    expect(client.getQueryCache().getAll()).toHaveLength(5);
    act(() => auth.listener?.("SIGNED_IN", session("registered", false)));
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(localStorage.getItem("retailinsight:guest-session")).toBeNull();
    client.setQueryData(["draft"], "unsent question");
    act(() => auth.listener?.("SIGNED_IN", session("registered", false)));
    expect(client.getQueryData(["draft"])).toBe("unsent question");
  });
  it("deliberate guest sign-out returns home without an ended message", async () => {
    const { router } = await show();
    await act(async () => screen.getByRole("button", { name: "Sign out" }).click());
    expect(await screen.findByText("Home")).toBeInTheDocument();
    expect(localStorage.getItem("retailinsight:guest-session")).toBeNull();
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

it.each([true, false])("returning visitor without a session, guest marker %s", async (marked) => {
  if (marked) localStorage.setItem("retailinsight:guest-session", "nonidentifying-token");
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
  await expect(guard(new QueryClient())).rejects.toMatchObject({ options: { to: marked ? "/" : "/sign-in" } });
  expect(localStorage.getItem("retailinsight:guest-session")).toBeNull();
});

it("unavailable local storage does not stop valid guest access", async () => {
  const storage = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("storage disabled"); });
  auth.getSession.mockResolvedValue({ data: { session: session("guest", true) } });
  auth.getUser.mockResolvedValue({ data: { user: session("guest", true).user }, error: null });
  await expect(guard(new QueryClient())).resolves.toMatchObject({ isGuest: true });
  storage.mockRestore();
});
