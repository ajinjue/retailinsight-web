import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type LandingSession = "checking" | "signed-out" | "signed-in";

/**
 * Reads the stored Supabase session after hydration only, so a public page never
 * renders "Sign in" on the server and "Go to dashboard" on the client. While the
 * read is in flight the caller renders nothing in that spot.
 */
export function useLandingSession(): LandingSession {
  const [session, setSession] = useState<LandingSession>("checking");

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      setSession(user && !user.is_anonymous ? "signed-in" : "signed-out");
    });
    return () => {
      active = false;
    };
  }, []);

  return session;
}
