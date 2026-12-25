import type { ReactNode } from "react";

/** One helpful sentence and one link for a section with nothing in it. */
export function DashboardEmpty({ message, link }: { message: string; link: ReactNode }) {
  return (
    <div className="space-y-3 px-4 py-8 text-sm">
      <p className="text-muted-foreground">{message}</p>
      <div className="font-medium text-teal [&_a:hover]:underline">{link}</div>
    </div>
  );
}
