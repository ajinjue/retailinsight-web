import { Link } from "@tanstack/react-router";
import { useViewer } from "@/hooks/use-is-guest";
import { ApiError } from "@/lib/api/client";

export function GuestErrorAction({ error }: { error: unknown }) {
  if (!(error instanceof ApiError)) return null;
  if (error.code === "guest_not_allowed") return <Link to="/sign-up" className="mt-2 inline-block text-sm font-medium text-teal underline">Create a free account</Link>;
  return error.code === "daily_limit" ? <GuestDailyAction /> : null;
}
function GuestDailyAction() {
  const { isGuest } = useViewer();
  return isGuest ? <p className="mt-2 text-sm">A free account has a higher daily limit. <Link to="/sign-up" className="font-medium text-teal underline">Create a free account</Link></p> : null;
}
