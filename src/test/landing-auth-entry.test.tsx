import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
}));
vi.mock("@/lib/supabase", () => ({ supabase: { auth } }));

import { routeTree } from "@/routeTree.gen";

async function renderLanding() {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    context: { queryClient: new QueryClient() },
  });
  await router.load();
  render(<RouterProvider router={router} />);
}

afterEach(() => {
  vi.resetAllMocks();
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: () => {} } } });
});

describe("landing page sign-in entry points", () => {
  it("links visitors without a session to sign-in and sign-up", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    await renderLanding();

    await expect(screen.findByRole("link", { name: "Sign in" })).resolves.toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/sign-up");
    expect(screen.getByRole("link", { name: /Create a free account/ })).toHaveAttribute("href", "/sign-up");
    expect(screen.queryByRole("link", { name: /Go to dashboard/ })).not.toBeInTheDocument();
  });

  it("treats an anonymous session as signed out", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { user: { id: "guest", is_anonymous: true } } } });
    await renderLanding();

    await expect(screen.findByRole("link", { name: "Sign in" })).resolves.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Go to dashboard/ })).not.toBeInTheDocument();
  });

  it("shows only the dashboard link to a signed-in registered user", async () => {
    auth.getSession.mockResolvedValue({ data: { session: { user: { id: "owner", is_anonymous: false } } } });
    await renderLanding();

    const dashboardLinks = await screen.findAllByRole("link", { name: /Go to dashboard/ });
    expect(dashboardLinks).toHaveLength(2);
    expect(dashboardLinks.every((l) => l.getAttribute("href") === "/dashboard")).toBe(true);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create account" })).not.toBeInTheDocument();
  });

  it("renders nothing in those spots while the session check is in flight", async () => {
    auth.getSession.mockReturnValue(new Promise(() => {}));
    await renderLanding();

    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Go to dashboard/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Create a free account/ })).not.toBeInTheDocument();
  });
});
