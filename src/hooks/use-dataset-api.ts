import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ColumnUpdate, type ProfileResponse } from "@/lib/api/client";

export const useDatasetProfile = (id: string) =>
  useQuery({ queryKey: ["dataset-profile", id], queryFn: () => api.datasetProfile(id), retry: false });

export const useDatasetPreview = (id: string) =>
  useQuery({ queryKey: ["dataset-preview", id], queryFn: () => api.datasetPreview(id), retry: false });

export function useSaveColumns(id: string) {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (columns: ColumnUpdate[]) => api.updateColumns(id, { columns }),
    onSuccess: (res) => {
      qc.setQueryData<ProfileResponse>(["dataset-profile", id], (old) => (old ? { ...old, columns: res.columns } : old));
    },
  });
}
