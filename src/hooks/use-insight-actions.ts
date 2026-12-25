import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError, type UpdateInsightRequest } from "@/lib/api/client";

export function useInsightActions(userId: string, id: string, onGone: () => void) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["insights", userId] });
  const missing = (error: unknown) => {
    if (!(error instanceof ApiError && error.status === 404)) return;
    qc.setQueriesData<{ pages: Array<Array<{ id: string }>>; pageParams: unknown[] }>({ queryKey: ["insights", userId, "list"] }, old => old ? { ...old, pages: old.pages.map(page => page.filter(row => row.id !== id)) } : old);
    qc.setQueryData(["insights", userId, "detail", id], null);
    toast.error("This insight no longer exists.");
    onGone();
    void refresh();
  };
  const edit = useMutation({ mutationFn: (changes: UpdateInsightRequest) => api.updateInsight(id, changes), onSuccess: refresh, onError: missing });
  const remove = useMutation({ mutationFn: () => api.deleteInsight(id), onSuccess: async () => { await refresh(); onGone(); }, onError: missing });
  return { edit, remove };
}
