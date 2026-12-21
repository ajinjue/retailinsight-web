import { AlertTriangle, Info } from "lucide-react";
import type { QualityWarning } from "@/lib/api/client";

interface Props {
  warnings: QualityWarning[];
  /** Index of the cleaning step that fixes a warning, when there is one. */
  fixIndex?: (warning: QualityWarning) => number | null;
  onFix?: (stepIndex: number) => void;
}

export function QualityWarningList({ warnings, fixIndex, onFix }: Props) {
  if (warnings.length === 0) return <p className="text-sm text-muted-foreground">No quality warnings.</p>;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {warnings.map((w, i) => {
        const step = fixIndex?.(w) ?? null;
        return (
          <li key={i} className="flex gap-3 p-3 text-sm">
            {w.severity === "warning"
              ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label="Warning" />
              : <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-label="Info" />}
            <div className="min-w-0">
              <p className="text-foreground">{w.message}</p>
              {w.column || w.count != null ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {w.column ? `Column: ${w.column}` : ""}{w.column && w.count != null ? " · " : ""}{w.count != null ? `Count: ${w.count}` : ""}
                </p>
              ) : null}
              {step !== null && onFix ? (
                <button type="button" onClick={() => onFix(step)}
                  className="mt-1 rounded-sm text-xs font-medium text-teal hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                  Fix in Clean data
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
