import type { ProfileFields } from "@/lib/business-profile";
import { ProfileField } from "./ProfileField";

export interface ProfileSectionProps {
  values: ProfileFields;
  errors: Partial<Record<keyof ProfileFields, string>>;
  onChange: <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) => void;
}
export function ProfileBasics({ values, errors, onChange }: ProfileSectionProps) {
  return <section className="space-y-5">
    <h2 className="text-lg font-semibold text-foreground">Business details</h2>
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><ProfileField name="business_name" label="Business name" required maxLength={120} value={values.business_name} error={errors.business_name} onChange={(v) => onChange("business_name", v)} /></div>
      <ProfileField name="business_type" label="Business type" maxLength={80} value={values.business_type} error={errors.business_type} onChange={(v) => onChange("business_type", v)} />
      <ProfileField name="industry" label="Industry" maxLength={80} value={values.industry} error={errors.industry} onChange={(v) => onChange("industry", v)} />
    </div>
  </section>;
}
