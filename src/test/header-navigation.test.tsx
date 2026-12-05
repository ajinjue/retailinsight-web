import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TopBar } from "@/components/layout/TopBar";

const controls = vi.hoisted(() => ({ signOut: vi.fn(), openMenu: vi.fn() }));
vi.mock("@/hooks/use-session-user", () => ({ useSessionUser: () => ({ email: "", is_anonymous: false }) }));
vi.mock("@/hooks/use-sign-out", () => ({ useSignOut: () => controls.signOut }));

async function renderHeader() {
  const root = createRootRoute({
    component: () => <><TopBar businessName={null} onOpenMenu={controls.openMenu} /><Outlet /></>,
  });
  const routes = ["/", "/dashboard", "/data", "/business-profile", "/settings"].map((path) =>
    createRoute({ getParentRoute: () => root, path, component: () => null }),
  );
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/settings"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => vi.clearAllMocks());

describe("shared signed-in navigation", () => {
  it.each([
    ["RetailInsight AI home", "/"],
    ["Dashboard", "/dashboard"],
    ["Data", "/data"],
    ["Business profile", "/business-profile"],
  ])("navigates through %s to %s", async (name, destination) => {
    const router = await renderHeader();
    fireEvent.click(screen.getByRole("link", { name }));
    await waitFor(() => expect(router.state.location.pathname).toBe(destination));
  });

  it("delegates signing out to the unchanged sign-out action", async () => {
    await renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(controls.signOut).toHaveBeenCalledTimes(1);
  });

  it("opens the existing collapsed navigation", async () => {
    await renderHeader();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(controls.openMenu).toHaveBeenCalledTimes(1);
  });
});