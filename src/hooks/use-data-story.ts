import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { INSIGHTS_SELECT, insightQuery } from "@/hooks/use-insights";
import type { InsightItem } from "@/lib/insights";

export interface StoryInsight extends InsightItem {
  result_status: string | null;
  tool_name: string | null;
  chart_type: string | null;
}
export const STORY_SELECT = `${INSIGHTS_SELECT}, result_status:answer_json->result->>status, tool_name:answer_json->result->>tool_name, chart_type:answer_json->result->chart_spec->>type`;
export const dataStoryQuery = (userId: string, datasetId: string) => queryOptions({
  queryKey: ["insights", userId, "story", datasetId, "list"], enabled: !!userId && !!datasetId, retry: false,
  queryFn: async (): Promise<StoryInsight[]> => {
    const { data, error } = await supabase.from("saved_insights").select(STORY_SELECT)
      .eq("user_id", userId).eq("dataset_id", datasetId)
      .order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(20);
    if (error) throw new Error("We couldn't load your data story. Please try again.");
    return data as unknown as StoryInsight[];
  },
});
const STORY_CHART_TYPES = ["line", "bar", "donut", "scatter"];
export function isOtherStoryInsight(item: StoryInsight) {
  return item.chart_type !== "kpi" && !STORY_CHART_TYPES.includes(item.chart_type ?? "");
}
/** Keep the light query's pinned/newest priority. Never reorder result rows or combine values. */
export function chooseStoryInsights(items: StoryInsight[]) {
  const successful = items.filter(item => item.result_status === "ok");
  return [...successful.filter(item => item.chart_type === "kpi").slice(0, 4),
    ...successful.filter(item => STORY_CHART_TYPES.includes(item.chart_type ?? "")).slice(0, 4),
    ...successful.filter(isOtherStoryInsight).slice(0, 4)];
}
export function storyPart(item: StoryInsight) {
  if (isOtherStoryInsight(item)) return "Other saved answers";
  if (item.tool_name === "outlier_check" || item.tool_name === "correlation_check") return "Worth a closer look";
  if (item.chart_type === "kpi") return "Key numbers";
  if (item.chart_type === "line" || item.tool_name === "compare_periods") return "What changed over time";
  return "What drives the results";
}
/** Reuse the single-insight reader, with a dataset-scoped story cache key. */
export const storyInsightQuery = (userId: string, datasetId: string, id: string) => ({
  ...insightQuery(userId, id), queryKey: ["insights", userId, "story", datasetId, "detail", id],
});
export const storyVersionsQuery = (userId: string, datasetId: string) => queryOptions({
  queryKey: ["insights", userId, "story", datasetId, "versions"], enabled: !!userId && !!datasetId, retry: false,
  queryFn: async () => {
    const [versions, dataset] = await Promise.all([
      supabase.from("dataset_versions").select("id, version_no").eq("dataset_id", datasetId),
      supabase.from("datasets").select("current_version_id").eq("id", datasetId).maybeSingle(),
    ]);
    if (versions.error || dataset.error) throw new Error("We couldn't load dataset versions. Please try again.");
    return { versions: versions.data ?? [], currentVersionId: dataset.data?.current_version_id ?? null };
  },
});