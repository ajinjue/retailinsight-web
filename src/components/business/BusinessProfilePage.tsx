import { useState } from "react";
import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/states/PageHeader";
import { useBusinessProfile } from "@/hooks/use-business-profile";
import { BusinessProfileForm } from "./BusinessProfileForm";
import { ProfileSummary } from "./ProfileSummary";

export function BusinessProfilePage({ userId }: { userId: string }) {
  const { data: profile } = useBusinessProfile(userId);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!profile) return null; // The shared app gate displays onboarding instead.
  return <>
    <PageHeader title="Business Profile" description="Your business details and regional preferences." />
    {saved ? <p role="status" className="mb-4 flex items-center gap-2 text-sm text-teal"><Check className="h-4 w-4" />Saved</p> : null}
    {editing ? <BusinessProfileForm userId={userId} profile={profile} onDone={() => { setEditing(false); setSaved(true); }} onCancel={() => setEditing(false)} /> : <>
      <Button type="button" variant="outline" onClick={() => { setSaved(false); setEditing(true); }}><Pencil className="h-4 w-4" />Edit profile</Button>
      <ProfileSummary profile={profile} />
    </>}
  </>;
}
