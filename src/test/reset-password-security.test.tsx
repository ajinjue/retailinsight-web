import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ updateUser: vi.fn(), navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate, Link: () => null }));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: {
  updateUser: mocks.updateUser,
  getSession: async () => ({ data: { session: {} } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
} } }));
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);
describe("password reset error privacy", () => {
  it.each([
    ["weak_password", "Choose a stronger password with at least 8 characters, including uppercase and lowercase letters, a number and a symbol."],
    ["same_password", "Choose a new password that is different from your old password."],
    ["unexpected", "Something went wrong. Please try again."],
  ])("shows friendly reset wording for %s", async (code, message) => {
    mocks.updateUser.mockResolvedValue({ error: { code, message: "Raw private error details" } });
    render(<ResetPasswordForm />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Save new password" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "LongPassword123!" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message!);
    expect(screen.queryByText("Raw private error details")).not.toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "LongPassword123!" });
  });
  it("shows the generic message if updating the password throws", async () => {
    mocks.updateUser.mockRejectedValue(new Error("Raw private error details"));
    render(<ResetPasswordForm />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Save new password" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "LongPassword123!" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save new password" })));
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong. Please try again.");
    expect(screen.getByRole("button", { name: "Save new password" })).toBeEnabled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});