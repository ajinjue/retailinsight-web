import { useSessionUser } from "@/hooks/use-session-user";

/** Current user id and whether the session is a guest (anonymous) one. */
export function useViewer() {
  const user = useSessionUser();
  return { userId: user?.id ?? null, isGuest: user?.is_anonymous ?? false, ready: user !== null };
}
