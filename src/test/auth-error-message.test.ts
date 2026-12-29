import { describe, expect, it } from "vitest";
import { friendlyAuthError, RATE_LIMIT_MESSAGE, GENERIC_AUTH_MESSAGE, UNCONFIRMED_MESSAGE, INVALID_CREDENTIALS_MESSAGE } from "@/components/auth/auth-error-message";

describe("friendlyAuthError", () => {
  it("explains weak passwords during password reset", () => {
    expect(friendlyAuthError({ code: "weak_password", message: "private details" }, "reset-password")).toBe("Choose a stronger password with at least 8 characters, including uppercase and lowercase letters, a number and a symbol.");
  });
  it("explains reusing the old password during password reset", () => {
    expect(friendlyAuthError({ code: "same_password", message: "private details" }, "reset-password")).toBe("Choose a new password that is different from your old password.");
  });
  it("uses the generic message for all other reset errors, including 429", () => {
    expect(friendlyAuthError({ message: "private details", status: 500 }, "reset-password")).toBe(GENERIC_AUTH_MESSAGE);
    expect(friendlyAuthError({ status: 429 }, "reset-password")).toBe(GENERIC_AUTH_MESSAGE);
  });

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
