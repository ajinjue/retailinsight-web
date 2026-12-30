import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { api, ApiError, type AnalysisStage, type QuestionResponse } from "@/lib/api/client";
import { answerForClientMessage, isStreamInterruption, requestAnswer, type ConversationMessage } from "@/lib/analyst";
import { QUESTION_MAX_LENGTH } from "@/lib/question-limit";
import { messagesQuery } from "@/hooks/use-conversations";

export interface AnalystRun {
  clientId: string;
  text: string;
  datasetId: string;
  conversationId: string | null;
  status: "sending" | "done" | "error";
  answer: QuestionResponse | null;
  error: unknown;
  stage: AnalysisStage | null;
  preserveText: boolean;
  autoRetryUsed: boolean;
  busyRepeated: boolean;
}

interface ControllerValue {
  run: AnalystRun | null;
  draftFor: (conversationId: string | null) => string;
  setDraft: (conversationId: string | null, text: string) => void;
  sending: boolean;
  send: (text: string, datasetId: string, conversationId: string | null) => void;
  retry: () => void;
  tryNow: () => void;
  retrySaved: (datasetId: string, conversationId: string, message: ConversationMessage) => void;
  resumePending: (datasetId: string, conversationId: string, message: ConversationMessage) => void;
  newConversation: () => void;
  forgetConversation: (conversationId: string, wasOpen: boolean) => void;
}

const ControllerContext = createContext<ControllerValue | null>(null);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const preservedErrors = new Set(["daily_limit", "global_limit", "service_unavailable", "rate_limited"]);

export function AnalystControllerProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [run, setRun] = useState<AnalystRun | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftKey = (conversationId: string | null) => conversationId ?? "new";
  const setDraft = useCallback((conversationId: string | null, text: string) => {
    setDrafts((prev) => ({ ...prev, [conversationId ?? "new"]: text }));
  }, []);
  const draftFor = (conversationId: string | null) => drafts[draftKey(conversationId)] ?? "";
  const runRef = useRef<AnalystRun | null>(null);
  const inFlight = useRef(false);
  const polling = useRef(new Set<string>());
  const retryTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const executeRef = useRef<(next: AnalystRun) => Promise<void>>(async () => {});

  const replaceRun = useCallback((next: AnalystRun | null) => {
    runRef.current = next;
    setRun(next);
  }, []);
  const patchRun = useCallback((clientId: string, patch: Partial<AnalystRun>) => {
    const current = runRef.current;
    if (!current || current.clientId !== clientId) return;
    replaceRun({ ...current, ...patch });
  }, [replaceRun]);
  const clearRetryTimer = useCallback((clientId: string) => {
    const timer = retryTimers.current.get(clientId);
    if (timer) clearTimeout(timer);
    retryTimers.current.delete(clientId);
  }, []);

  useEffect(() => {
    for (const timer of retryTimers.current.values()) clearTimeout(timer);
    retryTimers.current.clear();
    polling.current.clear();
    inFlight.current = false;
    replaceRun(null);
    setDrafts({});
  }, [userId, replaceRun]);
  useEffect(() => () => {
    for (const timer of retryTimers.current.values()) clearTimeout(timer);
  }, []);

  const refreshAfterOutcome = useCallback(async (next: AnalystRun) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["conversations", userId] }),
      next.conversationId ? qc.invalidateQueries({ queryKey: ["messages", userId, next.conversationId] }) : Promise.resolve(),
      qc.fetchQuery({ queryKey: ["api-me", userId], queryFn: api.me, retry: false }).catch(() => null),
    ]);
  }, [qc, userId]);

  const complete = useCallback((next: AnalystRun, answer: QuestionResponse) => {
    inFlight.current = false;
    clearRetryTimer(next.clientId);
    patchRun(next.clientId, { status: "done", answer, error: null, stage: null, preserveText: false });
  }, [clearRetryTimer, patchRun]);

  const pollForAnswer = useCallback(async (next: AnalystRun) => {
    if (!userId || !next.conversationId || polling.current.has(next.clientId)) return;
    polling.current.add(next.clientId);
    try {
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const messages = await qc.fetchQuery(messagesQuery(userId, next.conversationId));
        const answer = answerForClientMessage(messages, next.clientId);
        if (answer) { complete(next, answer); return; }
        const saved = messages.find((m) => m.role === "user" && m.client_message_id === next.clientId);
        if (saved?.status === "failed") {
          inFlight.current = false;
          patchRun(next.clientId, { status: "error", error: new ApiError("answer_failed", "Answer failed.", 0), stage: null });
          return;
        }
        if (attempt < 23) await wait(5000);
      }
      inFlight.current = false;
      patchRun(next.clientId, { status: "error", error: new ApiError("answer_pending", "Answer still pending.", 0), stage: null });
    } catch (error) {
      inFlight.current = false;
      patchRun(next.clientId, { status: "error", error, stage: null });
    } finally {
      polling.current.delete(next.clientId);
    }
  }, [complete, patchRun, qc, userId]);

  const execute = useCallback(async (initial: AnalystRun) => {
    if (inFlight.current) return;
    inFlight.current = true;
    clearRetryTimer(initial.clientId);
    let next = { ...initial, status: "sending" as const, error: null, stage: null, preserveText: false };
    replaceRun(next);
    try {
      if (!next.conversationId) {
        const conversation = await api.createConversation({ dataset_id: next.datasetId, title: next.text.slice(0, 200) });
        next = { ...next, conversationId: conversation.id };
        replaceRun(next);
        navigate({ to: "/analyst/$conversationId", params: { conversationId: conversation.id } });
      }
      const conversationId = next.conversationId;
      if (!conversationId) throw new ApiError("internal_error", "The conversation was not created.", 0);
      const answer = await requestAnswer(
        conversationId,
        { client_message_id: next.clientId, content: next.text },
        (stage) => patchRun(next.clientId, { stage }),
      );
      complete(next, answer);
    } catch (error) {
      if (isStreamInterruption(error)) {
        await wait(3000);
        await pollForAnswer(next);
      } else if (error instanceof ApiError && error.code === "question_in_progress") {
        await pollForAnswer(next);
      } else if (error instanceof ApiError && error.code === "llm_busy" && !next.autoRetryUsed) {
        inFlight.current = false;
        patchRun(next.clientId, { status: "error", error, autoRetryUsed: true, busyRepeated: false });
        const current = runRef.current;
        if (current) {
          const timer = setTimeout(() => void executeRef.current(current), Math.max(0, error.retryAfter ?? 0) * 1000);
          retryTimers.current.set(next.clientId, timer);
        }
      } else {
        inFlight.current = false;
        const preserve = error instanceof ApiError && preservedErrors.has(error.code);
        patchRun(next.clientId, {
          status: "error",
          error,
          preserveText: preserve,
          busyRepeated: error instanceof ApiError && error.code === "llm_busy" && next.autoRetryUsed,
        });
        if (preserve) setDraft(next.conversationId, next.text);
      }
    } finally {
      await refreshAfterOutcome(next);
    }
  }, [clearRetryTimer, complete, navigate, patchRun, pollForAnswer, refreshAfterOutcome, replaceRun]);
  executeRef.current = execute;

  const send = (text: string, datasetId: string, conversationId: string | null) => {
    if (!text.trim() || text.length > QUESTION_MAX_LENGTH || inFlight.current) return;
    const current = runRef.current;
    if (current?.preserveText && current.text === text) { void execute(current); return; }
    const next: AnalystRun = {
      clientId: crypto.randomUUID(), text, datasetId, conversationId, status: "sending", answer: null,
      error: null, stage: null, preserveText: false, autoRetryUsed: false, busyRepeated: false,
    };
    setDraft(conversationId, "");
    void execute(next);
  };

  const retry = () => {
    const current = runRef.current;
    if (current && !inFlight.current) void execute(current);
  };
  const tryNow = () => {
    const current = runRef.current;
    if (current && !inFlight.current) { clearRetryTimer(current.clientId); void execute(current); }
  };
  const retrySaved = (datasetId: string, conversationId: string, message: ConversationMessage) => {
    if (!message.client_message_id || inFlight.current) return;
    void execute({
      clientId: message.client_message_id, text: message.content, datasetId, conversationId, status: "sending",
      answer: null, error: null, stage: null, preserveText: false, autoRetryUsed: false, busyRepeated: false,
    });
  };
  const resumePending = (datasetId: string, conversationId: string, message: ConversationMessage) => {
    if (!userId || !message.client_message_id || inFlight.current || runRef.current?.clientId === message.client_message_id) return;
    const next: AnalystRun = {
      clientId: message.client_message_id, text: message.content, datasetId, conversationId, status: "sending",
      answer: null, error: null, stage: null, preserveText: false, autoRetryUsed: false, busyRepeated: false,
    };
    replaceRun(next);
    inFlight.current = true;
    void pollForAnswer(next).finally(() => refreshAfterOutcome(next));
  };
  const newConversation = () => {
    if (inFlight.current) return;
    clearRetryTimer(runRef.current?.clientId ?? "");
    replaceRun(null);
    navigate({ to: "/analyst" });
  };

  const forgetConversation = (conversationId: string, wasOpen: boolean) => {
    const current = runRef.current;
    if (current?.conversationId === conversationId || wasOpen) {
      if (current) clearRetryTimer(current.clientId);
      if (!inFlight.current) replaceRun(null);
    }
    setDraft(conversationId, "");
    if (wasOpen) { navigate({ to: "/analyst" }); }
  };

  const value: ControllerValue = {
    run, draftFor, setDraft, sending: run?.status === "sending", send, retry, tryNow, retrySaved, resumePending, newConversation, forgetConversation,
  };
  return <ControllerContext.Provider value={value}>{children}</ControllerContext.Provider>;
}

export function useAnalystController() {
  const value = useContext(ControllerContext);
  if (!value) throw new Error("useAnalystController must be used inside AnalystControllerProvider");
  return value;
}
