import type { QuestionResponse, UpdateInsightRequest } from "@/lib/api/client";
import { isQuestionResponse } from "@/lib/analyst";

export interface InsightItem {
  id: string; title: string; note: string | null; pinned: boolean; created_at: string;
  dataset_id: string | null; analysis_run_id: string | null;
  conversation_id: string | null; message_id: string | null; headline: string | null; version_id: string | null;
}
export interface InsightDetail extends InsightItem { answer_json: unknown }
export function insightChanges(title: string, note: string, current: { title: string; note: string | null }): UpdateInsightRequest {
  const changes: UpdateInsightRequest = {};
  if (title.trim() !== current.title) changes.title = title.trim();
  if ((note.trim() || null) !== current.note) changes.note = note.trim() || null;
  return changes;
}
export function readableInsight(value: unknown): QuestionResponse | null {
  if (!isQuestionResponse(value) || value.kind !== "answer" || !value.answer ||
      typeof value.answer.headline !== "string" || !Array.isArray(value.answer.details) || !Array.isArray(value.answer.caveats)) return null;
  return value;
}
export function savedDate(date: string, locale = "en-CA") {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(date));
}
export function insightCountText(kind: "conversation" | "dataset", count: number | null): string | null {
  if (count === null) return kind === "conversation" ? "Saved insights will stay on your Insights page." : null;
  if (!count) return null;
  return kind === "conversation" ? `Its ${count} saved insight${count === 1 ? "" : "s"} will stay on your Insights page.`
    : `This includes ${count} saved insight${count === 1 ? "" : "s"}.`;
}
