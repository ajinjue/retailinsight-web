export const RATE_LIMIT_MESSAGE = "We've sent too many emails in the last hour. Please wait a few minutes and try again.";
export const GENERIC_AUTH_MESSAGE = "Something went wrong. Please try again.";
export const UNCONFIRMED_MESSAGE = "Your email is not confirmed yet. Open the confirmation link we sent you, then sign in.";
export const INVALID_CREDENTIALS_MESSAGE = "Incorrect email or password.";

type AuthErrorLike = { message?: string | undefined; code?: string | undefined; status?: number | undefined };

export function isRateLimited(err: AuthErrorLike): boolean {
  return err.status === 429 || err.code === "over_email_send_rate_limit" || /rate limit/i.test(err.message ?? "");
}

export function friendlyAuthError(err: AuthErrorLike, context: "sign-in" | "sign-up" | "forgot-password" | "reset-password"): string {
  if (context === "reset-password") {
    if (err.code === "weak_password" || /weak password|password.*(?:too weak|at least|should contain)/i.test(err.message ?? "")) return "Choose a stronger password with at least 8 characters, including uppercase and lowercase letters, a number and a symbol.";
    if (err.code === "same_password" || /(?:same.*password|password.*(?:same|different from))/i.test(err.message ?? "")) return "Choose a new password that is different from your old password.";
    return GENERIC_AUTH_MESSAGE;
  }
  if (isRateLimited(err)) return RATE_LIMIT_MESSAGE;
  if (context === "sign-in") {
    if (err.code === "email_not_confirmed" || /not confirmed/i.test(err.message ?? "")) return UNCONFIRMED_MESSAGE;
    if (err.code === "invalid_credentials" || /invalid login credentials/i.test(err.message ?? "")) return INVALID_CREDENTIALS_MESSAGE;
  }
  return GENERIC_AUTH_MESSAGE;
}
