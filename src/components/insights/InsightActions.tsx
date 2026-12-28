import { GuestForbiddenNotice } from "@/components/states/GuestForbiddenNotice";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { useInsightActions } from "@/hooks/use-insight-actions";
import { insightChanges, type InsightItem } from "@/lib/insights";
import { friendlyApiError } from "@/lib/api/errors";
import { ApiError } from "@/lib/api/client";
import { InsightDialog } from "./InsightDialog";
export function InsightActions({ item, userId, onGone }: { item: InsightItem; userId: string; onGone: () => void }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { edit, remove } = useInsightActions(userId, item.id, onGone);
  const slow = useSlowFlag(edit.isPending || remove.isPending);
  const missing = (error: unknown) => error instanceof ApiError && error.status === 404;
  const error = edit.error && !missing(edit.error) ? friendlyApiError(edit.error).message : null;
  return <>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" disabled={edit.isPending || remove.isPending} onClick={() => { edit.reset(); edit.mutate({ pinned: !item.pinned }); }}>{item.pinned ? "Unpin" : "Pin"}</Button>
      <Button variant="outline" size="sm" onClick={() => { edit.reset(); setEditing(true); }}>Edit</Button>
      <Button variant="outline" size="sm" onClick={() => { remove.reset(); setDeleting(true); }}>Delete</Button>
    </div>
    {slow && !editing && !deleting ? <p role="status" className="mt-2 text-sm text-muted-foreground">Waking up the server…</p> : null}
    {!editing ? <GuestForbiddenNotice error={edit.error} /> : null}
    {error && !editing ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    {editing ? <InsightDialog title={item.title} note={item.note} editing busy={edit.isPending} error={error} apiError={edit.error} onClose={() => setEditing(false)} onSave={(title, note) => edit.mutate(insightChanges(title, note, item), { onSuccess: () => setEditing(false) })} /> : null}
    <AlertDialog open={deleting} onOpenChange={open => { if (!remove.isPending) setDeleting(open); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Delete this insight?</AlertDialogTitle><AlertDialogDescription>Delete this insight? This can't be undone.{item.analysis_run_id !== null ? " The answer stays in its conversation." : ""}</AlertDialogDescription></AlertDialogHeader>
      {slow ? <p role="status" className="text-sm text-muted-foreground">Waking up the server…</p> : null}
      <GuestForbiddenNotice error={remove.error} />
      {remove.error && !missing(remove.error) ? <p role="alert" className="text-sm text-destructive">{friendlyApiError(remove.error).message}</p> : null}
      <AlertDialogFooter><AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>{remove.isPending ? "Deleting…" : "Delete"}</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </>;
}
