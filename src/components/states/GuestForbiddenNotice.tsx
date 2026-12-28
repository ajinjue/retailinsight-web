import { ApiError } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { GuestErrorAction } from "./GuestErrorAction";

export function GuestForbiddenNotice({ error }: { error: unknown }) {
  if (!(error instanceof ApiError) || error.code !== "guest_not_allowed") return null;
  const copy = friendlyApiError(error);
  return <div role="alert" className="mt-2 text-sm"><p className="font-semibold">{copy.title}</p><p>{copy.message}</p><GuestErrorAction error={error} /></div>;
}
