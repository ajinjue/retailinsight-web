import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApiMe } from "@/hooks/use-api-me";

interface Props {
  userId: string;
  draft: string;
  setDraft: (text: string) => void;
  sending: boolean;
  disabled: boolean;
  onSend: () => void;
}

export function QuestionComposer({ userId, draft, setDraft, sending, disabled, onSend }: Props) {
  const me = useApiMe(userId);
  const unavailable = disabled || sending || !draft.trim() || draft.length > 1000;
  return (
    <div className="border-t border-border bg-background p-3 sm:p-4">
      {me.data ? <p className="mb-2 text-xs text-muted-foreground">{me.data.usage.questions_used} of {me.data.usage.questions_limit} questions used today</p> : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <Textarea
          aria-label="Ask a question about your sales data"
          placeholder="Ask about your sales…"
          value={draft}
          maxLength={1000}
          disabled={disabled || sending}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (!unavailable) onSend();
            }
          }}
          className="max-h-36 min-h-20 resize-y bg-background"
        />
        <Button type="button" className="h-10 bg-teal text-white hover:bg-teal/90" disabled={unavailable} onClick={onSend}><Send aria-hidden /><span className="hidden sm:inline">Send</span><span className="sr-only sm:hidden">Send question</span></Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Enter to send · Shift+Enter for a new line · 1,000 characters maximum</p>
    </div>
  );
}
