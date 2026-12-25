import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useViewer } from "@/hooks/use-is-guest";
export function useInsightCount(kind: "conversation" | "dataset", id: string, open: boolean) {
  const { userId } = useViewer();
  return useQuery({ queryKey: ["insights", userId, "count", kind, id], enabled: open && !!userId && !!id, staleTime: 0, retry: false,
    queryFn: async () => {
      let query = supabase.from("saved_insights").select("id", { count: "exact", head: true }).eq("user_id", userId!);
      query = kind === "conversation" ? query.eq("answer_json->>conversation_id", id).not("analysis_run_id", "is", null) : query.eq("dataset_id", id);
      const { count, error } = await query;
      if (error) throw new Error("Couldn't count saved insights.");
      return count ?? 0;
    },
  });
}
