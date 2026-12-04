import { z } from "zod";
import type { Tables } from "@/integrations/supabase/types";
import { currencyCodes, isTimeZone } from "./business-options";

const optionalText = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer.`);
export const profileSchema = z.object({
  business_name: z.string().trim().min(1, "Enter your business name.").max(120, "Use 120 characters or fewer."),
  business_type: optionalText(80),
  industry: optionalText(80),
  country: optionalText(80),
  region: optionalText(80),
  sales_channels: z.array(z.string().trim().min(1)).max(10, "Choose at most 10 sales channels."),
  product_categories: z.array(z.string().trim().min(1, "Enter a category name.").max(80, "Use 80 characters or fewer.")).max(30, "Add at most 30 product categories."),
  goals: optionalText(1000),
  currency: z.string().regex(/^[A-Z]{3}$/, "Choose a three-letter currency code.").refine((v) => currencyCodes.includes(v), "Choose an ISO currency from the list."),
  locale: z.enum(["en-CA", "fr-CA", "en-US", "en-GB"], { error: "Choose a number and date format from the list." }),
  timezone: z.string().max(64, "Use a time zone of 64 characters or fewer.").refine(isTimeZone, "Choose a valid time zone from the list."),
});
export type ProfileFields = z.infer<typeof profileSchema>;
export type BusinessProfile = Tables<"business_profiles">;

export function profileFields(profile?: BusinessProfile | null): ProfileFields {
  return {
    business_name: profile?.business_name ?? "",
    business_type: profile?.business_type ?? "",
    industry: profile?.industry ?? "",
    sales_channels: profile?.sales_channels ?? [],
    country: profile?.country ?? "",
    region: profile?.region ?? "",
    currency: profile?.currency ?? "CAD",
    locale: profileSchema.shape.locale.safeParse(profile?.locale).data ?? "en-CA",
    timezone: profile?.timezone ?? "UTC",
    product_categories: profile?.product_categories ?? [],
    goals: profile?.goals ?? "",
  };
}

// Zod strips all identity and timestamp fields, including unexpected input keys.
export function profileUpdate(input: unknown) { return profileSchema.parse(input); }
export function profileInsert(input: unknown, userId: string) {
  return { ...profileUpdate(input), user_id: z.uuid().parse(userId) };
}
export function profileError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  if (code === "23505") return "A business profile already exists. Refresh the page to load it before editing.";
  if (code === "42501" || code === "PGRST301") return "We couldn't save your changes. Please sign in again and try once more.";
  if (code === "23514" || code === "22001") return "Some details aren't valid. Check the fields and try again.";
  return "We couldn't save your business profile. Please try again. Your changes have not been saved.";
}
