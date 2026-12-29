import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";
import { clearEndedGuest, isIntentionalSignOut, SESSION_UNAUTHORIZED_EVENT, isMissingSession, rememberGuest, forgetGuest } from "@/lib/guest-session";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { SIGN_OUT_ERROR } from "@/lib/sign-out";

/** One identity listener owns cache teardown and involuntary session endings. */
export function useSessionLifecycle() {
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let current: User | null = null;
    let known = false;
    let ending = false;
    let active = true;
    let checking = false;
    const track = (user: User | null) => { if (user?.is_anonymous) rememberGuest(); else if (user) forgetGuest(); };
    const inApp = () => !["/", "/sign-in", "/sign-up", "/forgot-password", "/reset-password"].includes(router.state.location.pathname);
    const endSession = () => {
      if (ending || !current || isIntentionalSignOut()) return;
      if (!inApp()) return;
      ending = true;
      const guest = !!current.is_anonymous;
      void (async () => {
        if (guest) {
          await clearEndedGuest(queryClient);
          if (active) await router.navigate({ to: "/", search: { demoEnded: true }, replace: true });
        } else {
          if (active) await router.navigate({ to: "/sign-in", replace: true });
        }
      })().catch(() => { ending = false; if (active) toast.error(SIGN_OUT_ERROR); });
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") { if (!known) { current = session?.user ?? null; track(current); known = true; } return; }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (isIntentionalSignOut()) return;
      const next = session?.user ?? null;
      if (event === "SIGNED_OUT" && current?.is_anonymous && !isIntentionalSignOut() && inApp()) { endSession(); return; }
      if (known && current?.id === next?.id) {
        current = next;
        track(next);
        if (event === "USER_UPDATED") queueMicrotask(() => { if (active) void router.invalidate(); });
        return;
      }
      if (known) { void queryClient.cancelQueries(); queryClient.clear(); }
      if (next?.is_anonymous && current?.id !== next.id) forgetGuest();
      current = next;
      track(next);
      known = true;
      ending = false;
      // Defer work out of Supabase's synchronous auth callback.
      queueMicrotask(() => { if (active) void router.invalidate(); });
    });
    void supabase.auth.getSession().then(({ data: initial }) => {
      if (!known && active) { current = initial.session?.user ?? null; track(current); known = true; }
    });
    const checkUnauthorized = () => {
      if (!current?.is_anonymous || checking || ending) return;
      checking = true;
      const checkedId = current.id;
      void supabase.auth.getUser().then(({ data: checked, error }) => {
        if (active && current?.id === checkedId && current.is_anonymous && ((!error && !checked.user) || isMissingSession(error))) endSession();
      }).catch(() => { /* A failed network check is not proof of expiry. */ }).finally(() => { checking = false; });
    };
    window.addEventListener(SESSION_UNAUTHORIZED_EVENT, checkUnauthorized);
    return () => { active = false;  window.removeEventListener(SESSION_UNAUTHORIZED_EVENT, checkUnauthorized); data.subscription.unsubscribe(); };
  }, [router, queryClient]);
}
