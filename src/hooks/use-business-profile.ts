import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { DEMO_UNAVAILABLE_MESSAGE } from "@/lib/guest-session";
import { profileInsert, profileUpdate, type ProfileFields } from "@/lib/business-profile";

export const businessProfileQuery = (userId: string, isGuest = false) => queryOptions({
  queryKey: isGuest ? ["business-profile", userId, "demo"] : ["business-profile", userId],
  enabled: !!userId,
  staleTime: 60_000,
  retry: false,
  queryFn: async () => {
    if (isGuest) {
      const demo = await supabase.from("datasets").select("business_profile_id").eq("is_demo", true).limit(1).maybeSingle();
      if (demo.error || !demo.data?.business_profile_id) throw new Error(DEMO_UNAVAILABLE_MESSAGE);
      const profile = await supabase.from("business_profiles").select("*").eq("id", demo.data.business_profile_id).maybeSingle();
      if (profile.error || !profile.data) throw new Error(DEMO_UNAVAILABLE_MESSAGE);
      return profile.data;
    }
    const { data, error } = await supabase.from("business_profiles").select("*").eq("user_id", userId).maybeSingle();
    if (error) throw new Error("We couldn't load your business profile. Please try again.");
    return data;
  },
});

export function useBusinessProfile(userId: string, isGuest = false) {
  return useSuspenseQuery(businessProfileQuery(userId, isGuest));
}

export function useSaveBusinessProfile(userId: string, profileId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (fields: ProfileFields) => {
      // Revalidate immediately before writing; RLS and database constraints validate server-side.
      const query = profileId
        ? supabase.from("business_profiles").update(profileUpdate(fields)).eq("id", profileId).eq("user_id", userId)
        : supabase.from("business_profiles").insert(profileInsert(fields, userId));
      const { data, error } = await query.select("*").single();
      if (error) throw error;
      if (!data) throw new Error("The save was not confirmed.");
      return data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(businessProfileQuery(userId).queryKey, profile);
    },
  });
}
