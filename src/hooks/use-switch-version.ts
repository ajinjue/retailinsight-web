import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError, type SwitchVersionRequest } from "@/lib/api/client";
import { prepareMutationKey, useReloadDataset } from "./use-prepare";

export interface VersionSwitch {
  request: SwitchVersionRequest;
  chosenNo: number;
  keptNo: number;
}

export function useSwitchVersion(datasetId: string) {
  const qc = useQueryClient();
  const reload = useReloadDataset(datasetId);
  return useMutation({
    mutationKey: prepareMutationKey(datasetId),
    retry: false,
    mutationFn: ({ request }: VersionSwitch) => api.switchVersion(datasetId, request),
    onSuccess: async (profile, { chosenNo, keptNo }) => {
      qc.setQueryData(["dataset-profile", datasetId], profile);
      await qc.invalidateQueries({ queryKey: ["prepare-suggestions", datasetId], refetchType: "none" });
      // Await all active refreshes before releasing the shared preparation lock.
      await Promise.all([
        ["datasets"], ["dataset-versions", datasetId], ["dataset-preview", datasetId], ["insights"],
      ].map(queryKey => qc.invalidateQueries({ queryKey })));
      toast.success(`Version ${chosenNo} is now current. Version ${keptNo} is kept.`);
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.code === "dataset_changed") await reload.all();
    },
  });
}