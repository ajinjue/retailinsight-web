import { useRef, useState, type DragEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { uploadDatasetWithProgress } from "@/lib/api/client";
import { ApiErrorNotice } from "./ApiErrorNotice";

const ACCEPT = ".csv,.tsv,.xlsx";

export function UploadDialog() {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const busy = progress !== null;

  async function upload(file: File) {
    setError(null);
    setProgress(0);
    try {
      const res = await uploadDatasetWithProgress(file, setProgress);
      await qc.invalidateQueries({ queryKey: ["datasets"] });
      setOpen(false);
      void navigate({ to: "/data/$datasetId", params: { datasetId: res.dataset_id }, search: { tab: "columns" } });
    } catch (e) {
      setError(e);
    } finally {
      setProgress(null);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && !busy) void upload(file);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && (setOpen(o), setError(null))}>
      <DialogTrigger asChild>
        <Button className="bg-teal text-white hover:bg-teal/90"><Upload className="mr-2 h-4 w-4" aria-hidden />Upload dataset</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload dataset</DialogTitle>
          <DialogDescription>CSV, TSV or Excel (.xlsx) sales data.</DialogDescription>
        </DialogHeader>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`rounded-lg border-2 border-dashed p-6 text-center ${dragging ? "border-teal bg-teal/5" : "border-border"}`}
        >
          {busy ? (
            <div className="space-y-3">
              <Progress value={Math.round((progress ?? 0) * 100)} aria-label="Upload progress" />
              <p className="text-sm text-muted-foreground">
                {(progress ?? 0) >= 1 ? "Checking and profiling your file..." : `Uploading… ${Math.round((progress ?? 0) * 100)}%`}
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-foreground">Drag a file here, or</p>
              <Button variant="outline" className="mt-3" onClick={() => input.current?.click()}>Choose a file</Button>
              <input
                ref={input}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }}
              />
            </>
          )}
        </div>
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
          <li>CSV up to 10 MB, Excel up to 5 MB</li>
          <li>At most 50,000 rows and 100 columns</li>
          <li>10 uploads per day</li>
        </ul>
        {error ? <ApiErrorNotice error={error} /> : null}
      </DialogContent>
    </Dialog>
  );
}
