import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "..");
const TOKENS_FILE = join(SRC, "theme", "tokens.css");

// CSS's named colors. `transparent` and `currentColor` aren't colors of their own, so they're allowed.
const NAMED_COLORS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
  burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan
  darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred
  darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink
  deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold
  goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush
  lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey
  lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
  limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen
  mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise
  palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue
  saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow
  springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(
    /\s+/,
  ),
);

const COLOR_FUNCTION = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const HEX = /#[0-9a-f]{3,8}\b/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : sourceFiles(path);
    const isSource = /\.(css|ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource && path !== TOKENS_FILE ? [path] : [];
  });
}

function withoutComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const QUOTED = /(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1/g;
// A color prop or style key, such as fill="…", stroke: "…" or background: "…".
const COLOR_PROP =
  /\b(?:fill|stroke|color|background\w*|border\w*|outline\w*|stopColor|floodColor)\s*[:=]\s*\{?\s*(["'`])([^"'`]*)\1/gi;

const isNamedColor = (word: string) => NAMED_COLORS.has(word.trim().toLowerCase());
const isColorCode = (value: string) => HEX.test(value) || COLOR_FUNCTION.test(value);

/** In CSS, any word of a declaration's value can be a color. */
function cssColors(text: string): string[] {
  const values = [...text.matchAll(/[\w-]+\s*:\s*([^;{}]+);/g)].map((m) => m[1]);
  return values.filter((value) => isColorCode(value) || value.split(/[^a-zA-Z]+/).some(isNamedColor));
}

/** In TypeScript, a color code in any string, or a named color given to a color prop. Prose and class names don't count. */
function scriptColors(text: string): string[] {
  const codes = [...text.matchAll(QUOTED)].map((m) => m[2]).filter(isColorCode);
  const names = [...text.matchAll(COLOR_PROP)].map((m) => m[2]).filter(isNamedColor);
  return [...codes, ...names];
}

function colorLiterals(path: string): string[] {
  const text = withoutComments(readFileSync(path, "utf8"));
  return path.endsWith(".css") ? cssColors(text) : scriptColors(text);
}

type Mode = "light" | "dark";
type Tokens = Record<string, string>;

function tokenBlock(css: string, selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`tokens.css has no ${selector} block`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const css = withoutComments(readFileSync(TOKENS_FILE, "utf8"));
const LIGHT = tokenBlock(css, ":root");
const DARK_ONLY = tokenBlock(css, ':root[data-theme="dark"]');
const MODES: Record<Mode, Tokens> = { light: LIGHT, dark: { ...LIGHT, ...DARK_ONLY } };

/** A token's color in a mode, following var() to the token it names. */
function colorOf(mode: Mode, token: string): string {
  const value = MODES[mode][token];
  if (value === undefined) throw new Error(`No ${token} in ${mode} mode`);
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  return alias ? colorOf(mode, alias[1]) : value;
}

/** Red, green and blue from 0 to 1, for a solid #rrggbb or hsl() color. */
function channels(color: string): number[] {
  if (/^#[0-9a-f]{6}$/i.test(color)) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const hsl = /^hsl\(([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%\)$/.exec(color);
  if (!hsl) throw new Error(`${color} is not a solid color`);
  const [h, s, l] = [Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100];
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
}

/** WCAG relative luminance and contrast ratio. */
function luminance(color: string): number {
  const [r, g, b] = channels(color).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(mode: Mode, text: string, fill: string): number {
  const [hi, lo] = [luminance(colorOf(mode, text)), luminance(colorOf(mode, fill))].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["--page", "--panel", "--raised", "--column", "--late-tint"];
const TINTS = ["--tint-primary", "--tint-secondary", "--tint-tertiary", "--tint-info", "--tint-alert", "--tint-won"];
const TEXT_ON_TINT: [string, string][] = [
  ["--primary-text", "--tint-primary"],
  ["--secondary-text", "--tint-secondary"],
  ["--tertiary-text", "--tint-tertiary"],
  ["--info-text", "--tint-info"],
  ["--alert-text", "--tint-alert"],
  ["--alert-text", "--late-tint"],
];

/** Every text and fill pair from the spec's token table that small text must pass at 4.5:1. */
const SMALL_TEXT: [string, string][] = [
  ...["--ink", "--ink-muted"].flatMap((ink) => [...SURFACES, ...TINTS].map((fill): [string, string] => [ink, fill])),
  ...TEXT_ON_TINT.flatMap(([text, tint]): [string, string][] => [
    [text, "--panel"],
    [text, tint],
  ]),
  ...["--primary", "--secondary", "--tertiary", "--lost"].map((fill): [string, string] => ["--fill-ink", fill]),
  ["--won-ink", "--won"],
  ["--on-strong", "--danger"],
  ["--on-strong", "--danger-hover"],
  ["--on-strong", "--feature"],
  ["--on-strong", "--sidebar"],
  ["--sidebar-ink", "--sidebar"],
  ["--sidebar-ink", "--feature"],
  ["--message-text", "--message-bg"],
];

/** White bold 14px and up on Cerulean and Raspberry, which decision 2 holds to 3:1. */
const LARGE_TEXT: [string, string][] = [
  ["--on-strong", "--info"],
  ["--on-strong", "--alert"],
];

// Light values can't change (light mode looks as it did before dark mode). Muted ink on
// --tint-won is 4.31:1 there, but nothing draws them together: --tint-won backs only the
// Won column, which has no expected-revenue line, and the funnel's connector, which has no text.
const UNUSED_IN_LIGHT = new Set(["--ink-muted on --tint-won"]);

function failures(mode: Mode, pairs: [string, string][], minimum: number): string[] {
  return pairs
    .map(([text, fill]) => ({ pair: `${text} on ${fill}`, ratio: contrast(mode, text, fill) }))
    .filter(({ pair, ratio }) => ratio < minimum && !(mode === "light" && UNUSED_IN_LIGHT.has(pair)))
    .map(({ pair, ratio }) => `${pair}: ${ratio.toFixed(2)}:1`);
}

describe("color tokens", () => {
  it("names no color outside tokens.css", () => {
    const found = sourceFiles(SRC).flatMap((path) =>
      colorLiterals(path).map((value) => `${relative(SRC, path)}: ${value.trim()}`),
    );
    expect(found).toEqual([]);
  });

  it("gives every dark token a light value too", () => {
    expect(Object.keys(DARK_ONLY).filter((token) => !(token in LIGHT))).toEqual([]);
  });

  it("sets the browser's color scheme for each mode", () => {
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light;/);
    expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark;/);
  });

  it.each<Mode>(["light", "dark"])("meets 4.5:1 for small text in %s mode", (mode) => {
    expect(failures(mode, SMALL_TEXT, 4.5)).toEqual([]);
  });

  it.each<Mode>(["light", "dark"])("meets 3:1 for large white bold text in %s mode", (mode) => {
    expect(failures(mode, LARGE_TEXT, 3)).toEqual([]);
  });

  it("keeps the light values of the colors the app had before dark mode", () => {
    expect([LIGHT["--page"], LIGHT["--panel"], LIGHT["--ink"], LIGHT["--won"]]).toEqual([
      "#f0f4f5",
      "#ffffff",
      "#073b4c",
      "#073b4c",
    ]);
  });

  it("uses the brand skill's dark surfaces", () => {
    expect([
      colorOf("dark", "--page"),
      colorOf("dark", "--panel"),
      colorOf("dark", "--ink"),
      colorOf("dark", "--feature"),
    ]).toEqual(["#04232e", "#000000", "#cdd8db", "#000000"]);
    expect(colorOf("dark", "--sidebar")).toBe(colorOf("light", "--sidebar"));
  });
});
