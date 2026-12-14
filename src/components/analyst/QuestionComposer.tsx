import { useEffect, useRef } from "react";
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const unavailable = disabled || sending || !draft.trim() || draft.length > 1000;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 128)}px`;
  }, [draft]);

  return (
    <div className="border-t border-border bg-background p-2 sm:p-3">
      <div className="mx-auto w-full max-w-[900px]">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <Textarea
            ref={textareaRef}
            aria-label="Ask a question about your sales data"
            placeholder="Ask about your sales…"
            value={draft}
            rows={1}
            maxLength={1000}
            disabled={disabled || sending}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!unavailable) onSend();
              }
            }}
            className="max-h-32 min-h-10 resize-none overflow-y-auto bg-background leading-5"
          />
          <Button type="button" className="h-10 bg-teal text-white hover:bg-teal/90" disabled={unavailable} onClick={onSend}><Send aria-hidden /><span className="hidden sm:inline">Send</span><span className="sr-only sm:hidden">Send question</span></Button>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[11px] leading-4 text-muted-foreground">
          {me.data ? <p className="shrink-0">{me.data.usage.questions_used} of {me.data.usage.questions_limit} questions used today</p> : null}
          <p className="min-w-0 flex-1 truncate text-right" title="Enter to send · Shift+Enter for a new line · 1,000 characters maximum">Enter to send · Shift+Enter for a new line · 1,000 characters maximum</p>
        </div>
      </div>
    </div>
  );
}
