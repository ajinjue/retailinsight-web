import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { currencyCodes, locales, salesChannels, timeZones } from "@/lib/business-options";
import { profileSchema } from "@/lib/business-profile";
import type { ProfileSectionProps } from "./ProfileBasics";
import { ProfileField } from "./ProfileField";
import { SearchSelect } from "./SearchSelect";
import { CategoryInput } from "./CategoryInput";

export function ProfileContext({ values, errors, onChange, categoryDraft, onCategoryDraft }: ProfileSectionProps & {
  categoryDraft: string; onCategoryDraft: (value: string) => void;
}) {
  const zones = timeZones.includes(values.timezone) ? timeZones : [values.timezone, ...timeZones];
  return <section className="space-y-6">
    <h2 className="text-lg font-semibold text-foreground">Sales & regional preferences</h2>
    <fieldset className="space-y-3">
      <legend className="mb-3 text-sm font-medium">Sales channels</legend>
      <div className="grid gap-3 sm:grid-cols-2">{salesChannels.map((channel) => <div key={channel} className="flex items-center gap-2">
        <Checkbox id={`channel-${channel}`} checked={values.sales_channels.includes(channel)} onCheckedChange={(checked) => onChange("sales_channels", checked ? [...values.sales_channels, channel] : values.sales_channels.filter((v) => v !== channel))} />
        <Label htmlFor={`channel-${channel}`}>{channel}</Label>
      </div>)}</div>
      {errors.sales_channels ? <p role="alert" className="text-sm text-destructive">{errors.sales_channels}</p> : null}
    </fieldset>
    <div className="grid gap-5 sm:grid-cols-2">
      <ProfileField name="country" label="Country" maxLength={80} value={values.country} error={errors.country} onChange={(v) => onChange("country", v)} />
      <ProfileField name="region" label="Province / state" maxLength={80} value={values.region} error={errors.region} onChange={(v) => onChange("region", v)} />
      <ProfileField name="currency" label="Currency" error={errors.currency}><SearchSelect id="currency" label="Currency" value={values.currency} options={currencyCodes} onChange={(v) => onChange("currency", v)} /></ProfileField>
      <ProfileField name="locale" label="Number and date format" error={errors.locale}>
        <Select value={values.locale} onValueChange={(v) => { const parsed = profileSchema.shape.locale.safeParse(v); if (parsed.success) onChange("locale", parsed.data); }}>
          <SelectTrigger id="locale" aria-label="Number and date format"><SelectValue /></SelectTrigger>
          <SelectContent>{locales.map((locale) => <SelectItem key={locale.value} value={locale.value}>{locale.label}</SelectItem>)}</SelectContent>
        </Select>
      </ProfileField>
      <div className="sm:col-span-2"><ProfileField name="timezone" label="Time zone" error={errors.timezone}><SearchSelect id="timezone" label="Time zone" value={values.timezone} options={zones} onChange={(v) => onChange("timezone", v)} /></ProfileField></div>
    </div>
    <ProfileField name="product_categories" label="Product categories" error={errors.product_categories}>
      <CategoryInput values={values.product_categories} onChange={(v) => onChange("product_categories", v)} draft={categoryDraft} onDraftChange={onCategoryDraft} />
    </ProfileField>
    <ProfileField name="goals" label="Goals" error={errors.goals}>
      <Textarea id="goals" rows={4} maxLength={1000} value={values.goals} aria-invalid={!!errors.goals} onChange={(e) => onChange("goals", e.target.value)} />
    </ProfileField>
  </section>;
}
