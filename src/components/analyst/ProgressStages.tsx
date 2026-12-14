import { Check, Circle, Loader2 } from "lucide-react";
import { STAGES } from "@/lib/analyst";
import type { AnalysisStage } from "@/lib/api/client";
import { useSlowFlag } from "@/hooks/use-slow-flag";

export function ProgressStages({ current }: { current: AnalysisStage | null }) {
  const slow = useSlowFlag(current === null);
  const currentIndex = current ? STAGES.findIndex((stage) => stage.id === current) : -1;
  const announcement = current ? STAGES[currentIndex]?.label : "Waiting for the analysis to start…";
  return (
    <div className="rounded-lg border border-border bg-card p-4" role="status">
      <p className="sr-only" aria-live="polite">{announcement}</p>
      <ol className="space-y-2">
        {STAGES.map((stage, index) => {
          const active = index === currentIndex;
          const done = currentIndex > index;
          return <li key={stage.id} className={`flex items-center gap-2 text-xs ${active ? "font-medium text-teal" : done ? "text-foreground" : "text-muted-foreground"}`}>
            {done ? <Check className="h-3.5 w-3.5 text-teal" aria-hidden /> : active ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Circle className="h-3.5 w-3.5" aria-hidden />}
            <span>{stage.label}</span>
          </li>;
        })}
      </ol>
      {slow && current === null ? <div className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground"><p className="font-medium text-foreground">Waking up the server…</p><p className="mt-1">The demo server sleeps when nobody is using it. This usually takes a few seconds.</p></div> : null}
    </div>
  );
}
