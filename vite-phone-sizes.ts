/*
 * Smaller, neater text on phones without touching the components. Screens set sizes like
 * `text-[13px]` and `text-p-body`, so after Tailwind writes the CSS this plugin adds, next to every
 * font size rule, a phone twin (under 640px wide) with the size scaled down. Nothing goes below 11px,
 * so small print stays readable. Sizes inside media queries (sm:, md: ...) only apply on bigger
 * screens anyway, so they are left alone. Icons and spacing are scaled in index.css ("Phones").
 */
import postcss, { type Rule } from 'postcss';
import type { Plugin } from 'vite';

export const PHONE = '(max-width: 639px)';
const FLOOR = 11;

/** The phone size for a size in px: body text a little smaller, headings a little more. */
export function phoneSize(px: number): number {
  if (px <= FLOOR) return px;
  const scaled = px <= 16 ? px * 0.9 : px * 0.86;
  return Math.max(FLOOR, Math.round(scaled * 2) / 2);
}

function toPx(value: string, theme: Map<string, string>): number | null {
  const v = value.trim().replace(/^var\((--text-[\w-]+)\)$/, (w, name) => theme.get(name) ?? w);
  const m = /^(\d*\.?\d+)(px|rem)$/.exec(v);
  if (!m) return null;
  return parseFloat(m[1]) * (m[2] === 'rem' ? 16 : 1);
}

/** Only plain rules, maybe inside @layer: not inside media queries, @supports or nested rules. */
function plain(rule: Rule) {
  for (let p = rule.parent; p && p.type !== 'root'; p = p.parent) {
    if (p.type === 'rule') return false;
    if (p.type === 'atrule' && (p as postcss.AtRule).name !== 'layer') return false;
  }
  return true;
}

export function addPhoneSizes(source: string): string {
  const css = postcss.parse(source);
  const theme = new Map<string, string>();
  css.walkDecls(/^--text-/, (d) => {
    if (!/--(line-height|letter-spacing|font-weight)$/.test(d.prop)) theme.set(d.prop, d.value.trim());
  });
  css.walkRules((rule) => {
    if (!plain(rule) || /(^|,)\s*(:root|:host)\b/.test(rule.selector)) return;
    rule.each((d) => {
      if (d.type !== 'decl' || d.prop !== 'font-size') return;
      const px = toPx(d.value, theme);
      if (px === null) return;
      const small = phoneSize(px);
      if (small === px) return;
      const twin = postcss.rule({ selector: rule.selector, nodes: [postcss.decl({ prop: 'font-size', value: `${small}px`, important: d.important })] });
      rule.after(postcss.atRule({ name: 'media', params: PHONE, nodes: [twin] }));
    });
  });
  return css.toString();
}

/** Runs after Tailwind on every stylesheet. */
export function phoneSizes(): Plugin {
  return {
    name: 'gracefields-phone-sizes',
    enforce: 'pre',
    transform: {
      filter: { id: { include: [/\.css(?:\?.*)?$/], exclude: [/[?&](?:raw|url)\b/] } },
      handler(code) {
        return { code: addPhoneSizes(code), map: null };
      },
    },
  };
}
