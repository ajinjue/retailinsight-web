import { SavedInsightsContext, useSavedInsights } from "@/hooks/use-insights";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Database, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { DatasetSwitcher } from "@/components/layout/DatasetSwitcher";
import { useActiveDataset } from "@/hooks/use-active-dataset";
import { useAnalystController } from "@/hooks/use-analyst-controller";
import { useQuery } from "@tanstack/react-query";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { useConversation, useMessages } from "@/hooks/use-conversations";
import { useViewer } from "@/hooks/use-is-guest";
import { useApiMe } from "@/hooks/use-api-me";
import { useConversationListVisibility } from "@/hooks/use-conversation-list-visibility";
import { useAnalystAutoScroll } from "@/hooks/use-analyst-auto-scroll";
import { AnswerRatingsContext, useAnswerRatings } from "@/hooks/use-answer-ratings";
import { answerRunIds, latestAnchorDate } from "@/lib/analyst";
import { AnalystHeader } from "./AnalystHeader";
import { ChatTranscript } from "./ChatTranscript";
import { ConversationList } from "./ConversationList";
import { QuestionComposer } from "./QuestionComposer";
import { StarterQuestions } from "./StarterQuestions";
import { AnalystErrorNotice } from "./AnalystErrorNotice";

export function AnalystWorkspace({ conversationId }: { conversationId: string | null }) {
  const { userId, isGuest, ready } = useViewer();
  const { activeDataset, datasets, readyDatasets, loading, error, retry, selectDataset } = useActiveDataset();
  const controller = useAnalystController();
  const [listOpen, setListOpen] = useState(false);
  const id = userId ?? "";
  const listVisibility = useConversationListVisibility(id);
  const profile = useQuery({ ...businessProfileQuery(id), enabled: !!userId });
  const conversation = useConversation(id, conversationId);
  const messages = useMessages(id, conversationId);
  const me = useApiMe(userId ?? undefined);
  const currentDataset = conversation.data?.dataset_id
    ? datasets.find((dataset) => dataset.id === conversation.data?.dataset_id) ?? null
    : activeDataset;
  const run = controller.run && (conversationId ? controller.run.conversationId === conversationId : !controller.run.conversationId)
    ? controller.run : null;
  const savedMessages = messages.data ?? [];
  const messagesPending = conversationId ? messages.isPending : false;
  const messagesFailed = conversationId ? messages.isError : false;
  const anchorDate = latestAnchorDate(savedMessages, run?.answer ?? null);
  const autoScroll = useAnalystAutoScroll(run, savedMessages);
  const liveAnswer = run?.answer ?? null;
  const runIds = useMemo(() => answerRunIds(messages.data ?? [], liveAnswer), [messages.data, liveAnswer]);
  const ratings = useAnswerRatings(runIds);
  const savedInsights = useSavedInsights(id, runIds);

  useEffect(() => {
    if (conversation.data?.dataset_id) selectDataset(conversation.data.dataset_id);
  }, [conversation.data?.dataset_id, selectDataset]);
  useEffect(() => {
    const pending = [...savedMessages].reverse().find((message) => message.role === "user" && message.status === "pending");
    if (conversationId && currentDataset && pending) controller.resumePending(currentDataset.id, conversationId, pending);
  }, [conversationId, currentDataset, savedMessages, controller]);

  if (!ready || loading) return <LoadingState label="Loading the AI Analyst…" />;
  if (error) return <ErrorState message={error.message} onRetry={retry} />;
  if (readyDatasets.length === 0) return <EmptyState icon={Database} title="No ready dataset" message={isGuest ? "The sample dataset is not available yet." : "Upload and prepare a sales dataset before asking questions."} action={!isGuest ? <Button asChild className="bg-teal text-white hover:bg-teal/90"><Link to="/data">Go to Data</Link></Button> : null} />;
  if (conversationId && conversation.isPending) return <LoadingState label="Loading conversation…" />;
  if (conversationId && conversation.isError) return <ErrorState message={conversation.error.message} onRetry={() => void conversation.refetch()} />;
  if (conversationId && !conversation.data) return <EmptyState icon={MessageSquare} title="Conversation not found" message="This conversation may have been removed or belongs to another account." action={<Button asChild variant="outline"><Link to="/analyst">Back to AI Analyst</Link></Button>} />;

  const list = currentDataset ? <ConversationList userId={id} datasetId={currentDataset.id} conversationId={conversationId} onNavigate={() => setListOpen(false)} /> : null;
  const send = (text: string) => { if (currentDataset) controller.send(text, currentDataset.id, conversationId); };
  const empty = savedMessages.length === 0 && !run;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 sm:hidden"><DatasetSwitcher /></div>
      <section aria-label="AI Analyst workspace" className={`grid min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-background ${listVisibility.visible ? "lg:grid-cols-[15rem_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1fr)]"}`}>
        {listVisibility.visible ? <aside className="hidden min-h-0 border-r border-border lg:block">{list}</aside> : null}
        <div className="flex min-h-0 min-w-0 flex-col">
          <AnalystHeader businessName={profile.data?.business_name ?? null} dataset={currentDataset} anchorDate={anchorDate} listVisible={listVisibility.visible} onToggleList={listVisibility.toggle} onOpenConversations={() => setListOpen(true)} />
          <div ref={autoScroll.containerRef} onScroll={autoScroll.onScroll} data-testid="analyst-messages" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            <div className="mx-auto w-full max-w-[900px]">
              {messagesPending ? <LoadingState label="Loading messages…" /> : null}
              {messagesFailed ? <ErrorState message={messages.error?.message ?? "We couldn't load the conversation messages. Please try again."} onRetry={() => void messages.refetch()} /> : null}
              {!messagesPending && !messagesFailed && empty ? <StarterQuestions disabled={controller.sending || !currentDataset} onSelect={send} /> : null}
              {!messagesPending && !messagesFailed && !empty ? <SavedInsightsContext value={savedInsights}><AnswerRatingsContext value={ratings}><ChatTranscript messages={savedMessages} run={run} questionRef={autoScroll.questionRef} answerRef={autoScroll.answerRef} onRetrySaved={(message) => { if (conversationId && currentDataset) controller.retrySaved(currentDataset.id, conversationId, message); }} onOption={send} /></AnswerRatingsContext></SavedInsightsContext> : null}
              {run?.status === "error" ? <div className="mt-4"><AnalystErrorNotice run={run} questionsLimit={me.data?.usage.questions_limit ?? null} onRetry={controller.retry} onTryNow={controller.tryNow} /></div> : null}
            </div>
          </div>
          <QuestionComposer userId={id} draft={controller.draftFor(conversationId)} setDraft={(text) => controller.setDraft(conversationId, text)} sending={controller.sending} disabled={!currentDataset || currentDataset.status !== "ready"} onSend={() => send(controller.draftFor(conversationId))} />
        </div>
      </section>
      <Sheet open={listOpen} onOpenChange={setListOpen}><SheetContent side="left" className="w-80 max-w-[85vw] p-0"><SheetTitle className="sr-only">Conversations</SheetTitle>{list}</SheetContent></Sheet>
    </div>
  );
}
