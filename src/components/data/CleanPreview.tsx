import { AlertTriangle } from "lucide-react";
import type { PreparePreviewResponse, PrepareRequest } from "@/lib/api/client";
import { CleanPreviewStep } from "./CleanPreviewStep";
import { QualityWarningList } from "./QualityWarningList";

export function CleanPreview({ preview, request }: { preview: PreparePreviewResponse; request: PrepareRequest | null }) {
  return (
    <section aria-labelledby="clean-preview-title" className="space-y-4 border-t border-border pt-4">
      <h3 id="clean-preview-title" className="text-sm font-semibold text-foreground">Preview of changes</h3>
      <ul className="space-y-1 text-sm text-foreground">
        <li>{preview.rows_before} rows → {preview.rows_after} rows</li>
        <li>Quality warnings: {preview.warnings_before} → {preview.warnings_after}</li>
        {preview.type_changes.map((t, i) => <li key={i} className="break-words">{t.column}: {t.before} → {t.after}</li>)}
        {preview.failed_values > 0 ? (
          <li className="flex items-start gap-1.5 text-amber-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{preview.failed_values} values will become empty
          </li>
        ) : null}
      </ul>
      <div className="space-y-3">
        {preview.steps.map((effect, i) => <CleanPreviewStep key={i} effect={effect} request={request} />)}
      </div>
      <div>
        <h4 className="mb-2 text-sm font-semibold text-foreground">Remaining quality warnings</h4>
        <QualityWarningList warnings={preview.warnings} />
      </div>
    </section>
  );
}
