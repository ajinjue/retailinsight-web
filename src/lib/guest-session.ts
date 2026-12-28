import { supabase } from "@/lib/supabase";
import type { QueryClient } from "@tanstack/react-query";

export const DEMO_ENDED_MESSAGE = "Your demo session has ended and its data was deleted. Start a new demo to continue.";
export const DEMO_UNAVAILABLE_MESSAGE = "The demo isn't available right now. Please try again later.";
export const SESSION_UNAUTHORIZED_EVENT = "retailinsight:session-unauthorized";
let intentionalSignOut = false;
export function setIntentionalSignOut(value: boolean) { intentionalSignOut = value; }
export function isIntentionalSignOut() { return intentionalSignOut; }

export function isMissingSession(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const detail = error as { code?: string; name?: string };
  return detail.name === "AuthSessionMissingError" || ["user_not_found", "session_not_found", "refresh_token_not_found"].includes(detail.code ?? "");
}

const guestClearances = new WeakMap<QueryClient, Promise<void>>();
export function clearEndedGuest(queryClient: QueryClient): Promise<void> {
  const existing = guestClearances.get(queryClient);
  if (existing) return existing;
  const pending = (async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut({ scope: "local" });
  })().finally(() => guestClearances.delete(queryClient));
  guestClearances.set(queryClient, pending);
  return pending;
}

export async function startDemo(): Promise<"/analyst" | "/dashboard"> {
  const { data, error } = await supabase.auth.getUser();
  if (error && !isMissingSession(error)) throw error;
  if (data.user && !error) return data.user.is_anonymous ? "/analyst" : "/dashboard";
  const cleared = await supabase.auth.signOut({ scope: "local" });
  if (cleared.error) throw cleared.error;
  const created = await supabase.auth.signInAnonymously();
  if (created.error) throw created.error;
  if (!created.data.user) throw new Error("Demo session was not confirmed.");
  return "/analyst";
}

export function demoErrorMessage(error: unknown): string {
  return error && typeof error === "object" && "status" in error && error.status === 429
    ? "Many people are trying the demo right now. Please wait a few minutes and try again."
    : "We couldn't start the demo. Please try again.";
}
