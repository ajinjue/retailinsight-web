import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useSignOut } from "@/hooks/use-sign-out";

export function LeaveDemoButton() {
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  return <AlertDialog>
    <AlertDialogTrigger asChild><Button variant="outline" className="shrink-0">Leave demo</Button></AlertDialogTrigger>
    <AlertDialogContent><AlertDialogHeader>
      <AlertDialogTitle>Leave the demo?</AlertDialogTitle>
      <AlertDialogDescription>You won't be able to open these chats and saved insights again.</AlertDialogDescription>
    </AlertDialogHeader><AlertDialogFooter>
      <AlertDialogCancel disabled={busy}>Stay</AlertDialogCancel>
      <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); setBusy(true); void signOut().finally(() => setBusy(false)); }}>Leave demo</AlertDialogAction>
    </AlertDialogFooter></AlertDialogContent>
  </AlertDialog>;
}
