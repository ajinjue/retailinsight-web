import { useEffect, useId, useRef } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApiMe } from "@/hooks/use-api-me";
import { QUESTION_MAX_LENGTH } from "@/lib/question-limit";
import { QuestionCharacterCounter } from "./QuestionCharacterCounter";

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
  const counterId = useId();
  const unavailable = disabled || sending || !draft.trim() || draft.length > QUESTION_MAX_LENGTH;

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
            maxLength={QUESTION_MAX_LENGTH}
            aria-describedby={counterId}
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
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-4 text-muted-foreground">
          {me.data ? <p className="shrink-0">{me.data.usage.questions_used} of {me.data.usage.questions_limit} questions used today</p> : null}
          <p data-testid="question-keyboard-hint" className="hidden min-w-0 flex-1 truncate text-right sm:block" title="Enter to send · Shift+Enter for a new line">Enter to send · Shift+Enter for a new line</p>
          <QuestionCharacterCounter id={counterId} length={draft.length} />
        </div>
      </div>
    </div>
  );
}
