import { MailCheck } from "lucide-react";

export function CheckEmailNotice({ email }: { email: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <MailCheck className="mb-3 h-8 w-8 text-teal" aria-hidden />
      <h2 className="text-base font-semibold">Check your email to confirm your account</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        We sent a confirmation link to {email}. Open it to activate your account, then sign in. Please confirm soon, because the link expires.
      </p>
    </div>
  );
}
