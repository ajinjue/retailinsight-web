import { ApiError } from "./client";

export interface FriendlyError {
  title: string;
  message: string;
  reference: string | null;
  signInAgain: boolean;
}

export function friendlyApiError(err: unknown): FriendlyError {
  const e = err instanceof ApiError ? err : new ApiError("internal_error", "", 0);
  const base = { title: "Something went wrong", reference: null, signInAgain: false };
  switch (e.code) {
    case "unauthorized":
      return { ...base, message: "Your session has ended. Please sign in again.", signInAgain: true };
    case "service_unavailable":
      return { ...base, title: "Service temporarily unavailable", message: "We can't reach part of the service right now. Your data is safe. Please try again in a moment." };
    case "internal_error":
      return { ...base, message: "Something went wrong on our side. Please try again.", reference: e.requestId };
    case "network_error":
      return { ...base, message: "We couldn't reach the server. Check your connection and try again." };
    default:
      return { ...base, message: e.message };
  }
}

export interface ApiErrorDetail {
  message: string;
  retryAfter: number | null;
  requestId: string | null;
}

/** The API's own message, shown exactly; client-side failures get a plain fallback. */
export function apiErrorDetail(err: unknown): ApiErrorDetail {
  if (!(err instanceof ApiError)) return { message: "Something went wrong. Please try again.", retryAfter: null, requestId: null };
  if (err.code === "network_error") return { message: "We couldn't reach the server. Check your connection and try again.", retryAfter: null, requestId: null };
  return { message: err.message, retryAfter: err.retryAfter, requestId: err.requestId };
}
