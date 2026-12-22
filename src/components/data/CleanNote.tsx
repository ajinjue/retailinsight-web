import { AlertTriangle } from "lucide-react";

/** A small line under a cleaning step; amber notes carry a "Caution" label, not colour alone. */
export function CleanNote({ amber = false, children }: { amber?: boolean; children: string }) {
  if (!amber) return <p className="mt-1 break-words text-xs text-muted-foreground">{children}</p>;
  return (
    <p className="mt-1 flex items-start gap-1.5 break-words text-xs text-amber-700">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">Caution: </span>{children}
    </p>
  );
}
