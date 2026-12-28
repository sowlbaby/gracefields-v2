/*
 * Dark mode without touching the components. Screens use hard coded colours like
 * `bg-[#F7F8FB]` and `text-[#1B2A4E]`, so after Tailwind writes the CSS this plugin adds a
 * twin of every colour rule under `html.dark`, with the colour moved to its dark partner:
 * light surfaces go dark, dark text goes light, light lines go dim. Brand colours, solid
 * status colours and the navy bands stay as they are (rules in src/darkPalette.ts).
 * Illustrations keep their own colours, because SVG attributes and images are not CSS rules.
 */
import postcss, { type Declaration, type Rule } from 'postcss';
import type { Plugin } from 'vite';
import { darkColour, type Kind, parseColour, parseHex } from './src/darkPalette';


const DARK = 'html.dark';
// Rules for things that look the same in both themes (the sun and moon switch).
const KEEP = 'gf-theme-switch';

// ---- CSS walk ----

function kindOf(prop: string): Kind | null {
  if (prop.startsWith('--tw-gradient-')) return 'bg';
  if (prop === '--tw-shadow-color' || prop === 'box-shadow') return 'shadow';
  if (prop === '--tw-ring-color' || prop === '--tw-inset-ring-color' || prop === '--tw-outline-color') return 'line';
  if (prop.startsWith('--')) return null;
  if (prop.startsWith('background')) return 'bg';
  if (prop.startsWith('border') || prop.startsWith('outline') || prop === 'column-rule-color') return 'line';
  if (['color', 'fill', 'stroke', 'caret-color', 'text-decoration-color', 'accent-color', '-webkit-text-fill-color'].includes(prop)) return 'text';
  return null;
}

const VAR = /var\((--color-[\w-]+)\)/g;
// A see-through mix, a theme colour, a hex, or an oklab() value.
const COLOUR = /color-mix\(in [a-z]+,\s*(var\(--color-[\w-]+\)|#[0-9a-fA-F]{3,8})\s+([\d.]+)%,\s*transparent\)|var\((--color-[\w-]+)\)|#[0-9a-fA-F]{3,8}\b|oklab\([^)]*\)/g;

/** Splits a selector list on top level commas only, so `:not(a, b)` stays whole. */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    if (ch === '\\') i++;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      out.push(list.slice(start, i));
      start = i + 1;
    }
  }
  out.push(list.slice(start));
  return out;
}

function prefix(selector: string): string {
  return selectors(selector)
    .map((s) => {
      const t = s.trim();
      if (/^html\b/.test(t)) return t.replace(/^html/, DARK);
      if (/^:root\b/.test(t)) return t.replace(/^:root/, ':root.dark');
      return `${DARK} ${t}`;
    })
    .join(', ');
}

const isTheme = (r: Rule) => /(^|,)\s*(:root|:host)\b/.test(r.selector);
const inKeyframes = (n: postcss.Node) => {
  for (let p = n.parent; p; p = p.parent) if (p.type === 'atrule' && /keyframes/.test((p as postcss.AtRule).name)) return true;
  return false;
};
const hasRuleAbove = (n: postcss.Node) => {
  for (let p = n.parent; p; p = p.parent) if (p.type === 'rule') return true;
  return false;
};

/** Class names whose colour is a light, kept brand fill (the lemon buttons). Navy text on them stays navy. */
function keptLightFills(css: postcss.Root, theme: Map<string, string>): string[] {
  const out = new Set<string>();
  css.walkRules((r) => {
    const m = /^\.((?:[^\s:.,\\]|\\.)+)$/.exec(r.selector.trim());
    if (!m || hasRuleAbove(r)) return;
    r.each((d) => {
      if (d.type !== 'decl' || d.prop !== 'background-color') return;
      const v = d.value.replace(VAR, (w, n) => theme.get(n) ?? w).trim();
      const col = /^#[0-9a-fA-F]{3,8}$/.test(v) ? parseHex(v) : null;
      if (col && col.a === 1 && col.l >= 0.65 && darkColour(col, 'bg') === null) out.add(m[1].replace(/\\(.)/g, '$1'));
    });
  });
  return [...out].map((c) => `[class~="${c.replace(/"/g, '\\"')}"]`);
}

function darkValue(d: Declaration, theme: Map<string, string>): string | null {
  const kind = kindOf(d.prop);
  if (!kind) return null;
  const resolve = (token: string) => (token.startsWith('var(') ? theme.get(token.slice(4, -1)) : token);
  let changed = false;
  const value = d.value.replace(COLOUR, (whole, mixed?: string, pct?: string) => {
    const token = resolve(mixed ?? whole);
    const col = token && parseColour(token);
    if (!col) return whole;
    if (mixed) col.a *= parseFloat(pct!) / 100;
    const dark = darkColour(col, kind);
    if (!dark) return whole;
    changed = true;
    return dark;
  });
  return changed ? value : null;
}

export function addDarkRules(source: string): string {
  const css = postcss.parse(source);
  const theme = new Map<string, string>();
  css.walkDecls(/^--color-/, (d) => {
    if (/^#[0-9a-fA-F]{3,8}$/.test(d.value.trim())) theme.set(d.prop, d.value.trim());
  });
  const lightFills = keptLightFills(css, theme);
  const notOnLightFill = lightFills.length ? `:not(${lightFills.join(',')})` : '';

  // Colour declarations grouped by the block that holds them.
  const groups = new Map<postcss.Container, Declaration[]>();
  css.walkDecls((d) => {
    const box = d.parent as postcss.Container;
    if (!box || inKeyframes(d) || (box.type === 'rule' && (isTheme(box as Rule) || (box as Rule).selector.includes(DARK) || (box as Rule).selector.includes(KEEP)))) return;
    const value = darkValue(d, theme);
    if (value === null) return;
    const twin = postcss.decl({ prop: d.prop, value, important: d.important });
    groups.set(box, [...(groups.get(box) ?? []), twin]);
  });

  for (const [box, twins] of groups) {
    // Dark text stays dark on the lemon fills, which keep their colour.
    const textOnly = twins.every((d) => kindOf(d.prop) === 'text');
    const guard = textOnly ? notOnLightFill : '';
    if (box.type === 'rule' && !hasRuleAbove(box)) {
      const rule = box as Rule;
      const selector = selectors(rule.selector)
        .map((s) => (/^\s*\.(?:[\w-]|\\.)+\s*$/.test(s) ? s.trim() + guard : s))
        .join(',');
      rule.after(postcss.rule({ selector: prefix(selector), nodes: twins }));
    } else if (hasRuleAbove(box) || box.type === 'rule') {
      // Nested CSS (Tailwind dev output, e.g. `&:hover { @media (hover: hover) { ... } }`).
      box.append(postcss.rule({ selector: `${DARK} &${guard}`, nodes: twins }));
    }
  }

  css.append(
    postcss.parse(`
${DARK} { color-scheme: dark; }
${DARK} img:not([src$=".svg"]) { filter: brightness(0.92); }
`),
  );
  return css.toString();
}

/** Runs after Tailwind on every stylesheet. */
export function darkMode(): Plugin {
  return {
    name: 'gracefields-dark-mode',
    enforce: 'pre',
    transform: {
      filter: { id: { include: [/\.css(?:\?.*)?$/], exclude: [/[?&](?:raw|url)\b/] } },
      handler(code) {
        return { code: addDarkRules(code), map: null };
      },
    },
  };
}
