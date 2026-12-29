import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { FormMessage } from "./FormMessage";
import { friendlyAuthError } from "./auth-error-message";

export function ResetPasswordForm() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session || isRecovery) setReady(true);
      else setReady((r) => r ?? false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) { setError(friendlyAuthError(err, "reset-password")); return; }
      navigate({ to: "/dashboard", replace: true });
    } catch {
      setError(friendlyAuthError({}, "reset-password"));
    } finally { setBusy(false); }
  }

  if (ready === false) {
    return (
      <div className="space-y-3">
        <FormMessage kind="error" text="This reset link is invalid or has expired." />
        <Link to="/forgot-password" className="text-sm text-teal hover:underline">Request a new link</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <FormMessage kind="error" text={error} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <Button type="submit" className="w-full bg-navy text-navy-foreground hover:bg-navy/90" disabled={busy || ready === null}>
        {busy ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
