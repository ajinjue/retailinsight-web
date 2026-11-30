import { Link } from "@tanstack/react-router";
import { useLandingSession } from "@/hooks/use-landing-session";

const pill =
  "rounded-full border border-ink-border px-4 py-2 text-sm text-ink-foreground hover:bg-ink-foreground/10";

/** Top-bar sign-in controls: hidden until the client session check finishes. */
export function LandingAuthEntry() {
  const session = useLandingSession();

  if (session === "checking") return null;

  if (session === "signed-in") {
    return (
      <Link to="/dashboard" className={pill}>
        Go to dashboard
      </Link>
    );
  }

  return (
    <>
      <Link to="/sign-in" className="text-sm text-ink-muted hover:text-ink-foreground">
        Sign in
      </Link>
      <Link to="/sign-up" className={pill}>
        Create account
      </Link>
    </>
  );
}
