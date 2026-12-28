import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { setIntentionalSignOut, forgetGuest } from "@/lib/guest-session";
import { supabase } from "@/lib/supabase";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    const { data } = await supabase.auth.getSession();
    setIntentionalSignOut(true);
    forgetGuest();
    try {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: data.session?.user.is_anonymous ? "/" : "/sign-in", replace: true });
    } finally { setIntentionalSignOut(false); }
  };
}
