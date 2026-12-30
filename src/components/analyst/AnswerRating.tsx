import { useState, type ReactNode } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAnswerRating } from "@/hooks/use-answer-rating";
import { AnswerCommentForm } from "./AnswerCommentForm";

interface Props {
  runId: string;
  /** Other actions of the same row, shown to the right of the thumbs. */
  children?: ReactNode;
}

export function AnswerRating({ runId, children }: Props) {
  const { current, busy, toggle, saveComment } = useAnswerRating(runId);
  const [editing, setEditing] = useState(false);
  const thumb = (rating: 1 | -1, label: string, Icon: typeof ThumbsUp) => {
    const active = current?.rating === rating;
    return (
      <Button type="button" variant="ghost" size="sm" aria-label={label} aria-pressed={active} disabled={busy}
        className={active ? "text-teal hover:bg-muted hover:text-teal" : "text-muted-foreground"} onClick={() => void toggle(rating)}>
        <Icon aria-hidden className={active ? "fill-teal/15" : ""} />
      </Button>
    );
  };
  const formOpen = editing && current !== null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <div role="group" aria-label="Rate this answer" className="flex items-center gap-1">
          {thumb(1, "Helpful", ThumbsUp)}
          {thumb(-1, "Not helpful", ThumbsDown)}
        </div>
        {current && !formOpen ? <Button type="button" variant="link" size="sm" className="h-auto px-1 py-0 text-xs" disabled={busy} onClick={() => setEditing(true)}>
          {current.comment ? "Edit comment" : "Add a comment"}
        </Button> : null}
        {children ? <div className="ml-auto flex flex-wrap gap-2">{children}</div> : null}
      </div>
      {current?.comment && !formOpen ? <p className="whitespace-pre-wrap break-words text-xs leading-5 text-muted-foreground">{current.comment}</p> : null}
      {formOpen ? <AnswerCommentForm initial={current.comment ?? ""} hasComment={!!current.comment} busy={busy}
        onSave={async (text) => { if (await saveComment(text)) setEditing(false); }}
        onRemove={async () => { if (await saveComment(null)) setEditing(false); }}
        onCancel={() => setEditing(false)} /> : null}
    </div>
  );
}
