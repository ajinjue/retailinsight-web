import { describe, expect, it } from "vitest";
import { friendlyAuthError, RATE_LIMIT_MESSAGE, GENERIC_AUTH_MESSAGE, UNCONFIRMED_MESSAGE, INVALID_CREDENTIALS_MESSAGE } from "@/components/auth/auth-error-message";

describe("friendlyAuthError", () => {
  it("maps email rate limit text to the rate-limit message", () => {
    expect(friendlyAuthError({ message: "email rate limit exceeded" }, "sign-up")).toBe(RATE_LIMIT_MESSAGE);
  });
  it("maps any 429 to the rate-limit message", () => {
    expect(friendlyAuthError({ message: "x", status: 429 }, "forgot-password")).toBe(RATE_LIMIT_MESSAGE);
  });
  it("keeps the email-not-confirmed message on sign-in", () => {
    expect(friendlyAuthError({ message: "Email not confirmed", code: "email_not_confirmed", status: 400 }, "sign-in")).toBe(UNCONFIRMED_MESSAGE);
  });
  it("keeps the incorrect credentials message on sign-in", () => {
    expect(friendlyAuthError({ message: "Invalid login credentials", code: "invalid_credentials", status: 400 }, "sign-in")).toBe(INVALID_CREDENTIALS_MESSAGE);
  });
  it("hides unexpected errors behind a generic message", () => {
    expect(friendlyAuthError({ message: "Database error saving new user", status: 500 }, "sign-up")).toBe(GENERIC_AUTH_MESSAGE);
    expect(friendlyAuthError({ message: "weird", status: 500 }, "sign-in")).toBe(GENERIC_AUTH_MESSAGE);
  });
});
