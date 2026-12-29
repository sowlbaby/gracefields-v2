import { RefObject, useLayoutEffect } from 'react';

/** Blocks that fade up as they scroll into view. Nested matches are skipped so only the outermost block animates. */
const BLOCK_SELECTOR = [
  '.gf-card',
  '.gf-dash-card',
  '.gf-hero-gradient',
  'article',
  '[data-reveal]',
  'section:not(:has(.gf-card, .gf-dash-card, article))',
].join(', ');

const STAGGER_MS = 55;
const MAX_STAGGER_STEPS = 8;
const COUNT_UP_MS = 900;
const NUMBER_PATTERN = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(\D*)$/;

/** The fade in and count up play for the first page after the app opens; page changes after that show at once. */
const seen = new Set<string>();
export const anyPageSeen = () => seen.size > 0;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Counts big KPI figures (e.g. "2,840", "GHS 184,650", "75%") up from zero. Stops if React rewrites the text meanwhile. Opt out with data-no-count. */
function countUpNumbers(block: HTMLElement) {
  block.querySelectorAll<HTMLElement>('.tabular-nums').forEach((el) => {
    // Codes and identifiers (data-no-count) must never show intermediate values.
    if (el.childElementCount > 0 || el.dataset.gfCounted || el.closest('[data-no-count]')) return;
    if (parseFloat(getComputedStyle(el).fontSize) < 22) return;
    const node = el.firstChild;
    const original = node?.nodeValue?.trim() ?? '';
    const match = original.match(NUMBER_PATTERN);
    if (!node || !match) return;

    const [, prefix, digits, suffix] = match;
    const target = parseFloat(digits.replace(/,/g, ''));
    if (!Number.isFinite(target) || target === 0) return;
    const decimals = digits.includes('.') ? digits.split('.')[1].length : 0;
    const grouped = digits.includes(',');
    el.dataset.gfCounted = 'true';

    const format = (n: number) => {
      const fixed = n.toFixed(decimals);
      return grouped ? Number(fixed).toLocaleString('en-US', { minimumFractionDigits: decimals }) : fixed;
    };

    let written = node.nodeValue;
    const start = performance.now();
    const tick = (now: number) => {
      if (node.nodeValue !== written) return; // React re-rendered; leave its value alone
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      written = t < 1 ? `${prefix}${format(target * eased)}${suffix}` : original;
      node.nodeValue = written;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/**
 * Scroll-reveal for everything rendered inside `rootRef`. Re-scans on `key` change
 * (route) and whenever new nodes mount (tab switches, pagination, filters).
 */
export function useScrollReveal(rootRef: RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || seen.size > 0 || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    // Blocks already on screen when first seen show at once (only their numbers count up), so the first
    // screen paints straight away; blocks further down are hidden then and fade up as they scroll in.
    const unchecked = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => {
            if (!unchecked.has(e.target)) return e.isIntersecting;
            unchecked.delete(e.target);
            if (e.isIntersecting) {
              observer.unobserve(e.target);
              countUpNumbers(e.target as HTMLElement);
            } else {
              e.target.classList.add('gf-reveal');
            }
            return false;
          })
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top ||
              a.boundingClientRect.left - b.boundingClientRect.left,
          );
        if (entries.some((e) => e.isIntersecting)) seen.add(key);
        visible.forEach((entry, i) => {
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          el.style.setProperty('--gf-reveal-delay', `${Math.min(i, MAX_STAGGER_STEPS) * STAGGER_MS}ms`);
          el.classList.add('gf-reveal-in');
          countUpNumbers(el);
          el.addEventListener(
            'animationend',
            () => {
              // Drop the classes so no transform lingers (fixed-position modals live inside cards).
              el.classList.remove('gf-reveal', 'gf-reveal-in');
              el.style.removeProperty('--gf-reveal-delay');
            },
            { once: true },
          );
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 },
    );

    const scan = () => {
      root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR).forEach((el) => {
        if (el.dataset.gfRevealed) return;
        const outer = el.parentElement?.closest(BLOCK_SELECTOR);
        if (outer && root.contains(outer)) return;
        if (el.closest('[role="dialog"], .fixed')) return;
        el.dataset.gfRevealed = 'true';
        unchecked.add(el);
        observer.observe(el);
      });
    };

    scan();
    let frame = 0;
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    });
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      observer.disconnect();
    };
  }, [rootRef, key]);
}
