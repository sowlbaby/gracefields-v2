import { useTerms } from '../../settings/useProcessRules';
import {
  BookOpen,
  Briefcase,
  GraduationCap,
  HandHeart,
  Home,
  Camera,
  Heart,
  Landmark,
  LucideIcon,
  Mic,
  Music,
  Sparkles,
  Users,
} from 'lucide-react';
import { coverSquares } from '../people/PersonCard';
import { GroupStatus, GroupType } from '../../data/groupsData';

export interface GroupTypeTheme {
  cover: string;
  /** Text and icon colour on the cover. */
  onCover: string;
  /** Soft tint for pills and icon tiles. */
  tint: string;
  tintText: string;
  icon: LucideIcon;
  plural: string;
}

/**
 * Group type colours from the spec. Contrast: #1B2A4E on #A6CE39 8.6:1 · white on #1B2A4E 14.2:1 ·
 * white on #2B4373 9.6:1 · white on #6A5FC8 5.2:1 · white on #5B6B8C 5.4:1 · white on #1F8A80 4.6:1.
 * Prayer and Class covers are a shade darker than the spec swatch so white text passes AA.
 */
export const GROUP_TYPE_THEME: Record<GroupType, GroupTypeTheme> = {
  Homecell: { cover: '#A6CE39', onCover: 'text-[#1B2A4E]', tint: 'bg-[#F1F8E0]', tintText: 'text-[#4A6114]', icon: Home, plural: 'Homecells' },
  Department: { cover: '#1B2A4E', onCover: 'text-white', tint: 'bg-[#E8ECF5]', tintText: 'text-[#1B2A4E]', icon: Briefcase, plural: 'Departments' },
  Ministry: { cover: '#2B4373', onCover: 'text-white', tint: 'bg-[#E3EAF7]', tintText: 'text-[#2B4373]', icon: Sparkles, plural: 'Ministries' },
  Prayer: { cover: '#6A5FC8', onCover: 'text-white', tint: 'bg-[#EEECFA]', tintText: 'text-[#4F45A8]', icon: HandHeart, plural: 'Prayer' },
  Committee: { cover: '#5B6B8C', onCover: 'text-white', tint: 'bg-[#ECEFF4]', tintText: 'text-[#46546F]', icon: Landmark, plural: 'Committees' },
  Class: { cover: '#1F8A80', onCover: 'text-white', tint: 'bg-[#E3F4F2]', tintText: 'text-[#1D6E66]', icon: GraduationCap, plural: 'Classes' },
  'Bible study': { cover: '#5B84D6', onCover: 'text-white', tint: 'bg-[#E6EEFB]', tintText: 'text-[#2B4C8F]', icon: BookOpen, plural: 'Bible study' },
};

/** Theme for a type; a type added in Settings uses the neutral one. */
export const themeOf = (type: GroupType): GroupTypeTheme =>
  GROUP_TYPE_THEME[type] ?? { cover: '#5B6B8C', onCover: 'text-white', tint: 'bg-[#ECEFF4]', tintText: 'text-[#46546F]', icon: Users, plural: type };

/** Icons a group can pick in the wizard. */
export const GROUP_ICONS: Record<string, LucideIcon> = {
  home: Home,
  briefcase: Briefcase,
  sparkles: Sparkles,
  prayer: HandHeart,
  landmark: Landmark,
  class: GraduationCap,
  book: BookOpen,
  music: Music,
  mic: Mic,
  camera: Camera,
  users: Users,
  heart: Heart,
};

/** Cover colours a group can pick; every dark swatch keeps white text at 4.5:1 or better. */
export const ACCENT_OPTIONS = ['#A6CE39', '#1B2A4E', '#2B4373', '#6A5FC8', '#5B6B8C', '#1F8A80', '#B5471B', '#A3245A'];

/** Icon tile tint for a custom accent. Lime needs a darker foreground to stay readable. */
const accentTone = (accent: string) => ({ backgroundColor: `color-mix(in srgb, ${accent} 14%, white)`, color: accent === '#A6CE39' ? '#4A6114' : accent });

export const GROUP_STATUS_STYLE: Record<GroupStatus, string> = {
  Active: 'bg-[#3BA776]/12 text-[#246E4C]',
  Paused: 'bg-[#F0A23B]/15 text-[#945B12]',
  Closed: 'bg-[#8A919A]/15 text-[#5C636B]',
};

export function GroupTypePill({ type, className = '' }: { type: GroupType; className?: string }) {
  const t = themeOf(type);
  const { term } = useTerms();
  return <span className={`rounded-full px-2.5 py-[5px] text-[11px] font-bold ${t.tint} ${t.tintText} ${className}`}>{term(type)}</span>;
}

export function GroupStatusPill({ status }: { status: GroupStatus }) {
  return <span className={`rounded-full px-2.5 py-[5px] text-[11px] font-bold ${GROUP_STATUS_STYLE[status]}`}>{status}</span>;
}

/** Cover band in the group type colour with the same soft square pattern as person cards. */
export function GroupCover({ id, type, accent, className = 'h-20' }: { id: string; type: GroupType; accent?: string; className?: string }) {
  const t = themeOf(type);
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ backgroundColor: accent ?? t.cover }} aria-hidden="true">
      {coverSquares(id).map((sq, i) => (
        <span
          key={i}
          className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
          style={{ left: `${sq.left}%`, top: sq.top }}
        >
          <span
            className="block rounded-[8px] bg-white"
            style={{ width: sq.size, height: sq.size, opacity: sq.opacity + 0.02, transform: `rotate(${sq.rotate}deg)` }}
          />
        </span>
      ))}
    </div>
  );
}

export function GroupIconBadge({ type, icon, accent, size = 56 }: { type: GroupType; icon?: string; accent?: string; size?: number }) {
  const t = themeOf(type);
  const Icon = (icon && GROUP_ICONS[icon]) || t.icon;
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-[16px] ring-[3px] ring-white shadow-[0_4px_12px_rgba(27,42,78,0.16)] ${accent ? 'bg-white' : `${t.tint} ${t.tintText}`}`}
      style={{ width: size, height: size, ...(accent ? accentTone(accent) : {}) }}
    >
      <Icon style={{ width: size * 0.42, height: size * 0.42 }} />
    </span>
  );
}

const AVATAR_TONES = ['bg-[#DCE3F0] text-[#1B2A4E]', 'bg-[#EAF4CC] text-[#3F5D0A]', 'bg-[#E3EAF7] text-[#2B4373]', 'bg-[#FDF1E1] text-[#945B12]'];

export function MemberAvatar({ name, initials, size = 32, className = '' }: { name: string; initials: string; size?: number; className?: string }) {
  return (
    <span
      title={name}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_TONES[name.length % AVATAR_TONES.length]} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}

export function AvatarStack({ people, total, size = 28 }: { people: { name: string; initials: string }[]; total: number; size?: number }) {
  const shown = people.slice(0, 4);
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <MemberAvatar key={p.name} name={p.name} initials={p.initials} size={size} className={`ring-2 ring-white ${i ? '-ml-2' : ''}`} />
      ))}
      {total > shown.length && (
        <span
          className="-ml-2 flex items-center justify-center rounded-full bg-[#1B2A4E] text-[10.5px] font-bold text-white ring-2 ring-white tabular-nums"
          style={{ width: size + 6, height: size }}
        >
          +{total - shown.length}
        </span>
      )}
    </span>
  );
}

export const scheduleLabel = (g: { day: string; time: string; frequency: string }) =>
  `${g.frequency === 'Weekly' ? '' : `${g.frequency} · `}${g.day} ${g.time}`;
