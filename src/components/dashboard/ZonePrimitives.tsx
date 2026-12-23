import { ReactNode, useEffect, useRef, useState } from 'react';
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

export function RevealZone({
  children,
  className = '',
  immediate = false,
  forceVisible = false,
}: {
  children: ReactNode;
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
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '120px 0px 120px 0px' },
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
      {children}
    </div>
  );
}
