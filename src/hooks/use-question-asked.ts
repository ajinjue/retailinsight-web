import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/** Whether the user has ever had a question processed. Run records remain after a conversation is deleted. */
export const questionAskedQuery = (userId: string) => queryOptions({
  queryKey: ["question-asked", userId],
  enabled: !!userId,
  retry: false,
  queryFn: async () => {
    const { data, error } = await supabase.from("analysis_runs").select("id").eq("user_id", userId).limit(1);
    if (error) throw new Error("We couldn't check your progress. Please try again.");
    return data.length > 0;
  },
});
