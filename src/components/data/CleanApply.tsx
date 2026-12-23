import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { PreparePreviewResponse } from "@/lib/api/client";
import { previewConsents, type ConsentKey } from "@/lib/prepare-steps";

interface Props {
  preview: PreparePreviewResponse;
  datasetName: string;
  acknowledged: ConsentKey[];
  onAcknowledge: (key: ConsentKey, value: boolean) => void;
  disabled: boolean;
  applying: boolean;
  onApply: () => void;
  locale: string;
}

export function CleanApply({ preview, datasetName, acknowledged, onAcknowledge, disabled, applying, onApply, locale }: Props) {
  const [open, setOpen] = useState(false);
  const next = preview.base_version_no + 1;
  const consents = previewConsents(preview, locale);
  const agreed = consents.every((c) => acknowledged.includes(c.key));
  return (
    <div className="space-y-3 border-t border-border pt-4">
      {consents.map((c) => (
        <div key={c.key} className="flex items-start gap-3">
          <Checkbox id={`clean-acknowledge-${c.key}`} className="mt-0.5" checked={acknowledged.includes(c.key)} disabled={disabled} aria-required="true"
            onCheckedChange={(v) => onAcknowledge(c.key, v === true)} />
          <label htmlFor={`clean-acknowledge-${c.key}`} className="min-w-0 cursor-pointer break-words text-sm text-foreground">{c.text}</label>
        </div>
      ))}
      <Button className="bg-teal text-white hover:bg-teal/90" disabled={disabled || !agreed} onClick={() => setOpen(true)}>
        Apply and create version {next}
      </Button>
      {applying ? <p role="status" className="text-sm text-muted-foreground">Creating version {next}…</p> : null}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply and create version {next}?</AlertDialogTitle>
            <AlertDialogDescription>
              This creates version {next} of {datasetName} and makes it the active version. Version {preview.base_version_no} and your original file are kept unchanged. Applying counts as one of today's uploads.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button className="bg-teal text-white hover:bg-teal/90" onClick={() => { setOpen(false); onApply(); }}>Apply</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
