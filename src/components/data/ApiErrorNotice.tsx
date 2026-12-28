import { GuestErrorAction } from "@/components/states/GuestErrorAction";
import { ApiError } from "@/lib/api/client";
import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { apiErrorDetail } from "@/lib/api/errors";

export function ApiErrorNotice({ error, action }: { error: unknown; action?: ReactNode }) {
  const d = apiErrorDetail(error);
  return (
    <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <div className="flex gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0">
          {error instanceof ApiError && error.code === "guest_not_allowed" ? <p className="font-semibold">Not available in the guest demo</p> : null}
          <p className="text-foreground">
            {d.message}
            {d.retryAfter != null ? ` Try again in ${d.retryAfter} seconds.` : ""}
          </p>
          {d.requestId ? <p className="mt-1 break-all text-xs text-muted-foreground">Reference: {d.requestId}</p> : null}
          <GuestErrorAction error={error} />
          {action ? <div className="mt-3">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
