import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { PreparePreviewResponse } from "@/lib/api/client";

interface Props {
  preview: PreparePreviewResponse;
  datasetName: string;
  acknowledged: boolean;
  onAcknowledge: (value: boolean) => void;
  disabled: boolean;
  applying: boolean;
  onApply: () => void;
}

export function CleanApply({ preview, datasetName, acknowledged, onAcknowledge, disabled, applying, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const next = preview.base_version_no + 1;
  const needsConsent = preview.failed_values > 0;
  return (
    <div className="space-y-3 border-t border-border pt-4">
      {needsConsent ? (
        <div className="flex items-start gap-3">
          <Checkbox id="clean-acknowledge" className="mt-0.5" checked={acknowledged} disabled={disabled} aria-required="true"
            onCheckedChange={(v) => onAcknowledge(v === true)} />
          <label htmlFor="clean-acknowledge" className="cursor-pointer text-sm text-foreground">
            I understand that {preview.failed_values} values will become empty.
          </label>
        </div>
      ) : null}
      <Button className="bg-teal text-white hover:bg-teal/90" disabled={disabled || (needsConsent && !acknowledged)} onClick={() => setOpen(true)}>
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
