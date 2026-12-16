import { cn } from "@/lib/utils";
import { questionCounterText, questionLimitAnnouncement, questionLimitLevel } from "@/lib/question-limit";

interface Props {
  id: string;
  length: number;
}

export function QuestionCharacterCounter({ id, length }: Props) {
  const level = questionLimitLevel(length);
  const fullText = questionCounterText(length);
  const compactText = fullText.replace(" characters", "");
  return (
    <>
      <p
        id={id}
        data-testid="question-character-counter"
        className={cn("shrink-0 whitespace-nowrap sm:ml-auto", level === "warning" && "text-amber-700", level === "limit" && "text-destructive")}
      >
        <span data-testid="question-character-counter-accessible" className="sr-only">{fullText}</span>
        <span data-testid="question-character-counter-desktop" aria-hidden="true" className="hidden sm:inline">{fullText}</span>
        <span data-testid="question-character-counter-mobile" aria-hidden="true" className="sm:hidden">{compactText}</span>
      </p>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{questionLimitAnnouncement(level)}</span>
    </>
  );
}
