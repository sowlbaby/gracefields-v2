import { ReactNode, startTransition, useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface SectionTitleProps {
  id?: string;
  title: string;
  meta?: ReactNode;
  seeAllLabel?: string;
  onSeeAll?: () => void;
}

export function SectionTitle({
  id,
  title,
  meta,
  seeAllLabel = 'See all',
  onSeeAll,
}: SectionTitleProps) {
  return (
    <div
      id={id}
      className="flex flex-wrap items-center justify-between gap-3 pt-2"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="text-[18px] font-bold tracking-tight text-[#1B2A4E]">
          {title}
        </h2>
        {meta}
      </div>
      {onSeeAll && (
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[#2B4373] transition-colors hover:bg-[#E8ECF5] hover:text-[#1B2A4E]"
        >
          {seeAllLabel}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  action?: ReactNode;
  dark?: boolean;
}

export function CardHeader({ title, action, dark = false }: CardHeaderProps) {
  return (
    <div
      className={`mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${
        dark ? 'border-white/15' : 'border-[#D6DCE8]'
      }`}
    >
      <h3
        className={`text-[16px] font-semibold leading-snug ${
          dark ? 'text-white' : 'text-[#1B2A4E]'
        }`}
      >
        {title}
      </h3>
      {action}
    </div>
  );
}

export function CardSkeleton({ className = 'h-36' }: { className?: string }) {
  return (
    <div
      className={`gf-dash-card animate-pulse p-6 ${className}`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-4">
        <div className="h-11 w-11 shrink-0 rounded-[12px] bg-[#E8ECF5]" />
        <div className="flex-1 space-y-2.5">
          <div className="h-4 w-1/3 rounded-full bg-[#E8ECF5]" />
          <div className="h-6 w-2/3 rounded-full bg-[#EEF1F7]" />
        </div>
      </div>
      <div className="mt-5 h-2.5 w-full rounded-full bg-[#F2F4F8]" />
    </div>
  );
}

/**
 * A dashboard section that fades in as it nears the screen. Pass a function as children to build the
 * heavy part only then (`visible` is false until the section is near), so opening the dashboard does
 * not render every chart and list at once.
 */
export function RevealZone({
  children,
  className = '',
  immediate = false,
  forceVisible = false,
}: {
  children: ReactNode | ((visible: boolean) => ReactNode);
  className?: string;
  immediate?: boolean;
  forceVisible?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(immediate || forceVisible);

  useEffect(() => {
    if (forceVisible && !visible) {
      setVisible(true);
    }
  }, [forceVisible, visible]);

  useEffect(() => {
    if (immediate || visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          // Building a section is not urgent, so it never holds up scrolling or a tap.
          startTransition(() => setVisible(true));
          observer.disconnect();
        }
      },
      // A short lead: enough to build a section as it scrolls in, without building ones a phone cannot see yet.
      { threshold: 0.02, rootMargin: '150px 0px 150px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate, visible]);

  return (
    <div
      ref={ref}
      className={`transition-all duration-300 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
      } ${className}`}
    >
      {typeof children === 'function' ? children(visible) : children}
    </div>
  );
}

/** Tangent at each point for a monotone curve (the same curve as d3's curveMonotoneX, Recharts' "monotone"). */
function monotoneTangents(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const h = xs.slice(1).map((x, i) => x - xs[i]);
  const s = h.map((hi, i) => (ys[i + 1] - ys[i]) / hi);
  const t = new Array<number>(n);
  for (let i = 1; i < n - 1; i++) {
    const p = (s[i - 1] * h[i] + s[i] * h[i - 1]) / (h[i - 1] + h[i]);
    t[i] = (Math.sign(s[i - 1]) + Math.sign(s[i])) * Math.min(Math.abs(s[i - 1]), Math.abs(s[i]), 0.5 * Math.abs(p)) || 0;
  }
  t[0] = n > 2 ? (3 * s[0] - t[1]) / 2 : s[0];
  t[n - 1] = n > 2 ? (3 * s[n - 2] - t[n - 2]) / 2 : s[n - 2];
  return t;
}

/**
 * A small trend line with a soft fill, as plain SVG. The first screen uses it instead of the chart
 * library, which then downloads only when a section with a full chart is opened.
 */
export function Sparkline({ values, color, id }: { values: number[]; color: string; id: string }) {
  if (values.length < 2) return null;
  const w = 100;
  const h = 34;
  const top = 2;
  const max = Math.max(...values) || 1;
  const xs = values.map((_, i) => (i / (values.length - 1)) * w);
  const ys = values.map((v) => top + (1 - v / max) * (h - top));
  const t = monotoneTangents(xs, ys);
  let line = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < xs.length - 1; i++) {
    const d = (xs[i + 1] - xs[i]) / 3;
    line += ` C${xs[i] + d},${ys[i] + d * t[i]} ${xs[i + 1] - d},${ys[i + 1] - d * t[i + 1]} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0.01} />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
