import { describe, expect, it } from "vitest";
import { profileFields, profileInsert, profileSchema, profileUpdate } from "@/lib/business-profile";
import { browserTimeZone, currencyCodes, timeZones } from "@/lib/business-options";

const valid = { ...profileFields(), business_name: "Maple Retail" };
describe("business profile validation", () => {
  it("requires a business name of 1–120 characters", () => {
    expect(profileSchema.safeParse({ ...valid, business_name: " " }).success).toBe(false);
    expect(profileSchema.safeParse({ ...valid, business_name: "x".repeat(120) }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, business_name: "x".repeat(121) }).success).toBe(false);
  });
  it.each(["business_type", "industry", "country", "region"])("limits %s to 80 characters", (field) => {
    expect(profileSchema.safeParse({ ...valid, [field]: "x".repeat(80) }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, [field]: "x".repeat(81) }).success).toBe(false);
  });
  it("allows at most 10 sales channels", () => {
    expect(profileSchema.safeParse({ ...valid, sales_channels: Array(10).fill("Online") }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, sales_channels: Array(11).fill("Online") }).success).toBe(false);
  });
  it("allows at most 30 product categories", () => {
    expect(profileSchema.safeParse({ ...valid, product_categories: Array(30).fill("Clothing") }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, product_categories: Array(31).fill("Clothing") }).success).toBe(false);
  });
  it("trims each product category before saving", () => {
    expect(profileUpdate({ ...valid, product_categories: ["  Clothing  ", " Shoes "] }).product_categories).toEqual(["Clothing", "Shoes"]);
  });
  it("rejects empty product category tags", () => {
    for (const tag of ["", "   "]) expect(profileSchema.safeParse({ ...valid, product_categories: [tag] }).success).toBe(false);
    expect(profileSchema.safeParse({ ...valid, product_categories: [] }).success).toBe(true);
  });
  it("limits each trimmed product category to 80 characters", () => {
    expect(profileSchema.safeParse({ ...valid, product_categories: [` ${"x".repeat(80)} `] }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, product_categories: ["x".repeat(81)] }).success).toBe(false);
  });
  it("limits goals to 1,000 characters", () => {
    expect(profileSchema.safeParse({ ...valid, goals: "x".repeat(1000) }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, goals: "x".repeat(1001) }).success).toBe(false);
  });
  it("requires an uppercase 3-letter ISO currency", () => {
    expect(profileSchema.safeParse({ ...valid, currency: "CAD" }).success).toBe(true);
    for (const currency of ["cad", "CA", "CADD", "ZZZ"]) expect(profileSchema.safeParse({ ...valid, currency }).success).toBe(false);
    expect(currencyCodes).toContain("CAD");
  });
  it("accepts only the four specified locales", () => {
    for (const locale of ["en-CA", "fr-CA", "en-US", "en-GB"]) expect(profileSchema.safeParse({ ...valid, locale }).success).toBe(true);
    expect(profileSchema.safeParse({ ...valid, locale: "fr-FR" }).success).toBe(false);
  });
  it("requires a valid IANA time zone of at most 64 characters", () => {
    expect(profileSchema.safeParse({ ...valid, timezone: "America/Toronto" }).success).toBe(true);
    for (const timezone of ["", "my zone", "+01:00", "x".repeat(65)]) expect(profileSchema.safeParse({ ...valid, timezone }).success).toBe(false);
    expect(timeZones).toContain("America/Toronto");
    expect(profileSchema.shape.timezone.safeParse(browserTimeZone()).success).toBe(true);
  });
  it("defaults to CAD and en-CA and permits skipping optional fields", () => {
    expect(valid.currency).toBe("CAD"); expect(valid.locale).toBe("en-CA");
    expect(profileSchema.safeParse(valid).success).toBe(true);
  });
  it("strips identity and timestamps from updates", () => {
    const data = profileUpdate({ ...valid, id: "forged", user_id: "forged", created_at: "forged", updated_at: "forged" });
    for (const key of ["id", "user_id", "created_at", "updated_at"]) expect(data).not.toHaveProperty(key);
  });
  it("inserts only editable fields plus the signed-in user id", () => {
    const userId = "71b5a74d-8b18-405b-a53f-a3b0366b61a4";
    const data = profileInsert({ ...valid, user_id: "forged", id: "forged", created_at: "forged", updated_at: "forged" }, userId);
    expect(data.user_id).toBe(userId);
    expect(Object.keys(data).sort()).toEqual([...Object.keys(valid), "user_id"].sort());
  });
});
