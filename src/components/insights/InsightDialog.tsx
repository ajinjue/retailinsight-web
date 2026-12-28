import { GuestForbiddenNotice } from "@/components/states/GuestForbiddenNotice";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface Props { title: string; note: string | null; editing?: boolean; busy: boolean; error: string | null; apiError?: unknown; onClose: () => void; onSave: (title: string, note: string) => void }
export function InsightDialog({ title: initial, note: initialNote, editing = false, busy, error, apiError, onClose, onSave }: Props) {
  const [title, setTitle] = useState(initial.slice(0, 120));
  const [note, setNote] = useState(initialNote ?? "");
  const slow = useSlowFlag(busy);
  const valid = title.trim().length > 0 && title.trim().length <= 120 && note.length <= 1000;
  const changed = title.trim() !== initial || (note.trim() || null) !== initialNote;
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>{editing ? "Edit insight" : "Save as insight"}</DialogTitle><DialogDescription>Keep this answer with a title and an optional note.</DialogDescription></DialogHeader>
    <div className="space-y-2"><Label htmlFor="insight-title">Title</Label><Input id="insight-title" value={title} onChange={e => setTitle(e.target.value)} aria-invalid={!valid} />
      <p className="text-xs text-muted-foreground">Required · up to 120 characters</p></div>
    <div className="space-y-2"><Label htmlFor="insight-note">Note</Label><Textarea id="insight-note" value={note} maxLength={1000} onChange={e => setNote(e.target.value)} aria-describedby="insight-note-count" />
      <p id="insight-note-count" className="text-xs text-muted-foreground">{note.length} / 1,000 characters</p></div>
    {slow ? <p role="status" className="text-sm text-muted-foreground">Waking up the server…</p> : null}
    <GuestForbiddenNotice error={apiError} />
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy || !valid || (editing && !changed)} onClick={() => onSave(title.trim(), note.trim())}>{busy ? "Saving…" : "Save"}</Button></div>
  </DialogContent></Dialog>;
}
