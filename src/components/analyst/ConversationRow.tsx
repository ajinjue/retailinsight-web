import { apiErrorToast } from "@/lib/api-error-toast";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { friendlyApiError } from "@/lib/api/errors";
import type { ConversationItem } from "@/lib/analyst";
import { CONVERSATION_TITLE_MAX, titleToSave, useConversationActions } from "@/hooks/use-conversation-actions";
import { useAnalystController } from "@/hooks/use-analyst-controller";
import { DeleteConversationDialog } from "./DeleteConversationDialog";

interface Props {
  conversation: ConversationItem;
  userId: string;
  datasetId: string;
  active: boolean;
  onNavigate?: (() => void) | undefined;
}

export function ConversationRow({ conversation, userId, datasetId, active, onNavigate }: Props) {
  const { rename, remove } = useConversationActions(userId, datasetId);
  const { run } = useAnalystController();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(conversation.title);
  const [shownTitle, setShownTitle] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const finished = useRef(false);
  const startEditing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const answering = run?.status === "sending" && run.conversationId === conversation.id;
  const title = shownTitle ?? conversation.title;

  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select(); } }, [editing]);

  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    const next = save ? titleToSave(draft, conversation.title) : null;
    if (!next) return;
    setShownTitle(next);
    rename.mutate({ id: conversation.id, title: next }, {
      onSettled: () => setShownTitle(null),
      onError: (error) => apiErrorToast(error, `We couldn't rename this conversation. ${friendlyApiError(error).message}`),
    });
  };

  const confirmDelete = () => {
    setDeleteError(null);
    remove.mutate({ id: conversation.id, wasOpen: active }, {
      onSuccess: () => setConfirmOpen(false),
      onError: (error) => setDeleteError(`We couldn't delete this conversation. ${friendlyApiError(error).message}`),
    });
  };

  const rowColour = active ? "bg-teal/10 font-medium text-teal" : "text-foreground hover:bg-muted";
  return (
    <li className={`group grid grid-cols-[minmax(0,1fr)_auto] items-start rounded-md ${rowColour}`}>
      {editing ? (
        <input
          ref={input}
          aria-label="Conversation title"
          value={draft}
          maxLength={CONVERSATION_TITLE_MAX}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); finish(true); }
            if (event.key === "Escape") { event.preventDefault(); finish(false); }
          }}
          className="m-1 min-w-0 rounded border border-input bg-background px-2 py-1 text-sm text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : (
        <Link to="/analyst/$conversationId" params={{ conversationId: conversation.id }} onClick={onNavigate} aria-current={active ? "page" : undefined} className="block min-w-0 px-3 py-2 text-sm leading-5">
          <span className="line-clamp-2 break-words">{title}</span>
        </Link>
      )}
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          aria-label={`Options for ${title}`}
          className={`m-1 shrink-0 rounded p-1.5 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100 ${active ? "opacity-100" : "opacity-0"}`}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => { if (startEditing.current) { event.preventDefault(); startEditing.current = false; setEditing(true); } }}
        >
          <DropdownMenuItem onSelect={() => { finished.current = false; setDraft(title); startEditing.current = true; }}>
            <Pencil aria-hidden />Rename
          </DropdownMenuItem>
          <DropdownMenuItem disabled={answering} className="text-destructive focus:text-destructive" onSelect={() => { setDeleteError(null); setConfirmOpen(true); }}>
            <Trash2 aria-hidden />Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteConversationDialog conversationId={conversation.id} open={confirmOpen} title={title} deleting={remove.isPending} error={deleteError} apiError={remove.error} onOpenChange={setConfirmOpen} onConfirm={confirmDelete} />
    </li>
  );
}
