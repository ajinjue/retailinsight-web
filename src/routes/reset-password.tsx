import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [{ title: "Set a new password — RetailInsight AI" }] }),
  component: () => (
    <AuthCard title="Set a new password">
      <ResetPasswordForm />
    </AuthCard>
  ),
});
