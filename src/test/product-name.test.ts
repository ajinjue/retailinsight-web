import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const oldProductName = ["Retail", "Insight"].join("");

function productionSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : productionSourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("product name", () => {
  it("keeps the old name out of visible source, page titles and the README", () => {
    const root = process.cwd();
    const files = [...productionSourceFiles(resolve(root, "src")), resolve(root, "README.md")];
    const offenders = files
      .filter((file) => readFileSync(file, "utf8").includes(oldProductName))
      .map((file) => relative(root, file));
    expect(offenders).toEqual([]);
  });
});
