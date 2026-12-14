import { useCallback, useEffect, useRef } from "react";
import { savedAnswer, type ConversationMessage } from "@/lib/analyst";
import type { AnalystRun } from "@/hooks/use-analyst-controller";

export function useAnalystAutoScroll(run: AnalystRun | null, messages: ConversationMessage[]) {
  const containerRef = useRef<HTMLDivElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);
  const automaticPosition = useRef<number | null>(null);
  const lastQuestion = useRef<string | null>(null);
  const lastAnswer = useRef<string | null>(null);
  const previousStatus = useRef<AnalystRun["status"] | null>(null);
  const runId = run?.clientId ?? null;
  const status = run?.status ?? null;
  const answerId = run?.answer?.message_id ?? null;
  const questionSaved = run ? messages.some((message) => message.role === "user" && message.client_message_id === run.clientId) : false;
  const answerSaved = run?.answer ? messages.some((message) => savedAnswer(message)?.message_id === run.answer?.message_id) : false;

  useEffect(() => {
    const started = status === "sending" && previousStatus.current !== "sending";
    previousStatus.current = status;
    if (!runId || status !== "sending" || (!started && lastQuestion.current === runId)) return;
    const container = containerRef.current;
    if (!container || !questionRef.current) return;
    lastQuestion.current = runId;
    lastAnswer.current = null;
    userScrolledUp.current = false;
    container.scrollTo({ top: container.scrollHeight, behavior: "auto" });
    automaticPosition.current = container.scrollTop;
  }, [runId, status, questionSaved]);

  useEffect(() => {
    if (!answerId || lastAnswer.current === answerId) return;
    const container = containerRef.current;
    const answer = answerRef.current;
    if (!container || !answer) return;
    lastAnswer.current = answerId;
    if (userScrolledUp.current) return;
    const top = answer.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top: Math.max(0, top - 12), behavior: "auto" });
    automaticPosition.current = container.scrollTop;
  }, [answerId, answerSaved]);

  const onScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    if (automaticPosition.current !== null && Math.abs(container.scrollTop - automaticPosition.current) < 2) return;
    automaticPosition.current = null;
    userScrolledUp.current = container.scrollHeight - container.scrollTop - container.clientHeight > 96;
  }, []);

  return { containerRef, questionRef, answerRef, onScroll };
}
