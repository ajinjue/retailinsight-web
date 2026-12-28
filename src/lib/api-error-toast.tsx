import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";
import { GuestForbiddenNotice } from "@/components/states/GuestForbiddenNotice";

/** Preserve existing toast copy except the shared guest restriction. */
export function apiErrorToast(error: unknown, message: string) {
  if (error instanceof ApiError && error.code === "guest_not_allowed") toast.error(<GuestForbiddenNotice error={error} />);
  else toast.error(message);
}
