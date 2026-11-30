import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  name: string; label: string; value?: string; maxLength?: number; required?: boolean;
  error?: string | undefined; onChange?: (value: string) => void; children?: ReactNode;
}
export function ProfileField({ name, label, value, maxLength, required, error, onChange, children }: Props) {
  return <div className="min-w-0 space-y-2">
    <Label htmlFor={name}>{label}{required ? " *" : ""}</Label>
    {children ?? <Input id={name} name={name} value={value ?? ""} maxLength={maxLength} required={required} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} onChange={(e) => onChange?.(e.target.value)} />}
    {error ? <p id={`${name}-error`} role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}
