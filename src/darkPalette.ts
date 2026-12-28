/*
 * Dark partners for the app's colours, shared by the build step (vite-dark-mode.ts, for CSS)
 * and the page (darkInline.ts, for colours set in inline styles). Light surfaces go dark,
 * dark text goes light, light lines go dim; brand colours, solid status colours and the navy
 * bands keep their colour.
 */

export type Kind = 'bg' | 'text' | 'line' | 'shadow';
export type Oklch = { l: number; c: number; h: number; a: number };

// ---- colour maths (sRGB <-> OKLCH) ----

function fromOklab(L: number, A: number, B: number, a: number): Oklch {
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180) / Math.PI, a };
}

export function parseHex(hex: string): Oklch | null {
  let s = hex.slice(1);
  if (s.length === 3 || s.length === 4) s = [...s].map((x) => x + x).join('');
  if (s.length !== 6 && s.length !== 8) return null;
  const n = (i: number) => parseInt(s.slice(i, i + 2), 16) / 255;
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [lin(n(0)), lin(n(2)), lin(n(4))];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q;
  return fromOklab(L, A, B, s.length === 8 ? n(6) : 1);
}

const byteHex = (v: number) => Math.round(v).toString(16).padStart(2, '0');

/** `#hex`, `rgb(...)` (how the browser reports inline styles) or `oklab(...)` (Tailwind's opacity form). */
export function parseColour(token: string): Oklch | null {
  if (token.startsWith('#')) return parseHex(token);
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(token);
  if (rgb) {
    const a = rgb[4] === undefined ? 1 : parseFloat(rgb[4]) / (rgb[5] ? 100 : 1);
    return parseHex('#' + [rgb[1], rgb[2], rgb[3]].map((x) => byteHex(parseFloat(x))).join('') + (a < 1 ? byteHex(a * 255) : ''));
  }
  const m = /^oklab\(\s*([\d.]+)(%?)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(token);
  if (!m) return null;
  const L = parseFloat(m[1]) / (m[2] ? 100 : 1);
  const a = m[5] === undefined ? 1 : parseFloat(m[5]) / (m[6] ? 100 : 1);
  return fromOklab(L, parseFloat(m[3]), parseFloat(m[4]), a);
}

function toHex({ l, c, h, a }: Oklch): string {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const byte = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');
  const enc = (v: number) => byte(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  return '#' + rgb.map(enc).join('') + (a < 1 ? byte(a) : '');
}

// Greys pick up a little navy so dark surfaces feel like the brand, not plain black.
const NAVY_HUE = 265;
const cool = (c: number, h: number) => (c < 0.01 ? { c: 0.014, h: NAVY_HUE } : { c, h });

/** The dark partner of one colour, or null to keep it. */
export function darkColour(col: Oklch, kind: Kind): string | null {
  const { l, c, h, a } = col;
  // Shadows stay soft and dark; only solid ones (the sidebar cut in, drawn in the page colour) follow the page.
  if (kind === 'shadow') return a < 0.9 ? null : darkColour(col, 'bg');
  const vivid = c >= 0.08;

  if (kind === 'bg') {
    // See-through white is a glass layer on the navy bands: keep it.
    if (a < 0.9 && l > 0.9) return null;
    // A faint navy wash (hover rows) becomes a faint white wash. Heavier ones are backdrops: keep.
    if (a <= 0.2 && l < 0.55 && !vivid) return toHex({ l: 1, c: 0, h: 0, a });
    if (vivid || l < 0.55) return null;
    // Cards sit above the page, so plain white ends up a step lighter than the page.
    const nl = l > 0.995 ? 0.27 : 0.19 + (1 - l) * 0.6;
    const t = cool(Math.min(c * 1.2, 0.05), h);
    return toHex({ l: nl, ...t, a });
  }
  if (kind === 'text') {
    if (l >= 0.6) return null;
    return toHex({ l: Math.min(0.96, 1.1 - l * 0.8), c: c < 0.1 ? c * 0.7 : Math.min(c, 0.14), h, a });
  }
  if (vivid || l < 0.7) return null;
  return toHex({ l: 0.3 + (1 - l) * 0.5, ...cool(Math.min(c, 0.04), h), a });
}
