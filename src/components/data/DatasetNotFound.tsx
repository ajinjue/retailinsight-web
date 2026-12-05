import { Link } from "@tanstack/react-router";
import { Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states/EmptyState";
import { ApiError } from "@/lib/api/client";

export const isNotFound = (e: unknown) => e instanceof ApiError && e.status === 404;

export function DatasetNotFound() {
  return (
    <EmptyState
      icon={Database}
      title="Dataset not found"
      message="It may have been deleted, or you may not have access to it."
      action={<Button asChild variant="outline"><Link to="/data">Back to Data</Link></Button>}
    />
  );
}
