import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApiMe } from "@/hooks/use-api-me";
import { guestPreference, setGuestPreference } from "@/lib/guest-session";

export function GuestBanner({ userId, isGuest }: { userId: string; isGuest: boolean }) {
  const me = useApiMe(isGuest ? userId : undefined);
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => { setDismissed(guestPreference("notice-dismissed")); }, [userId]);
  if (!isGuest || dismissed) return null;
  const limit = me.data?.usage.questions_limit;
  return <aside aria-label="Guest demo notice" className="flex shrink-0 items-start gap-2 border-b border-border bg-teal/5 px-3 py-2 text-xs leading-4 text-foreground sm:px-6">
    <p className="min-w-0 flex-1">You're using a guest demo with synthetic data. Uploads are disabled, you have {limit == null ? "a limited number of questions a day" : `${limit} questions a day`}, and guest data is deleted after about 48 hours. <Link to="/sign-up" className="font-medium text-teal underline">Create an account</Link></p>
    <Button size="icon" variant="ghost" className="size-6 shrink-0" aria-label="Dismiss demo notice" onClick={() => { setGuestPreference("notice-dismissed"); setDismissed(true); }}><X className="size-4" /></Button>
  </aside>;
}
