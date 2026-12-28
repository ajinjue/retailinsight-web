import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useLandingSession } from "@/hooks/use-landing-session";
import { beginDemo, useDemoStarting } from "@/hooks/use-demo-start";
import { demoErrorMessage } from "@/lib/guest-session";

export function TryDemoButton({ compact = false, className }: { compact?: boolean; className: string }) {
  const session = useLandingSession();
  const starting = useDemoStarting();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  if (session !== "signed-out") return null;
  const start = async () => {
    if (starting) return;
    setError(null);
    try { await navigate({ to: await beginDemo() }); }
    catch (failure) { setError(demoErrorMessage(failure)); }
  };
  return <div className="min-w-0">
    <button type="button" className={className} disabled={starting} onClick={() => void start()}>
      {starting ? "Starting the demo…" : compact ? "Try the demo" : "Try the demo – no sign-up"}
    </button>
    {error ? <p role="alert" className="mt-2 max-w-xs text-sm text-ink-foreground">{error}</p> : null}
  </div>;
}
