import { GuestForbiddenNotice } from "@/components/states/GuestForbiddenNotice";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActiveFailure } from "@/hooks/use-clean-data";
import { useSecondsLeft } from "@/hooks/use-seconds-left";

interface Props {
  failure: ActiveFailure;
  disabled: boolean;
  onRetry: () => void;
  onPreviewAgain: () => void;
}

/** Keeps the message on screen after its toast has gone; the toast announces it. */
export function CleanFailureNotice({ failure, disabled, onRetry, onPreviewAgain }: Props) {
  const seconds = useSecondsLeft(failure.action === "retry" ? failure.retryAt : null);
  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
      <div className="flex gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0">
          <GuestForbiddenNotice error={failure.error} />
          <p className="break-words text-foreground">{failure.message}</p>
          {failure.action === "retry" ? (
            <Button variant="outline" size="sm" className="mt-2" disabled={disabled || seconds > 0} onClick={onRetry}>
              {seconds > 0 ? `Try again in ${seconds} s` : "Try again"}
            </Button>
          ) : null}
          {failure.action === "preview-again" ? (
            <Button variant="outline" size="sm" className="mt-2" disabled={disabled} onClick={onPreviewAgain}>Preview again</Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
