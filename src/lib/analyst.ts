import { ApiError, api, type AnalysisStage, type AskRequest, type QuestionResponse } from "@/lib/api/client";

export interface ConversationItem {
  id: string;
  dataset_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  role: string;
  content: string;
  status: string;
  created_at: string;
  client_message_id: string | null;
  analysis_run_id: string | null;
  answer_json: unknown;
}

export const STARTER_QUESTIONS = [
  "What are my total sales?",
  "Top 10 products by revenue",
  "Show weekly sales over time",
  "Compare this month with last month",
  "Which day of the week sells best?",
  "Are there unusual sales days?",
  "What is our profit margin?",
];

export const STAGES: { id: AnalysisStage; label: string }[] = [
  { id: "understanding", label: "Understanding your question…" },
  { id: "choosing", label: "Choosing the analysis…" },
  { id: "validating", label: "Checking the columns…" },
  { id: "calculating", label: "Calculating…" },
  { id: "explaining", label: "Writing the explanation…" },
  { id: "checking", label: "Checking the numbers…" },
];

export function isQuestionResponse(value: unknown): value is QuestionResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<QuestionResponse>;
  return candidate.schema_version === 1 && ["answer", "clarification", "unsupported"].includes(candidate.kind ?? "");
}

export function savedAnswer(message: ConversationMessage): QuestionResponse | null {
  return message.role === "assistant" && isQuestionResponse(message.answer_json) ? message.answer_json : null;
}

export function answerForClientMessage(messages: ConversationMessage[], clientId: string): QuestionResponse | null {
  const question = messages.find((m) => m.role === "user" && m.client_message_id === clientId);
  const runId = question?.analysis_run_id;
  if (!runId) return null;
  for (const message of messages) {
    if (message.role !== "assistant" || message.analysis_run_id !== runId) continue;
    const answer = savedAnswer(message);
    if (answer) return answer;
  }
  return null;
}

export function latestAnchorDate(messages: ConversationMessage[], liveAnswer: QuestionResponse | null): string | null {
  for (const message of [...messages].reverse()) {
    const date = savedAnswer(message)?.result?.anchor_date;
    if (date) return date;
  }
  return liveAnswer?.result?.anchor_date ?? null;
}

/** Streaming first; a connection failure before any response uses the same id and text once. */
export async function requestAnswer(
  conversationId: string,
  request: AskRequest,
  onStage: (stage: AnalysisStage) => void,
): Promise<QuestionResponse> {
  try {
    return await api.askQuestionStream(conversationId, request, onStage);
  } catch (error) {
    if (error instanceof ApiError && error.code === "network_error") {
      return api.askQuestion(conversationId, request);
    }
    throw error;
  }
}

export function isStreamInterruption(error: unknown): boolean {
  return error instanceof ApiError && error.code === "stream_interrupted";
}

/** Run ids of every shown answer of kind "answer", saved or live, without duplicates. */
export function answerRunIds(messages: ConversationMessage[], liveAnswer: QuestionResponse | null): string[] {
  const ids = new Set<string>();
  for (const answer of [...messages.map(savedAnswer), liveAnswer]) {
    if (answer?.kind === "answer" && answer.analysis_run_id) ids.add(answer.analysis_run_id);
  }
  return [...ids];
}
