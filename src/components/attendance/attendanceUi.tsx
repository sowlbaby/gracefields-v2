import { ComponentType } from 'react';
import { ClipboardCheck, Hash, ScanLine, Smartphone, Upload } from 'lucide-react';
import {
  CheckInMethod,
  METHOD_MIX_COLORS,
  MethodMix,
  ServiceStatus,
} from '../../data/attendanceData';

export const METHOD_ICONS: Record<CheckInMethod, ComponentType<{ className?: string }>> = {
  'Self check in': Smartphone,
  'Usher desk': ScanLine,
  'Roll call': ClipboardCheck,
  Headcount: Hash,
  Import: Upload,
};

export function MethodIcons({ methods }: { methods: CheckInMethod[] }) {
  return (
    <span className="flex items-center gap-1">
      {methods.map((m) => {
        const Icon = METHOD_ICONS[m];
        return (
          <span
            key={m}
            title={m}
            aria-label={m}
            className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F2F4F8] text-[#2B4373]"
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
        );
      })}
    </span>
  );
}

export function ServiceStatusPill({ status }: { status: ServiceStatus }) {
  if (status === 'Open') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#3BA776]/[0.12] px-3 py-1 text-xs font-semibold leading-none text-[#246E4C]">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3BA776] opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#3BA776]" />
        </span>
        Open now
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold leading-none ${
        status === 'Upcoming' ? 'bg-[#E8ECF5] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#5C636B]'
      }`}
    >
      {status}
    </span>
  );
}

const AVATAR_TONES = [
  'bg-[#E8ECF5] text-[#1B2A4E]',
  'bg-[#F1F8E0] text-[#4A6114]',
  'bg-[#FDF1E1] text-[#945B12]',
  'bg-[#EEEBFA] text-[#4B3FA8]',
  'bg-[#E3F4F2] text-[#1D6E66]',
];

export function Avatar({ initials, name, size = 40 }: { initials: string; name: string; size?: number }) {
  const tone = AVATAR_TONES[name.length % AVATAR_TONES.length];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${tone}`}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function MethodMixBar({ mix }: { mix: MethodMix }) {
  const parts = (Object.keys(mix) as (keyof MethodMix)[]).filter((k) => mix[k] > 0);
  const title = parts.map((k) => `${METHOD_MIX_COLORS[k].label} ${mix[k]}%`).join(' · ');
  return (
    <div className="flex h-2 w-28 overflow-hidden rounded-full bg-[#EEF1F6]" title={title} aria-label={title}>
      {parts.map((k) => (
        <span key={k} style={{ width: `${mix[k]}%`, backgroundColor: METHOD_MIX_COLORS[k].color }} />
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#EEF1F6]" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex h-14 animate-pulse items-center gap-3">
          <span className="h-9 w-9 rounded-full bg-[#EEF1F6]" />
          <span className="h-3 flex-1 rounded bg-[#EEF1F6]" />
          <span className="h-3 w-16 rounded bg-[#EEF1F6]" />
        </div>
      ))}
    </div>
  );
}

export const softTileClass = 'rounded-[12px] border border-[#E8EBF1] bg-[#F7F8FB]';
