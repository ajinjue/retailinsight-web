import { Sparkles } from "lucide-react";
import { STARTER_QUESTIONS } from "@/lib/analyst";

export function StarterQuestions({ onSelect, disabled }: { onSelect: (question: string) => void; disabled: boolean }) {
  return (
    <div className="mx-auto flex h-full max-w-xl flex-col justify-center py-8">
      <div className="text-center"><Sparkles className="mx-auto h-6 w-6 text-teal" aria-hidden /><h2 className="mt-3 font-semibold text-foreground">What would you like to know?</h2><p className="mt-1 text-sm text-muted-foreground">Choose a starter question or write your own below.</p></div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">{STARTER_QUESTIONS.map((question) => <button key={question} type="button" disabled={disabled} onClick={() => onSelect(question)} className="rounded-full border border-border bg-card px-3 py-2 text-left text-xs leading-5 text-foreground hover:border-teal hover:text-teal disabled:cursor-not-allowed disabled:opacity-50">{question}</button>)}</div>
    </div>
  );
}
