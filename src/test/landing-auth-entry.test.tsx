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


describe("landing example card", () => {
  it("shows the fixed demo answer and accessible chart description", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    await renderLanding();

    expect(screen.getByText("Example", { exact: true }).parentElement).toHaveTextContent("Demo Retail Co. · v2 Example");
    expect(screen.getByText("Which weekday had the highest net sales from July to September 2026?")).toBeInTheDocument();
    expect(screen.getByText("Net sales by weekday (CAD)")).toBeInTheDocument();
    expect(screen.getByText("Saturday · $86.3k")).toBeInTheDocument();
    expect(screen.getByText("tool: group_by_dimension · group: day_of_week · range: 2026-07-01 → 2026-09-30 · rows: 3,385")).toBeInTheDocument();
    expect(screen.queryByText("quality 96%")).not.toBeInTheDocument();
    expect(screen.queryByText("+18% vs avg")).not.toBeInTheDocument();

    const chart = screen.getByRole("img", { name: "Bar chart of net sales by weekday: Saturday is highest at $86.3k." });
    const heights = Array.from(chart.querySelectorAll<HTMLElement>("[style]")).map((bar) => bar.style.height);
    expect(heights).toEqual(["68.6%", "57.9%", "89.2%", "73.3%", "95.4%", "100%", "97.5%"]);
  });
});

describe("landing footer", () => {
  it("shows the portfolio data-use and retention note", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    await renderLanding();

    expect(screen.getByText("This is a portfolio demo, so please don't upload confidential or personal data. Your questions and dataset details are sent to Anthropic's Claude to produce answers. Daily question limits apply, and guest chats and saved insights are deleted after about 48 hours.")).toBeInTheDocument();
  });
});
