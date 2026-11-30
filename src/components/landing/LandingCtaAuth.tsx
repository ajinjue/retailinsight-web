import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLandingSession } from "@/hooks/use-landing-session";

const pill =
  "inline-flex items-center gap-2 rounded-full border border-ink-border px-6 py-3 font-medium text-ink-foreground hover:bg-ink-foreground/10";

/** Closing call-to-action control: hidden until the client session check finishes. */
export function LandingCtaAuth() {
  const session = useLandingSession();

  if (session === "checking") return null;

  if (session === "signed-in") {
    return (
      <Link to="/dashboard" className={pill}>
        Go to dashboard <ArrowRight className="size-4" />
      </Link>
    );
  }

  return (
    <Link to="/sign-up" className={pill}>
      Create a free account <ArrowRight className="size-4" />
    </Link>
  );
}
