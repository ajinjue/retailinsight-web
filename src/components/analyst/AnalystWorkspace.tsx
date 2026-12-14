import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Database, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { PageHeader } from "@/components/states/PageHeader";
import { DatasetSwitcher } from "@/components/layout/DatasetSwitcher";
import { useActiveDataset } from "@/hooks/use-active-dataset";
import { useAnalystController } from "@/hooks/use-analyst-controller";
import { useQuery } from "@tanstack/react-query";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { useConversation, useMessages } from "@/hooks/use-conversations";
import { useViewer } from "@/hooks/use-is-guest";
import { useApiMe } from "@/hooks/use-api-me";
import { latestAnchorDate } from "@/lib/analyst";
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
    <>
      <PageHeader title="AI Analyst" description="Ask questions about your sales data." />
      <div className="mb-3 sm:hidden"><DatasetSwitcher /></div>
      <section aria-label="AI Analyst workspace" className="grid h-[calc(100dvh-15rem)] min-h-[32rem] overflow-hidden rounded-lg border border-border bg-background lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden min-h-0 border-r border-border lg:block">{list}</aside>
        <div className="flex min-h-0 min-w-0 flex-col">
          <AnalystHeader businessName={profile.data?.business_name ?? null} dataset={currentDataset} anchorDate={anchorDate} onOpenConversations={() => setListOpen(true)} />
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
            {messagesPending ? <LoadingState label="Loading messages…" /> : null}
            {messagesFailed ? <ErrorState message={messages.error?.message ?? "We couldn't load the conversation messages. Please try again."} onRetry={() => void messages.refetch()} /> : null}
            {!messagesPending && !messagesFailed && empty ? <StarterQuestions disabled={controller.sending || !currentDataset} onSelect={send} /> : null}
            {!messagesPending && !messagesFailed && !empty ? <ChatTranscript messages={savedMessages} run={run} onRetrySaved={(message) => { if (conversationId && currentDataset) controller.retrySaved(currentDataset.id, conversationId, message); }} onOption={send} /> : null}
            {run?.status === "error" ? <div className="mt-4"><AnalystErrorNotice run={run} questionsLimit={me.data?.usage.questions_limit ?? null} onRetry={controller.retry} onTryNow={controller.tryNow} /></div> : null}
          </div>
          <QuestionComposer userId={id} draft={controller.draft} setDraft={controller.setDraft} sending={controller.sending} disabled={!currentDataset || currentDataset.status !== "ready"} onSend={() => send(controller.draft)} />
        </div>
      </section>
      <Sheet open={listOpen} onOpenChange={setListOpen}><SheetContent side="left" className="w-80 max-w-[85vw] p-0"><SheetTitle className="sr-only">Conversations</SheetTitle>{list}</SheetContent></Sheet>
    </>
  );
}
