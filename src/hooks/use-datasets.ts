import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api/client";

export interface DatasetListItem {
  id: string;
  name: string;
  status: string;
  created_at: string;
  is_demo: boolean;
  user_id: string;
  current_version_id?: string | null;
  version: { version_no: number; row_count: number | null; column_count: number | null; status: string } | null;
}

const SELECT =
  "id, name, status, created_at, is_demo, user_id, current_version_id, current_version:dataset_versions!datasets_current_version_fk(version_no, row_count, column_count, status)";

function toItem(row: Record<string, unknown>): DatasetListItem {
  const v = row["current_version"];
  const version = (Array.isArray(v) ? v[0] : v) ?? null;
  return { ...(row as unknown as DatasetListItem), version: version as DatasetListItem["version"] };
}

export const datasetsQuery = () => queryOptions({
  queryKey: ["datasets"],
  retry: false,
  queryFn: async () => {
    const { data, error } = await supabase.from("datasets").select(SELECT).order("created_at", { ascending: false });
    if (error) throw new Error("We couldn't load your datasets. Please try again.");
    const items = (data as unknown as Record<string, unknown>[]).map(toItem);
    return [...items.filter((d) => d.is_demo), ...items.filter((d) => !d.is_demo)];
  },
});

/** The user's own datasets; the shared demo dataset never counts as one. */
export const ownDatasets = (datasets: DatasetListItem[], userId: string) =>
  datasets.filter((dataset) => !dataset.is_demo && dataset.user_id === userId);

export const useDatasets = () => useQuery(datasetsQuery());

export function useDatasetRow(datasetId: string) {
  return useQuery({
    queryKey: ["datasets", datasetId],
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("datasets").select(SELECT).eq("id", datasetId).maybeSingle();
      if (error) throw new Error("We couldn't load this dataset. Please try again.");
      return data ? toItem(data as unknown as Record<string, unknown>) : null;
    },
  });
}

export function useDatasetVersions(datasetId: string, enabled = true) {
  return useQuery({
    queryKey: ["dataset-versions", datasetId],
    enabled: enabled && !!datasetId,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dataset_versions")
        .select("id, version_no, kind, status, row_count, column_count, created_at")
        .eq("dataset_id", datasetId)
        .order("version_no", { ascending: false });
      if (error) throw new Error("We couldn't load the versions. Please try again.");
      return data;
    },
  });
}

export function useDeleteDataset() {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: (id: string) => api.deleteDataset(id),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ["datasets"] }), qc.invalidateQueries({ queryKey: ["insights"] })]),
  });
}
