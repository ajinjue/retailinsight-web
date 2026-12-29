import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const state = vi.hoisted(() => ({ guest: true, session: true, me: vi.fn(), signOut: vi.fn(), signUp: vi.fn() }));
vi.mock("@/hooks/use-is-guest", () => ({ useViewer: () => ({ userId: "guest", isGuest: state.guest, ready: true }) }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: state.session ? { user: { is_anonymous: state.guest } } : null } }),
  signOut: state.signOut, signUp: state.signUp,
} } }));
vi.mock("@/lib/api/client", async (original) => {
  const actual = await original<typeof import("@/lib/api/client")>();
  return { ...actual, api: { ...actual.api, me: state.me } };
});
import { GuestBanner } from "@/components/layout/GuestBanner";
import { LeaveDemoButton } from "@/components/layout/LeaveDemoButton";
import { ApiErrorNotice } from "@/components/data/ApiErrorNotice";
import { QuestionComposer } from "@/components/analyst/QuestionComposer";
import { StarterQuestions } from "@/components/analyst/StarterQuestions";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { ApiError } from "@/lib/api/client";
import { rememberGuest } from "@/lib/guest-session";
import { BackendConnectionCard } from "@/components/settings/BackendConnectionCard";

beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); rememberGuest(); state.guest = true; state.session = true; state.me.mockResolvedValue({ is_anonymous: true, usage: { questions_used: 2, questions_limit: 7, uploads_used: 0, uploads_limit: 0 } }); state.signOut.mockImplementation(async () => { state.session = false; return { error: null }; }); state.signUp.mockResolvedValue({ error: null }); });
afterEach(cleanup);
async function show(content: ReactNode, setup?: (client: QueryClient) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); setup?.(client);
  const root = createRootRoute({ component: () => <QueryClientProvider client={client}>{content}</QueryClientProvider>, notFoundComponent: () => null });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load(); render(<RouterProvider router={router} />); return { client, router };
}
it("banner takes its question limit from the API", async () => {
  await show(<GuestBanner userId="guest" isGuest />);
  expect(await screen.findByText(/you have 7 questions a day/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/sign-up");
});
it.each(["pending", "error"])("banner uses fallback when API is %s", async kind => {
  if (kind === "pending") state.me.mockReturnValue(new Promise(() => {})); else state.me.mockRejectedValue(new Error("offline"));
  await show(<GuestBanner userId="guest" isGuest />);
  expect(await screen.findByText(/a limited number of questions a day/)).toBeInTheDocument();
});
it("dismissal survives remount but a new guest sees the banner", async () => {
  await show(<GuestBanner userId="guest" isGuest />);
  fireEvent.click(await screen.findByRole("button", { name: "Dismiss demo notice" }));
  expect(screen.queryByRole("complementary", { name: "Guest demo notice" })).not.toBeInTheDocument();
  cleanup(); await show(<GuestBanner userId="guest" isGuest />);
  expect(screen.queryByRole("complementary", { name: "Guest demo notice" })).not.toBeInTheDocument();
  cleanup(); localStorage.removeItem("retailinsight:guest-session"); rememberGuest();
  await show(<GuestBanner userId="new-guest" isGuest />);
  expect(await screen.findByRole("complementary", { name: "Guest demo notice" })).toBeInTheDocument();
});
it("registered users never see the banner or trigger its API read", async () => {
  await show(<GuestBanner userId="registered" isGuest={false} />);
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument(); expect(state.me).not.toHaveBeenCalled();
});
it("Leave demo requires confirmation and Stay keeps the session", async () => {
  await show(<LeaveDemoButton />); fireEvent.click(await screen.findByRole("button", { name: "Leave demo" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText("You won't be able to open these chats and saved insights again.")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Stay" }));
  expect(state.signOut).not.toHaveBeenCalled(); expect(localStorage.getItem("retailinsight:guest-session")).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Leave demo" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Leave demo" }));
  await waitFor(() => expect(state.signOut).toHaveBeenCalledOnce());
  await waitFor(() => expect(localStorage.getItem("retailinsight:guest-session")).toBeNull());
});
it("guest_not_allowed gets friendly title, copy and account link", async () => {
  await show(<ApiErrorNotice error={new ApiError("guest_not_allowed", "raw backend message", 403)} />);
  expect(await screen.findByText("Not available in the guest demo")).toBeInTheDocument();
  expect(screen.getByText("Guests can explore the sample dataset. Create a free account to upload, clean and enrich your own data.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", "/sign-up");
});
it.each([[true, "daily_limit", true], [false, "daily_limit", false], [true, "global_limit", false]] as const)("limit link: guest %s, code %s", async (guest, code, link) => {
  state.guest = guest; await show(<ApiErrorNotice error={new ApiError(code, "Present limit message", 429)} />);
  expect(await screen.findByText("Present limit message")).toBeInTheDocument();
  expect(!!screen.queryByRole("link", { name: "Create a free account" })).toBe(link);
});
it("exhausted usage disables Send and starter buttons, retaining the draft", async () => {
  state.me.mockResolvedValue({ usage: { questions_used: 7, questions_limit: 7 } }); const send = vi.fn();
  function Entry() {
    return <><StarterQuestions disabled onSelect={send} /><QuestionComposer userId="guest" draft="Saved draft" setDraft={() => {}} sending={false} disabled={false} onSend={send} /></>;
  }
  await show(<Entry />);
  expect(await screen.findByText("You've reached today's question limit (7)")).toBeInTheDocument();
  screen.getAllByRole("button").forEach(button => expect(button).toBeDisabled());
  expect(screen.getByLabelText("Ask a question about your sales data")).toHaveValue("Saved draft");
  fireEvent.keyDown(screen.getByLabelText("Ask a question about your sales data"), { key: "Enter" }); expect(send).not.toHaveBeenCalled();
});
it.each([true, false])("sign-up note is guest-only (%s) and all confirmations mention expiry", async guest => {
  state.guest = guest; await show(<SignUpForm />);
  expect(!!screen.queryByText(/Your demo chats and saved insights stay/)).toBe(guest);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "owner@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "not-a-real-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText(/Please confirm soon, because the link expires/)).toBeInTheDocument();
  expect(!!screen.queryByRole("link", { name: "Back to the demo" })).toBe(guest);
  expect(state.signUp).toHaveBeenCalledOnce();
});
it("Settings retains registered unauthorized redirect after two seconds", async () => {
  state.guest = false; state.me.mockRejectedValue(new ApiError("unauthorized", "session", 401));
  const { router } = await show(<BackendConnectionCard userId="registered" />);
  expect(await screen.findByText("Your session has ended. Please sign in again.")).toBeInTheDocument();
  await waitFor(() => expect(router.state.location.pathname).toBe("/sign-in"), { timeout: 3000 });
});
