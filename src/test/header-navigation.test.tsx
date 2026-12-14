import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TopBar } from "@/components/layout/TopBar";
import { AppSidebar } from "@/components/layout/AppSidebar";

const controls = vi.hoisted(() => ({ signOut: vi.fn(), openMenu: vi.fn() }));
vi.mock("@/hooks/use-session-user", () => ({ useSessionUser: () => ({ email: "", is_anonymous: false }) }));
vi.mock("@/hooks/use-sign-out", () => ({ useSignOut: () => controls.signOut }));
vi.mock("@/components/layout/DatasetSwitcher", () => ({ DatasetSwitcher: () => <div>Dataset switcher</div> }));

async function renderHeader() {
  const root = createRootRoute({
    component: () => <><TopBar businessName={null} onOpenMenu={controls.openMenu} /><AppSidebar onNavigate={controls.openMenu} /><Outlet /></>,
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
    ["Dashboard", "/dashboard"],
    ["Data", "/data"],
    ["Business Profile", "/business-profile"],
  ])("navigates through the sidebar's %s to %s", async (name, destination) => {
    const router = await renderHeader();
    fireEvent.click(screen.getByRole("link", { name }));
    await waitFor(() => expect(router.state.location.pathname).toBe(destination));
  });

  it.each(["banner", "navigation"] as const)("returns to the landing page through the %s logo", async (role) => {
    const router = await renderHeader();
    fireEvent.click(within(screen.getByRole(role)).getByRole("link", { name: "RetailInsight AI home" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    if (role === "navigation") expect(controls.openMenu).toHaveBeenCalledTimes(1);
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