import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { profileFields, type BusinessProfile } from "@/lib/business-profile";
import { BusinessProfileForm } from "@/components/business/BusinessProfileForm";
import { BusinessProfilePage } from "@/components/business/BusinessProfilePage";

const api = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn(), update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: api.from } }));
vi.stubGlobal("ResizeObserver", class {
  observe() {} unobserve() {} disconnect() {}
});
const userId = "71b5a74d-8b18-405b-a53f-a3b0366b61a4";
const row: BusinessProfile = { ...profileFields(), business_name: "Maple Retail", id: "profile-id", user_id: userId, created_at: "2026-11-30T12:00:00Z", updated_at: "2026-11-30T12:00:00Z" };
function setup() {
  api.from.mockReturnValue(api); api.insert.mockReturnValue(api); api.update.mockReturnValue(api);
  api.eq.mockReturnValue(api); api.select.mockReturnValue(api);
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe("onboarding and profile form interactions", () => {
  it.each(["onboarding", "edit"])("rejects invalid category drafts before saving in %s", async (mode) => {
    const queryClient = setup(); const done = vi.fn();
    render(<QueryClientProvider client={queryClient}><BusinessProfileForm userId={userId} {...(mode === "edit" ? { profile: row } : {})} onDone={done} /></QueryClientProvider>);
    if (mode === "onboarding") {
      fireEvent.change(screen.getByLabelText("Business name *"), { target: { value: "Maple Retail" } });
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    }
    const input = screen.getByLabelText("Product categories");
    const saveButton = screen.getByRole("button", { name: mode === "edit" ? "Save changes" : "Save profile" });
    for (const draft of [" ", "Clothing,,Shoes", "x".repeat(81)]) {
      fireEvent.change(input, { target: { value: draft } });
      fireEvent.click(saveButton);
      expect(api.insert).not.toHaveBeenCalled();
      expect(api.update).not.toHaveBeenCalled();
    }
    api.single.mockResolvedValue({ data: row, error: null });
    fireEvent.change(input, { target: { value: `  ${"x".repeat(80)}  ` } });
    fireEvent.click(saveButton);
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    const write = mode === "edit" ? api.update : api.insert;
    expect(write.mock.calls[0]?.[0]).toMatchObject({ product_categories: ["x".repeat(80)] });
  });
  it("validates and trims tags when adding them", () => {
    const queryClient = setup();
    render(<QueryClientProvider client={queryClient}><BusinessProfileForm userId={userId} profile={row} onDone={vi.fn()} /></QueryClientProvider>);
    const input = screen.getByLabelText("Product categories");
    for (const draft of ["   ", "x".repeat(81)]) {
      fireEvent.change(input, { target: { value: draft } });
      fireEvent.click(screen.getByRole("button", { name: "Add category" }));
      expect(screen.queryByRole("button", { name: `Remove ${draft.trim()}` })).not.toBeInTheDocument();
      expect(input).toHaveValue(draft);
    }
    fireEvent.change(input, { target: { value: "  Clothing  " } });
    fireEvent.click(screen.getByRole("button", { name: "Add category" }));
    expect(screen.getByRole("button", { name: "Remove Clothing" })).toBeInTheDocument();
    expect(input).toHaveValue("");
  });
  it("requires a name even when skipping optional business details, then inserts just once", async () => {
    const queryClient = setup(); const done = vi.fn();
    render(<QueryClientProvider client={queryClient}><BusinessProfileForm userId={userId} onDone={done} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(screen.getByLabelText("Business name *")).toHaveAttribute("aria-invalid", "true");
    expect(api.insert).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Business name *"), { target: { value: "Maple Retail" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("combobox", { name: "Currency" })).toHaveTextContent("CAD");
    expect(screen.getByRole("combobox", { name: "Number and date format" })).toHaveTextContent("English (Canada)");
    fireEvent.click(screen.getByLabelText("Online"));
    let resolve: (value: { data: BusinessProfile; error: null }) => void = () => {};
    api.single.mockReturnValue(new Promise((r) => { resolve = r; }));
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(done).not.toHaveBeenCalled();
    await waitFor(() => expect(api.insert).toHaveBeenCalledTimes(1));
    expect(api.insert.mock.calls[0]?.[0]).toMatchObject({ business_name: "Maple Retail", sales_channels: ["Online"], currency: "CAD", locale: "en-CA", user_id: userId });
    await act(async () => { resolve({ data: row, error: null }); });
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });
  it("keeps edits after an error and updates the profile view only after a confirmed retry", async () => {
    const queryClient = setup(); queryClient.setQueryData(businessProfileQuery(userId).queryKey, row);
    render(<QueryClientProvider client={queryClient}><BusinessProfilePage userId={userId} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(screen.getByLabelText("Business name *"), { target: { value: "Updated Retail" } });
    api.single.mockResolvedValueOnce({ data: null, error: { code: "42501" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByLabelText("Business name *")).toHaveValue("Updated Retail");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    api.single.mockResolvedValueOnce({ data: { ...row, business_name: "Updated Retail" }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByText("Saved")).toBeInTheDocument());
    expect(screen.getByText("Updated Retail")).toBeInTheDocument();
    expect(api.insert).not.toHaveBeenCalled();
  });
});
