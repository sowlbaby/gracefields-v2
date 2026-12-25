import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';

/* === Small "i" tooltip — replaces on-screen helper paragraphs === */
export function InfoTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <span
      ref={wrapRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={text}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E8ECF5] text-[#2B4373] transition-colors hover:bg-[#1B2A4E] hover:text-white"
      >
        <Info className="h-3 w-3" strokeWidth={2.5} />
      </button>
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-56 -translate-x-1/2 rounded-[12px] bg-[#1B2A4E] px-3 py-2 text-[11.5px] font-medium leading-snug text-white shadow-[0_10px_28px_rgba(27,42,78,0.28)]"
        >
          {text}
        </span>
      )}
    </span>
  );
}
