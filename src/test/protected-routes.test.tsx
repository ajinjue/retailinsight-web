import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";

describe("protected routes", () => {
  it.each(["/dashboard", "/data", "/data/abc", "/analyst", "/analyst/x", "/insights", "/business-profile", "/settings"])(
    "%s sits behind the _app sign-in gate",
    (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      expect(router.matchRoutes(path).map((m) => m.routeId)).toContain("/_app");
    },
  );
});
