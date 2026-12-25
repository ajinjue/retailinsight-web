import { useId, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";

interface Props<T> {
  title: string;
  loadingLabel: string;
  query: UseQueryResult<T, Error>;
  action?: ReactNode;
  children: (data: T) => ReactNode;
}

/** A dashboard card that loads, fails and retries without affecting the others. */
export function DashboardSection<T>({ title, loadingLabel, query, action, children }: Props<T>) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="min-w-0 rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id={headingId} className="text-base font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {query.data !== undefined ? children(query.data)
        : query.isError && !query.isFetching ? <div className="p-4"><ErrorState message={query.error.message} onRetry={() => void query.refetch()} /></div>
        : <LoadingState label={loadingLabel} />}
    </section>
  );
}
