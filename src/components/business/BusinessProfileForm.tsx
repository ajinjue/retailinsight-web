import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { profileError, profileFields, profileSchema, type BusinessProfile, type ProfileFields } from "@/lib/business-profile";
import { browserTimeZone } from "@/lib/business-options";
import { useSaveBusinessProfile } from "@/hooks/use-business-profile";
import { useSlowFlag } from "@/hooks/use-slow-flag";
import { ProfileBasics } from "./ProfileBasics";
import { ProfileContext } from "./ProfileContext";

export function BusinessProfileForm({ userId, profile, onDone, onCancel }: {
  userId: string; profile?: BusinessProfile | null; onDone: () => void; onCancel?: () => void;
}) {
  const onboarding = !profile;
  const [values, setValues] = useState(() => profileFields(profile));
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileFields, string>>>({});
  const [categoryDraft, setCategoryDraft] = useState("");
  const [step, setStep] = useState(1);
  const save = useSaveBusinessProfile(userId, profile?.id);
  const slow = useSlowFlag(save.isPending);
  const saving = useRef(false);
  useEffect(() => {
    if (onboarding) setValues((v) => ({ ...v, timezone: browserTimeZone() }));
  }, [onboarding]);

  function change<K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((v) => ({ ...v, [key]: undefined }));
    save.reset();
  }
  function validate(next: ProfileFields, basicsOnly = false) {
    const schema = basicsOnly ? profileSchema.pick({ business_name: true, business_type: true, industry: true }) : profileSchema;
    const parsed = schema.safeParse(next);
    if (parsed.success) { setErrors({}); return true; }
    const fields: Partial<Record<keyof ProfileFields, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ProfileFields;
      fields[key] ??= issue.message;
    }
    setErrors(fields);
    const first = parsed.error.issues[0]?.path[0];
    if (first) {
      if (first === "business_name" || first === "business_type" || first === "industry") setStep(1);
      requestAnimationFrame(() => document.getElementById(String(first))?.focus());
    }
    return false;
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (saving.current) return;
    if (onboarding && step === 1) {
      if (validate(values, true)) setStep(2);
      return;
    }
    const categories = [...new Set([...values.product_categories, ...(categoryDraft === "" ? [] : categoryDraft.split(",").map((v) => v.trim()))])];
    const next = { ...values, product_categories: categories };
    if (!validate(next)) return;
    saving.current = true;
    try { await save.mutateAsync(profileSchema.parse(next)); onDone(); }
    catch { /* Mutation error is shown below; never announce success. */ }
    finally { saving.current = false; }
  }
  return <form noValidate onSubmit={submit} className="max-w-3xl space-y-6">
    {onboarding ? <div className="flex items-center gap-3 border-b border-border pb-4 text-sm" aria-label={`Step ${step} of 2`}>
      <span className={step === 1 ? "font-semibold text-teal" : "text-muted-foreground"}>1. Business details</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" /><span className={step === 2 ? "font-semibold text-teal" : "text-muted-foreground"}>2. Preferences</span>
    </div> : null}
    <fieldset disabled={save.isPending} className="space-y-8">
      {!onboarding || step === 1 ? <ProfileBasics values={values} errors={errors} onChange={change} /> : null}
      {!onboarding || step === 2 ? <div className={!onboarding ? "border-t border-border pt-6" : ""}><ProfileContext values={values} errors={errors} onChange={change} categoryDraft={categoryDraft} onCategoryDraft={(v) => { setCategoryDraft(v); save.reset(); }} /></div> : null}
      {save.isError ? <p role="alert" className="text-sm text-destructive">{profileError(save.error)}</p> : null}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        {onboarding && step === 2 ? <Button type="button" variant="outline" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4" />Back</Button> : null}
        {onCancel ? <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button> : null}
        <Button type="submit" className="bg-navy text-navy-foreground hover:bg-navy/90">
          {onboarding && step === 1 ? <ArrowRight className="h-4 w-4" /> : onboarding ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {save.isPending ? "Saving…" : onboarding ? step === 1 ? "Continue" : "Save profile" : "Save changes"}
        </Button>
        {onboarding ? <Button type="button" variant="ghost" onClick={() => void submit()}>Skip for now</Button> : null}
      </div>
    </fieldset>
    {save.isPending ? <p role="status" className="text-sm text-muted-foreground">{slow ? "Waking up the server…" : "Saving your business profile…"}</p> : null}
  </form>;
}
