import { GuestErrorAction } from "@/components/states/GuestErrorAction";
import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { analystErrorCopy } from "@/lib/api/errors";
import type { AnalystRun } from "@/hooks/use-analyst-controller";

interface Props {
  run: AnalystRun;
  questionsLimit: number | null;
  onRetry: () => void;
  onTryNow: () => void;
}

export function AnalystErrorNotice({ run, questionsLimit, onRetry, onTryNow }: Props) {
  const initial = run.error instanceof ApiError ? run.error.retryAfter : null;
  const [seconds, setSeconds] = useState(initial);
  useEffect(() => {
    setSeconds(initial);
    if (initial == null || initial <= 0) return;
    const timer = setInterval(() => setSeconds((value) => value == null ? 0 : Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [initial, run.clientId]);
  const code = run.error instanceof ApiError ? run.error.code : "";
  const copy = analystErrorCopy(run.error, questionsLimit, run.busyRepeated, seconds);
  const coolingDown = (code === "service_unavailable" || (code === "rate_limited" && (initial ?? 0) <= 3600)) && (seconds ?? 0) > 0;
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
      <div className="flex gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden /><div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">{copy.title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.message}</p>
        <GuestErrorAction error={run.error} />
        {copy.showRetry ? <Button variant="outline" size="sm" className="mt-3" disabled={coolingDown} onClick={code === "llm_busy" && !run.busyRepeated ? onTryNow : onRetry}>
          {code === "llm_busy" && !run.busyRepeated ? "Try now" : coolingDown ? `Retry in ${seconds ?? 0} seconds` : "Retry"}
        </Button> : null}
      </div></div>
    </div>
  );
}
