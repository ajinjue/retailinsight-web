import { describe, expect, it } from "vitest";
import { safeSignInRedirect } from "@/lib/sign-in-redirect";
import { Route } from "@/routes/sign-in";

const origin = "https://retailinsight-web.lovable.app";
describe("sign-in redirect safety", () => {
  it.each(["//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)", "https://evil.com", "/\n/evil.com", "/path\u0000", "/path\u007f", "", undefined])("rejects unsafe redirect %s", (value) => {
    expect(safeSignInRedirect(value, origin)).toBe("/dashboard");
  });
  it("preserves a valid same-origin path and query string", () => {
    expect(safeSignInRedirect("/data/dataset?tab=versions&from=analyst", origin)).toBe("/data/dataset?tab=versions&from=analyst");
  });
  it("uses the same guard in the actual sign-in route", () => {
    const validate = Route.options.validateSearch;
    if (typeof validate !== "function") throw new Error("Missing search validator");
    expect(validate({ redirect: "/\\evil.com" })).toEqual({ redirect: "/dashboard" });
    expect(validate({ redirect: "/insights?sort=newest" })).toEqual({ redirect: "/insights?sort=newest" });
  });
});