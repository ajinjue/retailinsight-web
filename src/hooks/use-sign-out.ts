import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { setIntentionalSignOut } from "@/lib/guest-session";
import { supabase } from "@/lib/supabase";
import { verifiedSignOut, SIGN_OUT_ERROR } from "@/lib/sign-out";
import { toast } from "sonner";

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    setIntentionalSignOut(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await queryClient.cancelQueries();
      await verifiedSignOut();
      queryClient.clear();
      await navigate({ to: data.session?.user.is_anonymous ? "/" : "/sign-in", replace: true });
    } catch {
      toast.error(SIGN_OUT_ERROR);
    } finally { setIntentionalSignOut(false); }
  };
}
