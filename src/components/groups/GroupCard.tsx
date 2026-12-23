import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { CalendarCheck, Clock, Eye, MapPin, MessageSquare, MoreVertical, Settings2 } from 'lucide-react';
import { Group } from '../../data/groupsData';
import {
  AvatarStack,
  GroupCover,
  GroupIconBadge,
  GroupStatusPill,
  GroupTypePill,
  MemberAvatar,
  scheduleLabel,
} from './groupUi';

export type GroupCardAction = 'view' | 'attendance' | 'message' | 'settings';

interface GroupCardProps {
  group: Group;
  onOpen: (group: Group, action?: GroupCardAction) => void;
}

function CardMenu({ group, onAction, light }: { group: Group; onAction: (a: GroupCardAction) => void; light: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const items: { action: GroupCardAction; label: string; icon: typeof Eye; disabled?: boolean }[] = [
    { action: 'view', label: 'View group', icon: Eye },
    { action: 'attendance', label: 'Take attendance', icon: CalendarCheck, disabled: group.status !== 'Active' },
    { action: 'message', label: 'Message group', icon: MessageSquare },
    { action: 'settings', label: 'Settings', icon: Settings2 },
  ];

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`More actions for ${group.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${
          light ? 'bg-white/30 text-[#1B2A4E] hover:bg-white/45' : 'bg-white/20 text-white hover:bg-white/30'
        }`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-9 z-30 w-48 rounded-[14px] bg-white p-1.5 shadow-[0_14px_32px_rgba(27,42,78,0.18)] ring-1 ring-[#E6EAF2]">
          {items.map((it) => (
            <button
              key={it.action}
              type="button"
              role="menuitem"
              disabled={it.disabled}
              onClick={() => {
                setOpen(false);
                onAction(it.action);
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8] disabled:opacity-40"
            >
              <it.icon className="h-4 w-4 text-[#2B4373]" />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Group card in the same language as the person card: type coloured cover, overlapping icon, stats row. */
export function GroupCard({ group, onOpen }: GroupCardProps) {
  const leader = group.leaders.find((l) => l.role === 'Leader' && !l.end);
  const lightCover = group.type === 'Homecell';
  const inactive = group.status !== 'Active';

  const handleKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(group);
  };

  return (
    <article
      tabIndex={0}
      aria-label={`${group.name}, open group`}
      onClick={() => onOpen(group)}
      onKeyDown={handleKey}
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-[#F5F7FB] shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2 ${
        group.status === 'Closed' ? 'grayscale-[0.6]' : ''
      }`}
    >
      <GroupCover id={group.id} type={group.type} accent={group.accent} />
      <div className="absolute left-2.5 top-2.5">
        <CardMenu group={group} light={lightCover} onAction={(a) => onOpen(group, a)} />
      </div>
      {inactive && (
        <span className="absolute right-0 top-3 rounded-l-full bg-white/80 py-1 pr-3.5 pl-3 text-[11px] font-bold text-[#1B2A4E]">{group.status}</span>
      )}
      <div className="absolute left-4 top-[48px]">
        <GroupIconBadge type={group.type} icon={group.icon} accent={group.accent} size={58} />
      </div>

      <div className="flex flex-1 flex-col px-4 pt-10 pb-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-tight text-[#1B2A4E]">{group.name}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <GroupTypePill type={group.type} />
              {inactive && <GroupStatusPill status={group.status} />}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(group);
            }}
            className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[12px] font-bold transition-colors ${
              lightCover ? 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]' : 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]'
            }`}
          >
            View
          </button>
        </div>

        <p className="mt-2.5 flex min-w-0 items-center gap-2.5 text-[12px] text-[#5C636B]">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{group.branch}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{scheduleLabel(group)}</span>
          </span>
        </p>

        <div className="mt-3 mb-4 flex items-center justify-between gap-2">
          {leader ? (
            <span className="flex min-w-0 items-center gap-2">
              <MemberAvatar name={leader.name} initials={leader.initials} size={28} />
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-bold text-[#1B2A4E]">{leader.name}</span>
                <span className="block text-[10.5px] font-semibold text-[#8A919A]">Leader</span>
              </span>
            </span>
          ) : (
            <span className="text-[12px] font-semibold text-[#945B12]">No leader</span>
          )}
          <AvatarStack people={group.members.filter((m) => m.id !== leader?.memberId)} total={group.memberCount - (leader ? 1 : 0)} size={26} />
        </div>

        <div className="mt-auto grid grid-cols-3 gap-2 border-t border-[#E8EBF1] pt-3">
          {[
            { label: 'Members', value: group.memberCount.toLocaleString('en-GH') },
            { label: 'Avg attendance', value: group.status === 'Paused' ? '—' : `${group.avgAttendance}%` },
            { label: 'Last meeting', value: group.lastMeeting },
          ].map((s) => (
            <div key={s.label} className="min-w-0">
              <p className="truncate text-[14px] font-extrabold tabular-nums text-[#1B2A4E]">{s.value}</p>
              <p className="truncate text-[10.5px] font-semibold text-[#8A919A]">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}
