import { useInsightCount } from "@/hooks/use-insight-count";
import { insightCountText } from "@/lib/insights";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useDeleteDataset } from "@/hooks/use-datasets";
import { ApiErrorNotice } from "./ApiErrorNotice";

export function DeleteDatasetButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const del = useDeleteDataset();
  const count = useInsightCount("dataset", id, open);
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!del.isPending) { setOpen(o); del.reset(); } }}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Delete ${name}`}><Trash2 className="h-4 w-4" aria-hidden /></Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
          <AlertDialogDescription>This permanently deletes the dataset, its files, conversations and saved insights. {insightCountText("dataset", count.isError ? null : count.data ?? 0)}</AlertDialogDescription>
        </AlertDialogHeader>
        {del.isError ? <ApiErrorNotice error={del.error} /> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={del.isPending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={del.isPending} onClick={() => del.mutate(id, { onSuccess: () => setOpen(false) })}>
            {del.isPending ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
