import { Loader2 } from "lucide-react";
import { useSlowFlag } from "@/hooks/use-slow-flag";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  const slow = useSlowFlag(true);
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-teal" aria-hidden />
      <p className="text-sm">{slow ? "Waking up the server…" : label}</p>
    </div>
  );
}
