import { Button } from "@/components/ui/button";
import { ApiErrorNotice } from "./ApiErrorNotice";
import { DatasetNotFound, isNotFound } from "./DatasetNotFound";

export function TabError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (isNotFound(error)) return <DatasetNotFound />;
  return <ApiErrorNotice error={error} action={<Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>} />;
}
