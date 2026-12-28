import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
vi.mock("@/lib/supabase", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/components/layout/TopBar", () => ({ TopBar: ({ businessName }: { businessName: string }) => <div>{businessName}</div> }));
vi.mock("@/components/layout/AppSidebar", () => ({ AppSidebar: () => null }));
vi.mock("@/hooks/use-active-dataset", () => ({ ActiveDatasetProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/hooks/use-analyst-controller", () => ({ AnalystControllerProvider: ({ children }: { children: ReactNode }) => children }));
import { AppLayout } from "@/components/layout/AppLayout";
import { BusinessProfileCard } from "@/components/dashboard/BusinessProfileCard";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { profileFields } from "@/lib/business-profile";
afterEach(cleanup);
async function show(guest: boolean, available = true) {
  const client = new QueryClient();
  client.setQueryData(businessProfileQuery("user", guest).queryKey, guest && available ? { ...profileFields(), id: "demo-profile", business_name: "Demo store", user_id: "demo-owner", created_at: "2026-12-28", updated_at: "2026-12-28" } : null);
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}><AppLayout userId="user" isGuest={guest}><p>Page content</p><BusinessProfileCard userId="user" isGuest={guest} /></AppLayout></QueryClientProvider> });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load(); render(<RouterProvider router={router} />);
}
it("guests see page content and demo business, never the set-up form or profile Edit link", async () => {
  await show(true);
  expect(await screen.findByText("Page content")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Set up your business" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Business name *")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Edit business profile" })).not.toBeInTheDocument();
  expect(screen.getAllByText("Demo store")).toHaveLength(2);
});
it("registered users without an own profile still see onboarding, not demo content", async () => {
  await show(false);
  expect(await screen.findByRole("heading", { name: "Set up your business" })).toBeInTheDocument();
  expect(screen.getByLabelText("Business name *")).toBeInTheDocument();
  expect(screen.queryByText("Page content")).not.toBeInTheDocument();
  expect(screen.queryByText("Demo store")).not.toBeInTheDocument();
});
it("an unavailable guest profile offers Retry and never onboarding", async () => {
  await show(true, false);
  expect(await screen.findByText("The demo isn't available right now. Please try again later.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Business name *")).not.toBeInTheDocument();
});
