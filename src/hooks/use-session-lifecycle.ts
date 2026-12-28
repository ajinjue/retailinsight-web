import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";
import { clearEndedGuest, isIntentionalSignOut, SESSION_UNAUTHORIZED_EVENT } from "@/lib/guest-session";
import type { User } from "@supabase/supabase-js";

/** One identity listener owns cache teardown and involuntary session endings. */
export function useSessionLifecycle() {
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let current: User | null = null;
    let known = false;
    let ending = false;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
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
          timer = setTimeout(() => {
            if (active) void router.navigate({ to: "/sign-in", replace: true });
          }, 2000);
        }
      })();
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") { if (!known) { current = session?.user ?? null; known = true; } return; }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      const next = session?.user ?? null;
      if (event === "SIGNED_OUT" && current?.is_anonymous && !isIntentionalSignOut() && inApp()) { endSession(); return; }
      if (known && current?.id === next?.id) {
        if (event === "USER_UPDATED") queueMicrotask(() => { if (active) void router.invalidate(); });
        return;
      }
      if (known) { void queryClient.cancelQueries(); queryClient.clear(); }
      clearTimeout(timer);
      current = next;
      known = true;
      ending = false;
      // Defer work out of Supabase's synchronous auth callback.
      queueMicrotask(() => { if (active) void router.invalidate(); });
    });
    void supabase.auth.getSession().then(({ data: initial }) => {
      if (!known && active) { current = initial.session?.user ?? null; known = true; }
    });
    window.addEventListener(SESSION_UNAUTHORIZED_EVENT, endSession);
    return () => { active = false; clearTimeout(timer); window.removeEventListener(SESSION_UNAUTHORIZED_EVENT, endSession); data.subscription.unsubscribe(); };
  }, [router, queryClient]);
}
