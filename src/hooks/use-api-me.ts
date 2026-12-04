import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

export function useApiMe(userId: string | undefined) {
  return useQuery({ queryKey: ["api-me", userId], queryFn: api.me, enabled: !!userId, retry: false });
}
