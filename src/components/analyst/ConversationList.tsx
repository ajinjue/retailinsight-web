import { Link } from "@tanstack/react-router";
import { MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";
import { useConversations } from "@/hooks/use-conversations";
import { useAnalystController } from "@/hooks/use-analyst-controller";

interface Props {
  userId: string;
  datasetId: string;
  conversationId: string | null;
  onNavigate?: () => void;
}

export function ConversationList({ userId, datasetId, conversationId, onNavigate }: Props) {
  const query = useConversations(userId, datasetId);
  const { newConversation, sending } = useAnalystController();
  return (
    <div className="flex h-full min-h-0 flex-col bg-muted/30">
      <div className="border-b border-border p-3"><Button variant="outline" className="w-full justify-start" disabled={sending} onClick={() => { newConversation(); onNavigate?.(); }}><Plus aria-hidden />New conversation</Button></div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {query.isPending ? <LoadingState label="Loading conversations…" /> : null}
        {query.isError ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} /> : null}
        {query.data?.length === 0 ? <div className="px-3 py-8 text-center text-sm text-muted-foreground"><MessageSquare className="mx-auto mb-2 h-5 w-5" aria-hidden /><p>No conversations yet.</p></div> : null}
        {query.data?.length ? <ul className="space-y-1">{query.data.map((conversation) => <li key={conversation.id}>
          <Link to="/analyst/$conversationId" params={{ conversationId: conversation.id }} onClick={onNavigate} aria-current={conversation.id === conversationId ? "page" : undefined} className={`block rounded-md px-3 py-2 text-sm leading-5 ${conversation.id === conversationId ? "bg-teal/10 font-medium text-teal" : "text-foreground hover:bg-muted"}`}><span className="line-clamp-2 break-words">{conversation.title}</span></Link>
        </li>)}</ul> : null}
      </div>
    </div>
  );
}
