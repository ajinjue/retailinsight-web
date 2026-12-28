import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useViewer } from "@/hooks/use-is-guest";
import { api, ApiError } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { InsightDialog } from "./InsightDialog";
export function SaveInsightDialog({ runId, headline, onClose, onSaved }: { runId: string; headline: string; onClose: () => void; onSaved: (id: string) => void }) {
  const { userId } = useViewer();
  const qc = useQueryClient();
  const save = useMutation({ mutationFn: ({ title, note }: { title: string; note: string }) => api.createInsight({ analysis_run_id: runId, title, note: note || null }),
    onSuccess: ({ insight, status }) => {
      toast.success(status === 200 ? "Already in your Insights." : "Saved to Insights.");
      onSaved(insight.id);
      void qc.invalidateQueries({ queryKey: ["insights", userId] });
    },
  });
  const error = save.error ? save.error instanceof ApiError && save.error.status === 404 ? "This answer can no longer be saved." : friendlyApiError(save.error).message : null;
  return <InsightDialog title={headline} note={null} busy={save.isPending} error={error} apiError={save.error} onClose={onClose} onSave={(title, note) => save.mutate({ title, note })} />;
}
