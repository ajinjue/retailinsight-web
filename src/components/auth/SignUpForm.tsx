import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { Link } from "@tanstack/react-router";
import { useViewer } from "@/hooks/use-is-guest";
import { CheckEmailNotice } from "./CheckEmailNotice";
import { FormMessage } from "./FormMessage";
import { friendlyAuthError } from "./auth-error-message";

export function SignUpForm() {
  const { isGuest } = useViewer();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (err) {
      setError(friendlyAuthError(err, "sign-up"));
      return;
    }
    setSent(true);
  }

  if (sent) return <><CheckEmailNotice email={email} />{isGuest ? <Link to="/analyst" className="mt-3 block text-center text-sm text-teal underline">Back to the demo</Link> : null}</>;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {isGuest ? <p className="text-sm text-muted-foreground">Your demo chats and saved insights stay in the demo and won't move to your new account.</p> : null}
      {error ? <FormMessage kind="error" text={error} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <Button type="submit" className="w-full bg-navy text-navy-foreground hover:bg-navy/90" disabled={busy}>
        {busy ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
