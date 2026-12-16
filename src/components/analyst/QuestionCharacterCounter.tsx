import { cn } from "@/lib/utils";
import { questionCounterText, questionLimitAnnouncement, questionLimitLevel } from "@/lib/question-limit";

interface Props {
  id: string;
  length: number;
}

export function QuestionCharacterCounter({ id, length }: Props) {
  const level = questionLimitLevel(length);
  return (
    <>
      <p
        id={id}
        data-testid="question-character-counter"
        className={cn("ml-auto shrink-0 whitespace-nowrap", level === "warning" && "text-amber-700", level === "limit" && "text-destructive")}
      >
        {questionCounterText(length)}
      </p>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{questionLimitAnnouncement(level)}</span>
    </>
  );
}
