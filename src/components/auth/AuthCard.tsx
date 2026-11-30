import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/layout/nav-items";

export function AuthCard({ title, description, children, footer }: { title: string; description?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app-bg px-4 py-10 font-sans">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 font-semibold text-navy">
          <BrandIcon className="h-5 w-5 text-teal" aria-hidden />RetailInsight AI
        </Link>
        <div className="rounded-lg border border-border bg-card p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-foreground">{title}</h1>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div> : null}
      </div>
    </div>
  );
}
