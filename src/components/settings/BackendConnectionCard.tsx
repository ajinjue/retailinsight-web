import { GuestErrorAction } from "@/components/states/GuestErrorAction";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useViewer } from "@/hooks/use-is-guest";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/states/LoadingState";
import { useApiMe } from "@/hooks/use-api-me";
import { friendlyApiError } from "@/lib/api/errors";

export function BackendConnectionCard({ userId }: { userId: string }) {
  const q = useApiMe(userId);
  const navigate = useNavigate();
  const { isGuest, ready } = useViewer();
  useEffect(() => {
    if (!ready || isGuest || !q.isError || !friendlyApiError(q.error).signInAgain) return;
    const timer = setTimeout(() => { void navigate({ to: "/sign-in", replace: true }); }, 2000);
    return () => clearTimeout(timer);
  }, [q.isError, q.error, ready, isGuest, navigate]);
  const me = q.data;
  const friendly = q.isError ? friendlyApiError(q.error) : null;

  return (
    <section className="mt-6 max-w-lg rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Backend connection</h2>
      {friendly ? (
        <div role="alert" className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p className="font-semibold">{friendly.title}</p>
          <p className="mt-1 text-muted-foreground">{friendly.message}</p>
          <GuestErrorAction error={q.error} />
          {friendly.reference ? <p className="mt-1 text-xs text-muted-foreground">Reference: {friendly.reference}</p> : null}
          {!friendly.signInAgain || isGuest ? (
            <Button variant="outline" className="mt-4" onClick={() => void q.refetch()} disabled={q.isFetching}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : !me ? (
        <LoadingState label="Checking connection…" />
      ) : (
        <dl className="mt-3 space-y-3 text-sm">
          <div><dt className="text-muted-foreground">User ID</dt><dd className="font-medium break-all">{me.user_id}</dd></div>
          <div><dt className="text-muted-foreground">Guest</dt><dd className="font-medium">{me.is_anonymous ? "Yes" : "No"}</dd></div>
          <div><dt className="text-muted-foreground">Questions today</dt><dd className="font-medium">{me.usage.questions_used} of {me.usage.questions_limit}</dd></div>
          {!me.is_anonymous ? <div><dt className="text-muted-foreground">Uploads today</dt><dd className="font-medium">{me.usage.uploads_used} of {me.usage.uploads_limit}</dd></div> : null}
        </dl>
      )}
    </section>
  );
}
