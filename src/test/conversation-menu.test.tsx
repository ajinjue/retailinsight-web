import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { api, ApiError } from "@/lib/api/client";
import { titleToSave } from "@/hooks/use-conversation-actions";

const mocks = vi.hoisted(() => ({
  run: null as null | { status: string; conversationId: string | null },
  forget: vi.fn(),
  navigated: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => <a href="#c" onClick={(e) => { e.preventDefault(); mocks.navigated(); onClick?.(); }}>{children}</a>,
}));
vi.mock("@/hooks/use-analyst-controller", () => ({
  useAnalystController: () => ({ run: mocks.run, forgetConversation: mocks.forget }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
import { ConversationRow } from "@/components/analyst/ConversationRow";

const conversation = { id: "c1", dataset_id: "d1", title: "Monthly sales", created_at: "", updated_at: "" };

function setup(active = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><ul><ConversationRow conversation={conversation} userId="u" datasetId="d1" active={active} /></ul></QueryClientProvider>);
  return client;
}
function openMenu() {
  const trigger = screen.getByRole("button", { name: "Options for Monthly sales" });
  fireEvent.keyDown(trigger, { key: "Enter" });
}
async function choose(name: string) {
  openMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name }));
}

beforeEach(() => { mocks.run = null; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); mocks.forget.mockReset(); mocks.navigated.mockReset(); });

describe("conversation menu", () => {
  it("opens without opening the conversation", async () => {
    setup();
    openMenu();
    expect(await screen.findByRole("menuitem", { name: "Rename" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeTruthy();
    expect(mocks.navigated).not.toHaveBeenCalled();
  });

  it("saves a rename exactly once with the trimmed title", async () => {
    const spy = vi.spyOn(api, "renameConversation").mockResolvedValue({} as never);
    setup();
    await choose("Rename");
    const field = await screen.findByRole("textbox", { name: "Conversation title" });
    fireEvent.change(field, { target: { value: "  Q3 review  " } });
    fireEvent.keyDown(field, { key: "Enter" });
    fireEvent.blur(field);
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(spy).toHaveBeenCalledWith("c1", "Q3 review");
  });

  it("cancels on Escape without calling the API", async () => {
    const spy = vi.spyOn(api, "renameConversation");
    setup();
    await choose("Rename");
    const field = await screen.findByRole("textbox", { name: "Conversation title" });
    fireEvent.change(field, { target: { value: "Something else" } });
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Monthly sales")).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not call the API for an unchanged or empty title", async () => {
    expect(titleToSave(" Monthly sales ", "Monthly sales")).toBeNull();
    expect(titleToSave("   ", "Monthly sales")).toBeNull();
    expect(titleToSave("x".repeat(201), "Monthly sales")).toBeNull();
    const spy = vi.spyOn(api, "renameConversation");
    setup();
    await choose("Rename");
    fireEvent.keyDown(await screen.findByRole("textbox", { name: "Conversation title" }), { key: "Enter" });
    expect(spy).not.toHaveBeenCalled();
  });

  it("asks before deleting", async () => {
    const spy = vi.spyOn(api, "deleteConversation").mockResolvedValue(undefined);
    setup();
    await choose("Delete");
    expect(await screen.findByRole("alertdialog", { name: "Delete conversation?" })).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(spy).not.toHaveBeenCalled();
  });

  it("deleting the open conversation goes back to /analyst", async () => {
    vi.spyOn(api, "deleteConversation").mockResolvedValue(undefined);
    const client = setup(true);
    const remove = vi.spyOn(client, "removeQueries");
    await choose("Delete");
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.forget).toHaveBeenCalledWith("c1", true));
    expect(remove).toHaveBeenCalledWith({ queryKey: ["messages", "u", "c1"] });
  });

  it("treats a 404 as already deleted", async () => {
    vi.spyOn(api, "deleteConversation").mockRejectedValue(new ApiError("not_found", "Not found", 404));
    setup();
    await choose("Delete");
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.forget).toHaveBeenCalledWith("c1", false));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("keeps the dialog open with a message when delete fails", async () => {
    vi.spyOn(api, "deleteConversation").mockRejectedValue(new ApiError("network_error", "x", 0));
    setup();
    await choose("Delete");
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(mocks.forget).not.toHaveBeenCalled();
  });

  it("disables Delete but not Rename while a question is being answered", async () => {
    mocks.run = { status: "sending", conversationId: "c1" };
    setup();
    openMenu();
    const del = await screen.findByRole("menuitem", { name: "Delete" });
    expect(del.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("menuitem", { name: "Rename" }).getAttribute("aria-disabled")).toBeNull();
    await act(async () => undefined);
  });
});
