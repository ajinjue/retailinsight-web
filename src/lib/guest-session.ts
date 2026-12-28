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
    forgetGuest();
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
  if (data.user && !error) { if (data.user.is_anonymous) rememberGuest(); else forgetGuest(); return data.user.is_anonymous ? "/analyst" : "/dashboard"; }
  forgetGuest();
  const cleared = await supabase.auth.signOut({ scope: "local" });
  if (cleared.error) throw cleared.error;
  const created = await supabase.auth.signInAnonymously();
  if (created.error) throw created.error;
  if (!created.data.user) throw new Error("Demo session was not confirmed.");
  rememberGuest();
  return "/analyst";
}

export function demoErrorMessage(error: unknown): string {
  return error && typeof error === "object" && "status" in error && error.status === 429
    ? "Many people are trying the demo right now. Please wait a few minutes and try again."
    : "We couldn't start the demo. Please try again.";
}

// A non-identifying token survives Supabase removing an expired session.
export const GUEST_MARKER_KEY = "retailinsight:guest-session";
export function guestMarker(): string | null {
  try { return window.localStorage.getItem(GUEST_MARKER_KEY); } catch { return null; }
}
export function rememberGuest(): void {
  try { if (!guestMarker()) window.localStorage.setItem(GUEST_MARKER_KEY, crypto.randomUUID()); } catch { /* Storage is optional. */ }
}
export function forgetGuest(): void {
  try { window.localStorage.removeItem(GUEST_MARKER_KEY); } catch { /* Storage is optional. */ }
}
export function guestPreference(name: string): boolean {
  try { const marker = guestMarker(); return !!marker && window.localStorage.getItem(`retailinsight:guest-${name}`) === marker; } catch { return false; }
}
export function setGuestPreference(name: string): void {
  try { const marker = guestMarker(); if (marker) window.localStorage.setItem(`retailinsight:guest-${name}`, marker); } catch { /* Storage is optional. */ }
}
