import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { COMMENT_MAX_LENGTH, commentLength } from "@/hooks/use-answer-rating";

interface Props {
  initial: string;
  hasComment: boolean;
  busy: boolean;
  onSave: (text: string) => void;
  onRemove: () => void;
  onCancel: () => void;
}

export function AnswerCommentForm({ initial, hasComment, busy, onSave, onRemove, onCancel }: Props) {
  const [text, setText] = useState(initial);
  const counterId = useId();
  const count = commentLength(text);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy && count <= COMMENT_MAX_LENGTH) onSave(text);
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea rows={3} maxLength={COMMENT_MAX_LENGTH} value={text} disabled={busy} autoFocus aria-label="Comment" aria-describedby={counterId}
        placeholder="What was good or missing? (optional)" onChange={(event) => setText(event.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy || count > COMMENT_MAX_LENGTH} className="bg-teal text-white hover:bg-teal/90">Save</Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>Cancel</Button>
        {hasComment ? <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>Remove comment</Button> : null}
        <span id={counterId} className={`ml-auto text-xs tabular-nums ${count >= COMMENT_MAX_LENGTH ? "text-destructive" : "text-muted-foreground"}`}>{count}/{COMMENT_MAX_LENGTH}</span>
      </div>
    </form>
  );
}
