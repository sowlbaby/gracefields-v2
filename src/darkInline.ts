import { darkColour, type Kind, parseColour } from './darkPalette';

/*
 * The build step darkens colours in CSS. Some colours are set from code instead (card themes,
 * chart tooltips, chart grid lines), so while dark mode is on this swaps those too, and puts the
 * originals back when it is turned off. Drawings are left alone: only inline styles, and SVG
 * attributes inside charts, are touched.
 */

const STYLE_PROPS: [string, Kind][] = [
  ['background-color', 'bg'],
  ['color', 'text'],
  ['border-color', 'line'],
  ['border-top-color', 'line'],
  ['border-right-color', 'line'],
  ['border-bottom-color', 'line'],
  ['border-left-color', 'line'],
];
const CHART = '.recharts-wrapper';

// What each element had before, and what we wrote, so we can undo and skip our own writes.
const originals = new WeakMap<Element, Map<string, string>>();
const written = new WeakMap<Element, Map<string, string>>();
const touched = new Set<Element>();

const swap = (value: string, kind: Kind) => {
  const col = value && parseColour(value.trim());
  return col ? darkColour(col, kind) : null;
};

function remember(el: Element, key: string, before: string, after: string) {
  if (!originals.has(el)) originals.set(el, new Map());
  if (!written.has(el)) written.set(el, new Map());
  // Only called when the value is not ours, so it is the current original.
  originals.get(el)!.set(key, before);
  written.get(el)!.set(key, after);
  touched.add(el);
  if (touched.size > 4000) for (const t of touched) if (!t.isConnected) touched.delete(t);
}

function darken(el: Element) {
  const mine = written.get(el);
  if (el instanceof HTMLElement || el instanceof SVGElement) {
    for (const [prop, kind] of STYLE_PROPS) {
      const v = el.style.getPropertyValue(prop);
      if (!v || mine?.get(prop) === v) continue;
      const dark = swap(v, kind);
      if (!dark) continue;
      remember(el, prop, v, dark);
      el.style.setProperty(prop, dark);
      written.get(el)!.set(prop, el.style.getPropertyValue(prop));
    }
  }
  if (el instanceof SVGElement && el.closest(CHART)) {
    for (const attr of ['fill', 'stroke']) {
      const v = el.getAttribute(attr);
      if (!v || mine?.get('@' + attr) === v) continue;
      // Dark series and labels lighten like text; light grid lines dim; light fills (tooltip cursor) go dark.
      const col = parseColour(v.trim());
      if (!col) continue;
      const kind: Kind = el.tagName === 'text' || el.tagName === 'tspan' || col.l < 0.55 ? 'text' : attr === 'stroke' ? 'line' : 'bg';
      const dark = darkColour(col, kind);
      if (!dark) continue;
      remember(el, '@' + attr, v, dark);
      el.setAttribute(attr, dark);
    }
  }
}

function darkenTree(root: Element) {
  darken(root);
  root.querySelectorAll('[style], .recharts-wrapper [fill], .recharts-wrapper [stroke]').forEach(darken);
}

function restore() {
  for (const el of touched) {
    for (const [key, v] of originals.get(el) ?? []) {
      if (key.startsWith('@')) el.setAttribute(key.slice(1), v);
      else (el as HTMLElement).style.setProperty(key, v);
    }
    originals.delete(el);
    written.delete(el);
  }
  touched.clear();
}

let observer: MutationObserver | null = null;

export function setInlineDark(on: boolean) {
  if (on === !!observer) return;
  if (!on) {
    observer!.disconnect();
    observer = null;
    restore();
    return;
  }
  darkenTree(document.body);
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes') darken(r.target as Element);
      else r.addedNodes.forEach((n) => n instanceof Element && darkenTree(n));
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'fill', 'stroke'] });
}
