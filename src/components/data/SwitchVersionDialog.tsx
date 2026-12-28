import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { VersionSwitch } from "@/hooks/use-switch-version";

export function SwitchVersionDialog({ selection, disabled, onCancel, onConfirm }: {
  selection: VersionSwitch | null; disabled: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return <AlertDialog open={!!selection} onOpenChange={(open) => { if (!open) onCancel(); }}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Make version {selection?.chosenNo} current?</AlertDialogTitle>
        <AlertDialogDescription>
          New questions, cleaning and enriching will use version {selection?.chosenNo}. Version {selection?.keptNo} is kept, and you can switch back at any time. Earlier answers and saved insights do not change. Column roles you confirmed on version {selection?.keptNo} stay with version {selection?.keptNo}. This does not count as an upload.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <Button disabled={disabled} onClick={onConfirm}>Make current</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}