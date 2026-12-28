import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const auth = vi.hoisted(() => ({ getUser: vi.fn(), getSession: vi.fn(), signOut: vi.fn(), signInAnonymously: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth } }));
import { TryDemoButton } from "@/components/landing/TryDemoButton";
import { startDemo } from "@/lib/guest-session";

beforeEach(() => {
  vi.resetAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
  auth.signOut.mockResolvedValue({ error: null });
  auth.signInAnonymously.mockResolvedValue({ data: { user: { id: "new", is_anonymous: true } }, error: null });
});
afterEach(cleanup);
async function show() {
  const root = createRootRoute();
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => <><TryDemoButton compact className="" /><TryDemoButton className="" /><TryDemoButton className="" /></> });
  const children = [home, ...["/analyst", "/dashboard"].map((path) => createRoute({ getParentRoute: () => root, path, component: () => <p>Destination</p> }))];
  const router = createRouter({ routeTree: root.addChildren(children), history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Try the demo" });
  return router;
}
describe("click-only demo entry", () => {
  it("creates no guest on page load", async () => { await show(); expect(auth.getUser).not.toHaveBeenCalled(); expect(auth.signInAnonymously).not.toHaveBeenCalled(); });
  it("creates only one guest on double click and disables all buttons", async () => {
    let resolve!: (value: unknown) => void;
    auth.getUser.mockReturnValue(new Promise((done) => { resolve = done; }));
    const router = await show();
    const button = screen.getByRole("button", { name: "Try the demo" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Starting the demo…" })).toHaveLength(3);
    screen.getAllByRole("button").forEach((item) => expect(item).toBeDisabled());
    await act(async () => resolve({ data: { user: null }, error: { name: "AuthSessionMissingError" } }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/analyst"));
    expect(auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });
  it.each([[true, "/analyst"], [false, "/dashboard"]] as const)("reuses valid session (guest %s)", async (guest, path) => {
    auth.getUser.mockResolvedValue({ data: { user: { id: "existing", is_anonymous: guest } }, error: null });
    await expect(startDemo()).resolves.toBe(path);
    expect(auth.signOut).not.toHaveBeenCalled(); expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });
  it("replaces a deleted guest with a new session", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: "user_not_found", status: 401 } });
    await expect(startDemo()).resolves.toBe("/analyst");
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(auth.signOut.mock.invocationCallOrder[0]).toBeLessThan(auth.signInAnonymously.mock.invocationCallOrder[0]!);
  });
  it("does not clear a session on network failure", async () => {
    const error = { status: 0, message: "Failed to fetch" };
    auth.getUser.mockResolvedValue({ data: { user: null }, error });
    await expect(startDemo()).rejects.toEqual(error);
    expect(auth.signOut).not.toHaveBeenCalled(); expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });
  it.each([[429, "Many people are trying the demo right now. Please wait a few minutes and try again."], [500, "We couldn't start the demo. Please try again."]])("shows error %s beside only the clicked button", async (status, message) => {
    auth.signInAnonymously.mockResolvedValue({ data: { user: null }, error: { status } });
    await show(); fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
  it("hides demo buttons for registered sessions", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { user: { is_anonymous: false } } } });
    const root = createRootRoute({ component: () => <TryDemoButton className="" /> });
    const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
    await router.load(); render(<RouterProvider router={router} />);
    await waitFor(() => expect(auth.getSession).toHaveBeenCalled());
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
