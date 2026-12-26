import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface PrayerModeItem {
  id: string;
  title: string;
  text: string;
}

/** Full screen, one request at a time, large text, Next. `onPrayed` records completion for Special Tuesday. */
export function PrayerMode({ items, onClose, onPrayed }: { items: PrayerModeItem[]; onClose: () => void; onPrayed?: (id: string) => void }) {
  const [i, setI] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), [i]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const item = items[i];
  const last = i >= items.length - 1;
  const go = () => (last ? onClose() : setI(i + 1));
  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-[#1B2A4E] text-white" role="dialog" aria-modal="true" aria-label="Prayer mode" data-prayer-mode>
      <div className="flex items-center justify-between px-6 py-4">
        <p className="text-[14px] font-bold text-white/70" data-prayer-count>
          {items.length ? `${i + 1} of ${items.length}` : 'Nothing to pray for'}
        </p>
        <button type="button" onClick={onClose} aria-label="Close prayer mode" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]">
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 text-center">
        {item && (
          <>
            <p className="text-[18px] font-bold text-[#A6CE39]" data-prayer-title>
              {item.title}
            </p>
            <p className="mt-6 max-w-[760px] text-[28px] font-semibold leading-snug sm:text-[36px]" data-prayer-text>
              {item.text}
            </p>
          </>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-3 px-6 pb-8">
        {item && onPrayed && (
          <button
            type="button"
            onClick={() => {
              onPrayed(item.id);
              go();
            }}
            className="h-14 min-w-[160px] rounded-[14px] bg-[#A6CE39] px-6 text-[16px] font-bold text-[#1B2A4E]"
            data-prayed
          >
            Prayed
          </button>
        )}
        <button ref={next} type="button" onClick={go} className={`h-14 min-w-[160px] rounded-[14px] px-6 text-[16px] font-bold ${onPrayed ? 'border border-white/40 text-white' : 'bg-[#A6CE39] text-[#1B2A4E]'}`} data-prayer-next>
          {last ? 'Finish' : 'Next'}
        </button>
      </div>
    </div>
  );
}
