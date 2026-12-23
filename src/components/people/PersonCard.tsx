import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Ban,
  Eye,
  GitMerge,
  MapPin,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Pencil,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { ActivityStatus, PersonRecord } from '../../data/peopleData';
import type { PersonPermissions } from '../../config/personPermissions';
import { StatusPill } from '../ui';
import { activityStatusVariant, membershipStatusVariant, toTelHref, toWhatsAppHref } from './personVisuals';

export type PersonCardVariant = 'member' | 'leader' | 'visitor' | 'child' | 'deceased';
export type PersonCardMenuAction = 'view' | 'edit' | 'transfer' | 'merge' | 'deactivate';

interface CoverTheme {
  cover: string;
  body: string;
  /** Icon colour on the cover (kebab, contact buttons). */
  coverIcon: string;
  /** Glass button background on the cover. */
  glass: string;
  avatarBg: string;
  avatarText: string;
  viewButton: string;
}

/**
 * One place to change card colours. Contrast (WCAG AA):
 * white on #1B2A4E 14.2:1 · white on #2B4373 9.6:1 ·
 * #1B2A4E on #A6CE39 8.6:1 · #1B2A4E on #DCE6F7 11.9:1 · #1B2A4E on #C9CED6 9.4:1
 */
export const PERSON_CARD_THEME: Record<PersonCardVariant, CoverTheme> = {
  member: {
    cover: '#1B2A4E',
    body: '#F5F7FB',
    coverIcon: 'text-white',
    glass: 'bg-white/20 hover:bg-white/30',
    avatarBg: 'bg-[#DCE3F0]',
    avatarText: 'text-[#1B2A4E]',
    viewButton: 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]',
  },
  leader: {
    cover: '#2B4373',
    body: '#F5F7FB',
    coverIcon: 'text-white',
    glass: 'bg-white/20 hover:bg-white/30',
    avatarBg: 'bg-[#D6E0F2]',
    avatarText: 'text-[#2B4373]',
    viewButton: 'bg-[#A6CE39] text-[#1B2A4E] group-hover:bg-[#B6DC4A]',
  },
  visitor: {
    cover: '#A6CE39',
    body: '#F6FAEC',
    coverIcon: 'text-[#1B2A4E]',
    glass: 'bg-white/30 hover:bg-white/45',
    avatarBg: 'bg-[#EAF4CC]',
    avatarText: 'text-[#3F5D0A]',
    viewButton: 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]',
  },
  child: {
    cover: '#DCE6F7',
    body: '#FFFFFF',
    coverIcon: 'text-[#1B2A4E]',
    glass: 'bg-white/40 hover:bg-white/60',
    avatarBg: 'bg-[#EDF2FB]',
    avatarText: 'text-[#2B4373]',
    viewButton: 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]',
  },
  deceased: {
    cover: '#C9CED6',
    body: '#FFFFFF',
    coverIcon: 'text-[#1B2A4E]',
    glass: 'bg-white/40 hover:bg-white/60',
    avatarBg: 'bg-[#E6E9EE]',
    avatarText: 'text-[#5C636B]',
    viewButton: 'bg-[#1B2A4E] text-white group-hover:bg-[#2B4373]',
  },
};

const STATUS_DOT: Record<ActivityStatus, string> = {
  Active: 'bg-[#3BA776]',
  'At risk': 'bg-[#F0A23B]',
  Inactive: 'bg-[#9AA1AB]',
  Exempt: 'bg-[#5B8DEF]',
};

const LEADER_CATEGORIES = ['Leader', 'Pastor', 'Deacon', 'Minister'];
/** Statuses already shown as pills, so they never repeat as roles. */
const STATUS_WORDS = ['Member', 'First time visitor', 'Regular visitor'];

export function getPersonCardVariant(person: PersonRecord): PersonCardVariant {
  if (person.membershipStatus === 'Deceased') return 'deceased';
  if (person.categories.includes('Child')) return 'child';
  if (
    person.membershipStatus === 'First time visitor' ||
    person.membershipStatus === 'Regular visitor'
  ) {
    return 'visitor';
  }
  if (person.categories.some((c) => LEADER_CATEGORIES.includes(c))) return 'leader';
  return 'member';
}

// Small deterministic PRNG so each person's pattern is stable but distinct.
function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Soft rotated squares on card covers; stable per id. Shared with group cards. */
export function coverSquares(id: string) {
  const rand = seededRandom(id);
  const count = 4 + Math.floor(rand() * 3);
  return Array.from({ length: count }, () => ({
    size: 28 + Math.round(rand() * 16),
    left: Math.round(rand() * 105) - 8,
    top: Math.round(rand() * 90) - 14,
    rotate: Math.round(rand() * 40) - 20,
    opacity: 0.1 + rand() * 0.04,
  }));
}

function parseSortDate(sort: number): Date {
  const s = String(sort);
  return new Date(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
}

function relativeLastSeen(sort: number): string {
  const days = Math.max(0, Math.floor((Date.now() - parseSortDate(sort).getTime()) / 86400000));
  if (days < 7) return days <= 1 ? 'This week' : `${days} days`;
  const weeks = Math.floor(days / 7);
  if (weeks < 9) return `${weeks} wk${weeks === 1 ? '' : 's'}`;
  return `${Math.floor(days / 30)} mths`;
}

function shortDate(value?: string): string {
  // '08 Dec 2026' -> '8 Dec'
  if (!value) return '—';
  const [d, m] = value.split(' ');
  return `${Number(d)} ${m}`;
}

function yearOf(value?: string): string {
  return value?.match(/\d{4}/)?.[0] ?? '—';
}

interface PersonCardProps {
  person: PersonRecord;
  variant?: PersonCardVariant;
  permissions: PersonPermissions;
  onView: (person: PersonRecord) => void;
  onFollowUp?: (person: PersonRecord) => void;
  onCall?: (person: PersonRecord) => void;
  onWhatsApp?: (person: PersonRecord) => void;
  onSms?: (person: PersonRecord) => void;
  onMenuAction?: (action: PersonCardMenuAction, person: PersonRecord) => void;
}

export function PersonCard({
  person,
  variant = getPersonCardVariant(person),
  permissions: perms,
  onView,
  onFollowUp,
  onCall,
  onWhatsApp,
  onSms,
  onMenuAction,
}: PersonCardProps) {
  const theme = PERSON_CARD_THEME[variant];
  const isDeceased = variant === 'deceased';
  const isChild = variant === 'child';
  const isVisitor = variant === 'visitor';
  const isLeader = variant === 'leader';
  const isAtRisk = !isDeceased && person.status === 'At risk';

  const canContact = perms.canViewContact && !isDeceased && !isChild;
  const showCall = canContact && person.consentCall;
  const showWhatsApp = canContact && person.consentWhatsapp;
  const showSms = canContact && perms.canSendSms && person.consentSms;

  const roles = person.categories.filter(
    (c) => !STATUS_WORDS.includes(c) && c !== person.membershipStatus,
  );

  const handle = person.membershipNo
    ? person.membershipNo
    : isVisitor
      ? `Visitor · visit ${person.visitCount ?? 1}`
      : isChild
        ? person.childClass ?? 'Children Ministry'
        : 'Membership no. pending';

  const guardian = isChild
    ? person.family.find((f) => f.relation === 'Parent' || f.relation === 'Guardian')?.name ??
      person.pickupAuthorised?.[0]
    : undefined;
  const isPlaced = (v: string) => v && !['Unassigned', 'Pending placement'].includes(v);
  const group = isPlaced(person.homecell)
    ? person.homecell
    : isPlaced(person.department)
      ? person.department
      : person.homecell;

  const sinceStat = isVisitor
    ? { value: shortDate(person.firstVisitDate ?? person.joinedDate), label: 'First visit' }
    : {
        value: yearOf(person.membershipDate ?? person.joinedDate),
        label: person.membershipStatus === 'Member' ? 'Member since' : 'Joined',
      };

  const primaryLabel = isAtRisk ? 'Follow up' : 'View';
  const handlePrimary = () => (isAtRisk && onFollowUp ? onFollowUp(person) : onView(person));

  const handleKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) onView(person);
  };

  return (
    <article
      tabIndex={0}
      aria-label={`${person.fullName}, open profile`}
      onClick={() => onView(person)}
      onKeyDown={handleKey}
      className={`group relative flex h-[326px] cursor-pointer flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2 ${
        isDeceased ? 'grayscale' : ''
      }`}
      style={{ backgroundColor: theme.body }}
    >
      {/* === Cover === */}
      <div
        className="relative h-20 shrink-0 overflow-hidden"
        style={{ backgroundColor: theme.cover }}
      >
        {isAtRisk && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#F0A23B]" />}

        {coverSquares(person.id).map((sq, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
            style={{ left: `${sq.left}%`, top: sq.top }}
          >
            <span
              className="block rounded-[8px] bg-white"
              style={{
                width: sq.size,
                height: sq.size,
                opacity: sq.opacity,
                transform: `rotate(${sq.rotate}deg)`,
              }}
            />
          </span>
        ))}

        <div className="absolute left-2.5 top-2.5">
          <CardMenu person={person} perms={perms} iconClass={theme.coverIcon} glass={theme.glass} onAction={onMenuAction ?? ((a, p) => a === 'view' && onView(p))} />
        </div>

        {isDeceased ? (
          <span className="absolute right-0 top-3 rounded-l-full bg-white/70 py-1 pl-3 pr-3.5 text-[11px] font-bold text-[#1B2A4E]">
            In memory
          </span>
        ) : (
          (showCall || showWhatsApp || showSms) && (
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {showCall && (
                <a
                  href={toTelHref(person.phone)}
                  onClick={() => onCall?.(person)}
                  aria-label={`Call ${person.fullName}`}
                  title="Call"
                  className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.coverIcon}`}
                >
                  <Phone className="h-3.5 w-3.5" />
                </a>
              )}
              {showWhatsApp && (
                <a
                  href={toWhatsAppHref(person.whatsapp || person.phone)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => onWhatsApp?.(person)}
                  aria-label={`WhatsApp ${person.fullName}`}
                  title="WhatsApp"
                  className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.coverIcon}`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </a>
              )}
              {showSms && (
                <button
                  type="button"
                  onClick={() => onSms?.(person)}
                  aria-label={`SMS ${person.fullName}`}
                  title="SMS"
                  className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${theme.glass} ${theme.coverIcon}`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )
        )}
      </div>

      {/* === Avatar (overlaps cover edge) === */}
      <div className="absolute left-4 top-[50px]">
        <span
          className={`flex h-[60px] w-[60px] items-center justify-center overflow-hidden rounded-full text-[19px] font-bold ring-[3px] ring-white shadow-[0_4px_12px_rgba(27,42,78,0.16)] ${theme.avatarBg} ${theme.avatarText}`}
        >
          {person.photoUrl ? (
            <img src={person.photoUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            person.initials
          )}
        </span>
        {!isDeceased && (
          <span
            title={person.status}
            className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white ${STATUS_DOT[person.status]}`}
          >
            <span className="sr-only">{person.status}</span>
          </span>
        )}
      </div>

      {/* === Body === */}
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-3.5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold leading-tight text-[#1B2A4E]">
              <span className="truncate">
                {person.title && (
                  <span className="mr-1 font-semibold text-[#5C636B]">{person.title}</span>
                )}
                {person.fullName}
              </span>
              {isLeader && (
                <span
                  title="Leader"
                  className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E]"
                >
                  <ShieldCheck className="h-3 w-3" strokeWidth={2.5} />
                  <span className="sr-only">Leader</span>
                </span>
              )}
            </h3>
            <p className="mt-0.5 truncate text-[12px] font-medium tabular-nums text-[#5C636B]">
              {handle}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrimary();
            }}
            className={`inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-[12px] font-bold transition-colors ${
              isAtRisk ? 'bg-[#F0A23B] text-[#1B2A4E] group-hover:bg-[#F5B358]' : theme.viewButton
            }`}
          >
            {primaryLabel}
          </button>
        </div>

        <p className="mt-2 flex min-w-0 items-center gap-2.5 text-[12px] text-[#5C636B]">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{person.branchName}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1">
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{guardian ? `Guardian: ${guardian}` : group}</span>
          </span>
        </p>

        {/* Status line: at most two pills, no repeated words */}
        <div className="mt-3 flex items-center gap-1.5">
          <StatusPill
            label={person.membershipStatus}
            variant={membershipStatusVariant(person.membershipStatus)}
            className="px-2.5 py-[5px] text-[11px]"
          />
          {!isDeceased && (
            <StatusPill
              label={person.status}
              variant={activityStatusVariant(person.status)}
              className="px-2.5 py-[5px] text-[11px]"
            />
          )}
          {roles.length > 0 && <RolesLink roles={roles} />}
        </div>

        {isLeader && person.leadershipPositions[0] && (
          <span className="mt-2 inline-flex max-w-full self-start truncate rounded-full border border-[#C9D2E0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]">
            {person.leadershipPositions[0].title}
          </span>
        )}

        {/* Stats row */}
        <div className="mt-auto border-t border-[#E8EBF1] pt-3">
          {isDeceased ? (
            <p className="text-[12px] font-semibold text-[#5C636B]">
              Records kept
              {person.memorialDate && (
                <span className="font-medium"> · In memory since {person.memorialDate}</span>
              )}
            </p>
          ) : (
            <dl className="grid grid-cols-3 gap-2">
              <Stat value={`${person.attendanceRate}%`} label="Attendance" title="Last 12 weeks" />
              <Stat value={relativeLastSeen(person.lastAttendedSort)} label="Last seen" />
              <Stat value={sinceStat.value} label={sinceStat.label} />
            </dl>
          )}
        </div>
      </div>
    </article>
  );
}

function Stat({ value, label, title }: { value: string; label: string; title?: string }) {
  return (
    <div className="min-w-0" title={title}>
      <dt className="sr-only">{label}</dt>
      <dd className="truncate text-[14px] font-extrabold tabular-nums leading-tight text-[#1B2A4E]">
        {value}
      </dd>
      <dd aria-hidden="true" className="truncate text-[11px] font-medium text-[#5C636B]">
        {label}
      </dd>
    </div>
  );
}

function RolesLink({ roles }: { roles: string[] }) {
  return (
    <span className="group/roles relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="text-[11.5px] font-bold text-[#2B4373] underline decoration-dotted underline-offset-2 hover:text-[#1B2A4E]"
      >
        +{roles.length} role{roles.length === 1 ? '' : 's'}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 w-max max-w-[180px] -translate-x-1/2 rounded-[10px] bg-[#1B2A4E] px-3 py-2 text-[11.5px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover/roles:opacity-100 group-focus-within/roles:opacity-100"
      >
        {roles.join(' · ')}
      </span>
    </span>
  );
}

function CardMenu({
  person,
  perms,
  iconClass,
  glass,
  onAction,
}: {
  person: PersonRecord;
  perms: PersonPermissions;
  iconClass: string;
  glass: string;
  onAction: (action: PersonCardMenuAction, person: PersonRecord) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const items: { id: PersonCardMenuAction; label: string; icon: typeof Eye; show: boolean; danger?: boolean }[] = [
    { id: 'view', label: 'View', icon: Eye, show: true },
    { id: 'edit', label: 'Edit', icon: Pencil, show: perms.canEdit },
    { id: 'transfer', label: 'Transfer', icon: ArrowRightLeft, show: perms.canRequestTransfer },
    { id: 'merge', label: 'Merge', icon: GitMerge, show: perms.canMerge },
    {
      id: 'deactivate',
      label: 'Deactivate',
      icon: Ban,
      show: perms.canDeleteOrDeactivate && person.status !== 'Inactive',
      danger: true,
    },
  ];

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`More actions for ${person.fullName}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition-colors ${glass} ${iconClass}`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute left-0 top-9 z-30 w-44 rounded-[14px] border border-[#DDE0E6] bg-white p-1.5 shadow-[0_12px_32px_rgba(27,42,78,0.18)]">
          {items
            .filter((i) => i.show)
            .map(({ id, label, icon: Icon, danger }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onAction(id, person);
                }}
                className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] font-semibold transition-colors ${
                  danger ? 'text-[#A42E27] hover:bg-[#E5534B]/10' : 'text-[#363F48] hover:bg-[#F2F4F8]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

export function PersonCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-[326px] flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-white"
    >
      <div className="h-20 animate-pulse bg-[#E6E9EE]" />
      <span className="absolute left-4 top-[50px] h-[60px] w-[60px] animate-pulse rounded-full bg-[#DDE1E8] ring-[3px] ring-white" />
      <div className="space-y-3 px-4 pt-12">
        <div className="h-4 w-3/5 animate-pulse rounded-full bg-[#E6E9EE]" />
        <div className="h-3 w-2/5 animate-pulse rounded-full bg-[#EDF0F4]" />
        <div className="h-3 w-4/5 animate-pulse rounded-full bg-[#EDF0F4]" />
      </div>
    </div>
  );
}
