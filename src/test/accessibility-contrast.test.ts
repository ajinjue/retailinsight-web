import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles.css", "utf8");
type Colour = [number, number, number];
function token(name: string): Colour {
  const match = css.match(new RegExp(`--${name}: oklch\\(([^)]+)\\)`));
  if (!match) throw new Error(`Missing colour ${name}`);
  const [l = 0, c = 0, h = 0] = match[1]!.split(" ").map(Number);
  return srgb([l, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180)]);
}
// Transparent modifiers retain the foreground colour and alpha-composite in sRGB.
function mix(fg: Colour, bg: Colour, opacity: number): Colour {
  return fg.map((v, i) => v * opacity + bg[i]! * (1 - opacity)) as Colour;
}
function srgb([l, a, b]: Colour): Colour {
  const x = (l + .3963377774 * a + .2158037573 * b) ** 3;
  const y = (l - .1055613458 * a - .0638541728 * b) ** 3;
  const z = (l - .0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621*x - 3.3077115913*y + .2309699292*z,
    -1.2684380046*x + 2.6097574011*y - .3413193965*z,
    -.0041960863*x - .7034186147*y + 1.707614701*z].map(v => Math.max(0, Math.min(1, v)));
  return rgb.map(v => v <= .0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055) as Colour;
}
function luminance(colour: Colour) {
  const rgb = colour.map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return .2126*rgb[0]! + .7152*rgb[1]! + .0722*rgb[2]!;
}
function contrast(a: Colour, b: Colour) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
const white: Colour = [1, 1, 1];
const teal = token("teal");
const surfaces = ["background", "app-bg", "muted", "card"].map(name => [name, token(name)] as const);
const pairs: [string, Colour, Colour][] = [["teal on white", teal, white]];
for (const [name, bg] of surfaces) {
  pairs.push([`teal on ${name}`, teal, bg]);
  for (const opacity of [.05, .1]) pairs.push([`teal on teal/${opacity*100} over ${name}`, teal, mix(teal, bg, opacity)]);
  pairs.push([`white on teal/90 over ${name}`, white, mix(teal, bg, .9)]);
}
pairs.push(["white on teal", white, teal],
  ["inactive tabs", token("muted-foreground"), token("muted")],
  ["active tabs", token("foreground"), token("background")],
  ["sidebar inactive", mix(token("navy-foreground"), token("navy"), .75), token("navy")],
  ["sidebar selected", token("navy-foreground"), mix(white, token("navy"), .1)],
  ["sidebar hover", token("navy-foreground"), mix(white, token("navy"), .05)]);

describe("WCAG colour contrast from the actual design tokens", () => {
  it.each(pairs)("%s has at least 4.5:1 text contrast", (name, fg, bg) => {
    const ratio = contrast(fg, bg);
    console.info(`${name}: ${ratio.toFixed(2)}:1`);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
  it.each(surfaces)("focus ring on %s has at least 3:1 contrast", (_, bg) => {
    expect(contrast(token("ring"), bg)).toBeGreaterThanOrEqual(3);
  });
  it("selected rating icon on its muted hover background has at least 3:1 contrast", () => {
    expect(contrast(teal, token("muted"))).toBeGreaterThanOrEqual(3);
  });
  it("sidebar brand icon has at least 3:1 contrast", () => {
    expect(contrast(token("navy-foreground"), token("navy"))).toBeGreaterThanOrEqual(3);
  });
});
