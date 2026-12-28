import { GuestForbiddenNotice } from "@/components/states/GuestForbiddenNotice";
import { useInsightCount } from "@/hooks/use-insight-count";
import { insightCountText } from "@/lib/insights";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  conversationId?: string;
  title: string;
  deleting: boolean;
  error: string | null;
  apiError?: unknown;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function DeleteConversationDialog({ open, conversationId = "", title, deleting, error, apiError, onOpenChange, onConfirm }: Props) {
  const count = useInsightCount("conversation", conversationId, open);
  const notice = insightCountText("conversation", count.isError ? null : count.data ?? 0);
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!deleting) onOpenChange(next); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
          <AlertDialogDescription className="break-words">
            This permanently deletes "{title}" with its questions, answers and ratings. This can't be undone. {notice}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <GuestForbiddenNotice error={apiError} />
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={deleting} onClick={onConfirm}>{deleting ? "Deleting…" : "Delete"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
