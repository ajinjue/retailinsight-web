import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ reads: [] as { table: string; key?: string; value?: unknown }[], demo: true, profile: true }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: (table: string) => {
  const read: { table: string; key?: string; value?: unknown } = { table }; db.reads.push(read);
  const chain = { select: () => chain, eq: (key: string, value: unknown) => { read.key = key; read.value = value; return chain; }, limit: () => chain,
    maybeSingle: async () => ({ error: null, data: table === "datasets" ? db.demo ? { business_profile_id: "demo-profile" } : null
      : read.key === "id" && db.profile ? { id: "demo-profile", business_name: "Sample shop", sales_channels: [], product_categories: [], locale: "fr-CA", currency: "CAD" } : null }) };
  return chain;
} } }));
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { BusinessProfilePage } from "@/components/business/BusinessProfilePage";
afterEach(() => { cleanup(); db.reads = []; db.demo = true; db.profile = true; });
describe("guest profile reads", () => {
  it("loads the demo profile using the dataset link and never the guest's own row", async () => {
    const client = new QueryClient();
    const profile = await client.fetchQuery(businessProfileQuery("guest", true));
    expect(profile).toMatchObject({ business_name: "Sample shop", locale: "fr-CA", currency: "CAD" });
    expect(db.reads).toEqual([{ table: "datasets", key: "is_demo", value: true }, { table: "business_profiles", key: "id", value: "demo-profile" }]);
  });
  it("keeps registered reads scoped to the user's own row and never uses the demo", async () => {
    expect(await new QueryClient().fetchQuery(businessProfileQuery("registered"))).toBeNull();
    expect(db.reads).toEqual([{ table: "business_profiles", key: "user_id", value: "registered" }]);
  });
  it.each(["dataset", "profile"])("reports unavailable demo %s without returning a missing own profile", async (missing) => {
    if (missing === "dataset") db.demo = false; else db.profile = false;
    await expect(new QueryClient().fetchQuery(businessProfileQuery("guest", true))).rejects.toThrow("The demo isn't available right now. Please try again later.");
  });
  it("shows read-only guest summary without Edit profile or onboarding", async () => {
    render(<QueryClientProvider client={new QueryClient()}><Suspense><BusinessProfilePage userId="guest" isGuest /></Suspense></QueryClientProvider>);
    expect(await screen.findByText("Sample shop")).toBeInTheDocument();
    expect(screen.getByText("This is the sample business used in the demo. It can't be changed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit profile" })).not.toBeInTheDocument();
    expect(screen.queryByText("Set up your business")).not.toBeInTheDocument();
  });
});
