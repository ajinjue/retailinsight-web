import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api/client";
import { useAnalystController } from "@/hooks/use-analyst-controller";

export const CONVERSATION_TITLE_MAX = 200;

/** Trimmed title to save, or null when nothing should be sent. */
export function titleToSave(draft: string, current: string): string | null {
  const title = draft.trim();
  if (!title || title.length > CONVERSATION_TITLE_MAX || title === current) return null;
  return title;
}

export function useConversationActions(userId: string, datasetId: string) {
  const qc = useQueryClient();
  const { forgetConversation } = useAnalystController();
  const refreshList = () => qc.invalidateQueries({ queryKey: ["conversations", userId, datasetId] });

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => api.renameConversation(id, title),
    onSuccess: async (_data, { id }) => {
      await Promise.all([refreshList(), qc.invalidateQueries({ queryKey: ["conversation", userId, id] })]);
    },
  });

  const remove = useMutation({
    mutationFn: async ({ id }: { id: string; wasOpen: boolean }) => {
      try {
        await api.deleteConversation(id);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    onSuccess: async (_data, { id, wasOpen }) => {
      // Leave the open route before removing its queries; the row may unmount here.
      forgetConversation(id, wasOpen);
      qc.removeQueries({ queryKey: ["conversation", userId, id] });
      qc.removeQueries({ queryKey: ["messages", userId, id] });
      await Promise.all([refreshList(), qc.invalidateQueries({ queryKey: ["insights", userId] })]);
    },
  });

  return { rename, remove };
}
