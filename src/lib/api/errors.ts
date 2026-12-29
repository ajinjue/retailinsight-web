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
    case "guest_not_allowed":
      return { ...base, title: "Not available in the guest demo", message: "Guests can explore the sample dataset. Create a free account to upload, clean and enrich your own data." };
    case "rate_limited":
      return { ...base, title: "Slow down a little", message: e.message };
    case "unauthorized":
      return { ...base, message: "Your session has ended. Please sign in again.", signInAgain: true };
    case "service_unavailable":
      return { ...base, title: "Service temporarily unavailable", message: "We can't reach part of the service right now. Your data is safe. Please try again in a moment." };
    case "internal_error":
      return { ...base, message: "Something went wrong on our side. Please try again.", reference: e.requestId };
    case "network_error":
      return { ...base, message: "We couldn't reach the server. Check your connection and try again." };
    case "export_changed":
      return { ...base, title: "This export is no longer available", message: e.message };
    case "dataset_changed":
      return { ...base, title: "This dataset has changed", message: e.message };
    default:
      return { ...base, message: e.message };
  }
}

export interface AnalystErrorCopy {
  title: string;
  message: string;
  showRetry: boolean;
}

/** Analyst-specific copy; limit and countdown values come from the API. */
export function analystErrorCopy(
  err: unknown,
  questionsLimit: number | null,
  repeatedBusy: boolean,
  seconds: number | null,
): AnalystErrorCopy {
  const e = err instanceof ApiError ? err : new ApiError("internal_error", "Something went wrong. Please try again.", 0);
  const wait = seconds ?? e.retryAfter ?? 0;
  switch (e.code) {
    case "rate_limited":
      return {
        title: "Slow down a little",
        message: (e.retryAfter ?? 0) <= 3600 && wait > 0 ? `${e.message} Retry in ${wait} seconds.` : e.message,
        showRetry: true,
      };
    case "llm_busy":
      return repeatedBusy ? {
        title: "We couldn't get an answer this time",
        message: "The AI analyst is still busy. Please try again in a minute or two. Your question is saved, so you won't need to retype it.",
        showRetry: true,
      } : {
        title: "The AI analyst is busy right now",
        message: `A lot of questions are coming in, so yours couldn't be answered just yet. Your question is saved and your data is unchanged. We'll try again automatically in ${wait} seconds.`,
        showRetry: true,
      };
    case "llm_unavailable":
      return {
        title: "The AI analyst is temporarily unavailable",
        message: "We can't reach the AI service at the moment. You can still browse your data profile. Please try again shortly.",
        showRetry: true,
      };
    case "daily_limit":
      return {
        title: `You've reached today's question limit${questionsLimit == null ? "" : ` (${questionsLimit})`}`,
        message: "This demo limits daily questions to keep it free for everyone. Your limit resets at midnight UTC. Your datasets, profiles and past answers are still available.",
        showRetry: false,
      };
    case "global_limit":
      return {
        title: "The demo is very busy today",
        message: "The demo has reached its daily question limit across all visitors. Please come back tomorrow.",
        showRetry: false,
      };
    case "service_unavailable":
      return { title: "Service temporarily unavailable", message: e.message, showRetry: true };
    case "answer_pending":
      return {
        title: "The answer is taking longer than expected",
        message: "Your question is saved. Please retry to check for its answer without typing it again.",
        showRetry: true,
      };
    case "answer_failed":
      return { title: "This question couldn't be answered", message: "Your question is saved. You can retry it without typing it again.", showRetry: true };
    default: {
      const friendly = friendlyApiError(e);
      return { title: friendly.title, message: friendly.message, showRetry: e.code !== "guest_not_allowed" };
    }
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
  if (err.code === "guest_not_allowed") return { message: friendlyApiError(err).message, retryAfter: null, requestId: err.requestId };
  if (err.code === "network_error") return { message: "We couldn't reach the server. Check your connection and try again.", retryAfter: null, requestId: null };
  return { message: err.message, retryAfter: err.retryAfter, requestId: err.requestId };
}
