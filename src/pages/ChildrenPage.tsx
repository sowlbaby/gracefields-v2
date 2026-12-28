import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PersonRecord } from '../data/peopleData';
import { PeopleHeroCard } from '../components/people/PeopleHeroCard';
import { AVATAR_TONES, getInitials, toTelHref, toWhatsAppHref } from '../components/people/personVisuals';
import { coverSquares } from '../components/people/PersonCard';
import { EmptyState, Modal, StatusPill } from '../components/ui';

export function ChildrenPage() {
  const { people } = usePeople();
  const { roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const [activeChild, setActiveChild] = useState<PersonRecord | null>(null);

  const children = useMemo(
    () => people.filter((p) => p.categories.includes('Child') || p.ageBand === 'Child'),
    [people],
  );

  if (!perms.canViewChildren) {
    return (
      <div className="space-y-6 pb-10">
        <PeopleHeroCard title="Children" subtitle="Safeguarded ministry records" />
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Restricted"
          description="Child records are visible only to Children's Ministry, parents/guardians, and permitted leaders."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PeopleHeroCard
        title="Children"
        badge={`${children.length} children`}
        subtitle="Protected directory · No child logins"
        tooltip="Child records never have app login access. Guardians and pickup adults are verified before release."
        extraActions={
          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#3BA776]/25 px-4 text-[13px] font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-[#A6CE39]" />
            Child safety active
          </span>
        }
      />

      {children.length === 0 ? (
        <EmptyState
          icon={<Baby className="h-6 w-6" />}
          title="No child records"
          description="Children linked to households or tagged Child will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {children.map((child) => (
            <ChildCard key={child.id} child={child} onOpen={() => setActiveChild(child)} />
          ))}
        </div>
      )}

      {/* Child Safety Detail Modal */}
      <Modal
        open={Boolean(activeChild)}
        onClose={() => setActiveChild(null)}
        title={activeChild?.fullName ?? 'Child record'}
        eyebrow="Protected child profile"
        icon={<Baby className="h-5 w-5" />}
        footer={
          <button
            type="button"
            onClick={() => setActiveChild(null)}
            className="rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-bold text-white"
          >
            Close
          </button>
        }
      >
        {activeChild && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-[14px] bg-[#F4F6FA] p-4 text-[13px]">
              <StatusPill label={`Age ${activeChild.age || '—'}`} variant="info" />
              <StatusPill label={activeChild.childClass || 'Kids Church'} variant="accent" />
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#5C636B]">
                <UserX className="h-3.5 w-3.5" />
                No login permitted
              </span>
            </div>

            {activeChild.medicalFlag && (
              <div className="flex items-start gap-2.5 rounded-[14px] bg-[#E5534B]/12 p-3.5 text-[13px] font-semibold text-[#A42E27]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Medical / allergy note: {activeChild.medicalFlag}</span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                Guardians
              </p>
              <div className="space-y-2">
                {(activeChild.family.filter((f) => f.relation === 'Parent' || f.relation === 'Guardian').length > 0
                  ? activeChild.family.filter((f) => f.relation === 'Parent' || f.relation === 'Guardian')
                  : [
                      {
                        id: 'emg',
                        name: activeChild.emergencyName,
                        relation: 'Guardian' as const,
                        phone: activeChild.emergencyPhone,
                      },
                    ]
                ).map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F4F6FA] p-3.5"
                  >
                    <div>
                      <p className="text-[13.5px] font-bold text-[#1B2A4E]">{g.name}</p>
                      <p className="text-[11.5px] text-[#8A919A]">
                        {g.relation} · {g.phone || '—'}
                      </p>
                    </div>
                    {g.phone && g.phone !== '—' && (
                      <div className="flex items-center gap-2">
                        <a
                          href={toTelHref(g.phone)}
                          aria-label={`Call ${g.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1B2A4E]"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                        <a
                          href={toWhatsAppHref(g.phone)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`WhatsApp ${g.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#246E4C]"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#8A919A]">
                Authorised pickup adults
              </p>
              <div className="flex flex-wrap gap-2">
                {(activeChild.pickupAuthorised && activeChild.pickupAuthorised.length > 0
                  ? activeChild.pickupAuthorised
                  : [activeChild.emergencyName]
                ).map((adult) => (
                  <span
                    key={adult}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F8E0] px-3 py-1.5 text-[12px] font-bold text-[#1B2A4E]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3F5D0A]" />
                    {adult}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface ClassTheme {
  cover: string;
  /** Text and icons on the cover. */
  ink: string;
  /** Glass badges on the cover. */
  glass: string;
}

/** Each class has its own brand colour so classes are easy to tell apart; anything else is soft blue. */
const CLASS_THEMES: { match: RegExp; theme: ClassTheme }[] = [
  { match: /^little lambs/i, theme: { cover: 'bg-[#A6CE39]', ink: 'text-[#1B2A4E]', glass: 'bg-white/35' } },
  { match: /^junior explorers/i, theme: { cover: 'bg-[#2B4373]', ink: 'text-white', glass: 'bg-white/20' } },
  { match: /^teens/i, theme: { cover: 'bg-[#1B2A4E]', ink: 'text-white', glass: 'bg-white/20' } },
];
const OTHER_CLASS: ClassTheme = { cover: 'bg-[#DCE6F7]', ink: 'text-[#1B2A4E]', glass: 'bg-white/55' };

const classTheme = (name: string) => CLASS_THEMES.find((c) => c.match.test(name))?.theme ?? OTHER_CLASS;

/** Same shape as the Directory cards: a cover in the class colour, the child's avatar on its edge, safety details below. */
function ChildCard({ child, onOpen }: { child: PersonRecord; onOpen: () => void }) {
  const className = child.childClass || 'Kids Church';
  const theme = classTheme(className);
  const guardian =
    child.family.find((f) => f.relation === 'Parent' || f.relation === 'Guardian')?.name || child.emergencyName;
  const pickups = child.pickupAuthorised?.length ?? 0;
  return (
    <article
      tabIndex={0}
      aria-label={`${child.fullName}, open child profile`}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-[#DDE0E6] bg-[#F7F9FD] shadow-[0_1px_2px_rgba(27,42,78,0.05)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(27,42,78,0.10)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[#A6CE39] focus-visible:ring-offset-2"
    >
      <div className={`relative h-20 shrink-0 overflow-hidden ${theme.cover}`}>
        {child.medicalFlag && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#E5534B]" />}
        {coverSquares(child.id).map((sq, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="absolute transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1"
            style={{ left: `${sq.left}%`, top: sq.top }}
          >
            <span
              className="block rounded-[8px] bg-white"
              style={{ width: sq.size, height: sq.size, opacity: sq.opacity * 1.4, transform: `rotate(${sq.rotate}deg)` }}
            />
          </span>
        ))}
        <span className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${theme.glass} ${theme.ink}`}>
          <Baby className="h-3.5 w-3.5" aria-hidden="true" />
          Age {child.age || '—'}
        </span>
        {child.medicalFlag ? (
          <span
            title={child.medicalFlag}
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#E5534B] px-2.5 py-1 text-[11px] font-bold text-white"
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Care note
          </span>
        ) : (
          <span className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${theme.glass} ${theme.ink}`}>
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Safe
          </span>
        )}
      </div>

      <span
        className={`absolute left-4 top-[50px] flex h-[60px] w-[60px] items-center justify-center overflow-hidden rounded-full text-[19px] font-bold ring-[3px] ring-white shadow-[0_4px_12px_rgba(27,42,78,0.16)] ${AVATAR_TONES[child.avatarTone]}`}
      >
        {child.photoUrl ? <img src={child.photoUrl} alt="" className="h-full w-full object-cover" /> : child.initials}
      </span>

      <div className="flex flex-1 flex-col px-4 pb-3.5 pt-10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold leading-tight text-[#1B2A4E]">{child.fullName}</h3>
            <p className="mt-0.5 truncate text-[12px] font-medium text-[#5C636B]">{className}</p>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#1B2A4E] px-3.5 text-[12px] font-bold text-white transition-colors group-hover:bg-[#2B4373]">
            View
          </span>
        </div>

        <p className="mt-2 flex min-w-0 items-center gap-2.5 text-[12px] text-[#5C636B]">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{child.branchName}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <UserX className="h-3.5 w-3.5" aria-hidden="true" />
            No login
          </span>
        </p>

        {child.medicalFlag && (
          <p className="mt-2.5 self-start truncate rounded-full bg-[#E5534B]/12 px-2.5 py-1 text-[11px] font-bold text-[#A42E27]">
            {child.medicalFlag}
          </p>
        )}

        {/* Who may collect the child. */}
        <div className="mt-auto pt-3">
          <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E3E8F1] bg-white p-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F8E0] text-[11px] font-bold text-[#3F5D0A]">
              {getInitials(guardian || '?')}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-[#8A919A]">Guardian</span>
              <span className="block truncate text-[12.5px] font-bold text-[#1B2A4E]">{guardian || '—'}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[14px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{pickups || 1}</span>
              <span className="block text-[10.5px] font-medium text-[#5C636B]">pickup{(pickups || 1) === 1 ? '' : 's'}</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
