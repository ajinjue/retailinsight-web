import { useMemo } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type PrepareRequest, type ProfileResponse } from "@/lib/api/client";

const suggestionsPrefix = (datasetId: string) => ["prepare-suggestions", datasetId];
const profileKey = (datasetId: string) => ["dataset-profile", datasetId];

/** Suggested cleaning steps for one version. Never refetched in the background: the API runs one prepare request per user at a time. */
export function usePrepareSuggestions(datasetId: string, versionId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["prepare-suggestions", datasetId, versionId],
    queryFn: () => api.prepareSuggestions(datasetId),
    enabled: enabled && !!versionId,
    retry: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useReloadDataset(datasetId: string) {
  const qc = useQueryClient();
  return useMemo(() => {
    const others = () => {
      for (const queryKey of [["dataset-preview", datasetId], ["dataset-versions", datasetId], ["datasets"]]) void qc.invalidateQueries({ queryKey });
    };
    return {
      others,
      suggestions: () => void qc.invalidateQueries({ queryKey: suggestionsPrefix(datasetId) }),
      /** Reloads the profile first: a new version brings its own suggestions, so they are not requested twice. */
      all: async () => {
        const before = qc.getQueryData<ProfileResponse>(profileKey(datasetId))?.version_id;
        others();
        await qc.invalidateQueries({ queryKey: profileKey(datasetId) });
        const after = qc.getQueryData<ProfileResponse>(profileKey(datasetId))?.version_id;
        await qc.invalidateQueries({ queryKey: suggestionsPrefix(datasetId), refetchType: after === before ? "active" : "none" });
      },
    };
  }, [qc, datasetId]);
}

export const prepareMutationKey = (datasetId: string) => ["prepare-request", datasetId];

/** Both preparation tabs share the API's one-request-at-a-time limit. */
export const usePrepareBusy = (datasetId: string) => useIsMutating({ mutationKey: prepareMutationKey(datasetId) }) > 0;

export const usePreparePreview = (datasetId: string) =>
  useMutation({ mutationKey: prepareMutationKey(datasetId), retry: false, mutationFn: (request: PrepareRequest) => api.preparePreview(datasetId, request) });

export function usePrepareApply(datasetId: string) {
  const qc = useQueryClient();
  const reload = useReloadDataset(datasetId);
  return useMutation({
    mutationKey: prepareMutationKey(datasetId),
    retry: false,
    mutationFn: (request: PrepareRequest) => api.prepareApply(datasetId, request),
    onSuccess: (res) => {
      // The response is the new version's profile, so the page, badge and quality report update at once.
      qc.setQueryData<ProfileResponse>(profileKey(datasetId), {
        dataset_id: res.dataset_id, version_id: res.version_id, version_no: res.version_no, columns: res.columns, profile: res.profile,
      });
      void qc.invalidateQueries({ queryKey: suggestionsPrefix(datasetId), refetchType: "none" });
      reload.others();
    },
  });
}
