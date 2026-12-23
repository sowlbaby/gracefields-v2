import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Lock,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PersonRecord } from '../data/peopleData';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import { AVATAR_TONES, toTelHref, toWhatsAppHref } from '../components/people/personVisuals';
import { InfoTooltip } from '../components/settings/SettingsPrimitives';
import { EmptyState, Modal, SampleDataBadge, StatusPill } from '../components/ui';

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
        <div>
          <h2 className="text-[22px] font-bold text-[#1B2A4E]">Children</h2>
          <p className="text-[13px] text-[#8A919A]">Safeguarded ministry records</p>
        </div>
        <PeopleSubNav />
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[22px] font-bold text-[#1B2A4E]">Children</h2>
            <span className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-[#1B2A4E]">
              {children.length}
            </span>
            <SampleDataBadge />
            <InfoTooltip text="Child records never have app login access. Guardians and pickup adults are verified before release." />
          </div>
          <p className="text-[13px] text-[#8A919A]">Protected directory · No child logins</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3BA776]/14 px-3.5 py-2 text-[12px] font-bold text-[#1F6B4A]">
          <ShieldCheck className="h-4 w-4" />
          Child safety active
        </span>
      </div>

      <PeopleSubNav />

      {children.length === 0 ? (
        <EmptyState
          icon={<Baby className="h-6 w-6" />}
          title="No child records"
          description="Children linked to households or tagged Child will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {children.map((child) => {
            const guardians = child.family.filter(
              (f) => f.relation === 'Parent' || f.relation === 'Guardian',
            );
            return (
              <article
                key={child.id}
                onClick={() => setActiveChild(child)}
                className="gf-card gf-card-hover flex cursor-pointer flex-col items-center p-6 text-center"
              >
                <div className="relative">
                  <span
                    className={`flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold ${AVATAR_TONES[child.avatarTone]}`}
                  >
                    {child.initials}
                  </span>
                  {child.medicalFlag && (
                    <span
                      title={child.medicalFlag}
                      className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#E5534B] text-white ring-2 ring-white"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <h3 className="mt-3.5 text-[16px] font-bold text-[#1B2A4E]">{child.fullName}</h3>
                <p className="text-[12.5px] font-medium tabular-nums text-[#8A919A]">
                  Age {child.age || '—'} · {child.childClass || 'Kids Church'}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  <StatusPill label={child.branchName} variant="info" />
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C636B]">
                    <UserX className="h-3 w-3" />
                    No login
                  </span>
                </div>

                {child.medicalFlag && (
                  <p className="mt-2.5 rounded-full bg-[#E5534B]/12 px-3 py-1 text-[11px] font-bold text-[#A42E27]">
                    {child.medicalFlag}
                  </p>
                )}

                <p className="mt-3 text-[11.5px] text-[#8A919A]">
                  Guardian: <strong className="text-[#1B2A4E]">{guardians[0]?.name || child.emergencyName}</strong>
                </p>
              </article>
            );
          })}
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
