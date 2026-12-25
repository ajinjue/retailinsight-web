import { createContext, useMemo } from "react";
import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { InsightDetail, InsightItem } from "@/lib/insights";

export const INSIGHTS_SELECT = "id, title, note, pinned, created_at, dataset_id, analysis_run_id, conversation_id:answer_json->>conversation_id, message_id:answer_json->>message_id, headline:answer_json->answer->>headline, version_id:answer_json->result->>dataset_version_id";
export const insightQuery = (userId: string, id: string) => queryOptions({
  queryKey: ["insights", userId, "detail", id], retry: false,
  queryFn: async (): Promise<InsightDetail | null> => {
    const { data, error } = await supabase.from("saved_insights").select(`${INSIGHTS_SELECT}, answer_json`).eq("user_id", userId).eq("id", id).maybeSingle();
    if (error) throw new Error("We couldn't load this insight. Please try again.");
    return data as unknown as InsightDetail | null;
  },
});
/** One light page of insights, pinned first and then newest; never the whole saved answer. */
async function readInsights(userId: string, from: number, to: number): Promise<InsightItem[]> {
  const { data, error } = await supabase.from("saved_insights").select(INSIGHTS_SELECT).eq("user_id", userId)
    .order("pinned", { ascending: false }).order("created_at", { ascending: false }).range(from, to);
  if (error) throw new Error("We couldn't load your insights. Please try again.");
  return data as unknown as InsightItem[];
}
export const insightsQuery = (userId: string) => infiniteQueryOptions({ queryKey: ["insights", userId, "list"], enabled: !!userId, retry: false, initialPageParam: 0,
    queryFn: ({ pageParam }) => readInsights(userId, pageParam, pageParam + 19),
    getNextPageParam: (last, pages) => last.length === 20 ? pages.length * 20 : undefined,
});
export const recentInsightsQuery = (userId: string) => queryOptions({
  queryKey: ["insights", userId, "recent"], retry: false,
  queryFn: () => readInsights(userId, 0, 4),
});
export function useInsights(userId: string) { return useInfiniteQuery(insightsQuery(userId)); }
export const SavedInsightsContext = createContext<ReadonlyMap<string, string>>(new Map());
export function useSavedInsights(userId: string, runIds: string[]) {
  const ids = [...new Set(runIds)].sort();
  const query = useQuery({ queryKey: ["insights", userId, "saved", ...ids], enabled: !!userId && ids.length > 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("saved_insights").select("id, analysis_run_id").eq("user_id", userId).in("analysis_run_id", ids);
      if (error) throw new Error("We couldn't check saved answers. Please try again.");
      return data;
    },
  });
  return useMemo(() => new Map((query.data ?? []).flatMap(row => row.analysis_run_id ? [[row.analysis_run_id, row.id] as const] : [])), [query.data]);
}
export function useInsightNames(userId: string, datasetIds: string[], versionId: string | null = null) {
  const ids = [...new Set(datasetIds)].sort();
  const datasets = useQuery({ queryKey: ["insights", userId, "names", ...ids], enabled: !!userId && ids.length > 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("datasets").select("id, name").in("id", ids);
      if (error) throw new Error("We couldn't load dataset names. Please try again.");
      return data;
    },
  });
  const version = useQuery({ queryKey: ["insights", userId, "version", versionId], enabled: !!userId && !!versionId, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("dataset_versions").select("version_no").eq("id", versionId!).maybeSingle();
      if (error) throw new Error("We couldn't load the version. Please try again.");
      return data;
    },
  });
  return { datasets, version };
}
