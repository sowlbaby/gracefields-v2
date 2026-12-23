import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, GitMerge, Info, Lock } from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { getPersonPermissions } from '../config/personPermissions';
import { PersonRecord } from '../data/peopleData';
import { PeopleSubNav } from '../components/people/PeopleSubNav';
import { DuplicatePair, detectDuplicatePairs } from '../components/people/duplicateUtils';
import { EmptyState, SampleDataBadge, StatusPill } from '../components/ui';
import { AVATAR_TONES } from '../components/people/personVisuals';

type MergeFieldKey =
  | 'fullName'
  | 'phone'
  | 'email'
  | 'branchName'
  | 'membershipStatus'
  | 'homecell'
  | 'address';

const MERGE_FIELDS: { key: MergeFieldKey; label: string }[] = [
  { key: 'fullName', label: 'Full name' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'branchName', label: 'Home branch' },
  { key: 'membershipStatus', label: 'Membership status' },
  { key: 'homecell', label: 'Homecell' },
  { key: 'address', label: 'Address' },
];

export function DuplicatesMergePage() {
  const navigate = useNavigate();
  const { people, mergePeople } = usePeople();
  const { role, roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const pairs = useMemo(() => detectDuplicatePairs(people), [people]);
  const [activePairId, setActivePairId] = useState<string | null>(null);
  const [winnerChoice, setWinnerChoice] = useState<'A' | 'B'>('A');
  const [fieldChoices, setFieldChoices] = useState<Record<MergeFieldKey, 'A' | 'B'>>({
    fullName: 'A',
    phone: 'A',
    email: 'A',
    branchName: 'A',
    membershipStatus: 'A',
    homecell: 'A',
    address: 'A',
  });
  const [toast, setToast] = useState<string | null>(null);

  const activePair: DuplicatePair | null =
    pairs.find((p) => p.id === activePairId) ?? pairs[0] ?? null;

  if (!perms.canMerge) {
    return (
      <div className="space-y-6 pb-8">
        <PeopleSubNav />
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Restricted"
          description="Only Admin, Pastor, and Leadership roles can review and merge duplicates."
          action={
            <button
              type="button"
              onClick={() => navigate('/people')}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Back to Directory
            </button>
          }
        />
      </div>
    );
  }

  const handleConfirmMerge = () => {
    if (!activePair) return;
    const winner = winnerChoice === 'A' ? activePair.recordA : activePair.recordB;
    const loser = winnerChoice === 'A' ? activePair.recordB : activePair.recordA;
    const overrides: Partial<PersonRecord> = {};

    for (const f of MERGE_FIELDS) {
      const picked = fieldChoices[f.key] === 'A' ? activePair.recordA : activePair.recordB;
      if (f.key === 'branchName') {
        overrides.branchId = picked.branchId;
        overrides.branchName = picked.branchName;
      } else {
        overrides[f.key] = picked[f.key] as never;
      }
    }

    mergePeople(winner.id, loser.id, overrides, role.personaName);
    setActivePairId(null);
    setToast(`Merged ${loser.fullName} into ${winner.fullName} (history kept)`);
    window.setTimeout(() => setToast(null), 3200);
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="gf-hero-gradient rounded-[24px] px-6 py-6 text-white sm:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[24px] font-bold text-white">Duplicates &amp; merge</h2>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-[#A6CE39]">
            {pairs.length} pairs
          </span>
          <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
        </div>
        <p className="mt-1 text-[13px] text-white/75">
          Keep one record per human. Losing records automatically redirect and all history is preserved.
        </p>
      </section>

      <PeopleSubNav />

      {pairs.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-[#246E4C]" />}
          title="No duplicates found"
          description="Every person record looks unique across phone, name, and date of birth."
          action={
            <button
              type="button"
              onClick={() => navigate('/people')}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Back to Directory
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Duplicate queue */}
          <aside className="space-y-3 lg:col-span-4">
            {pairs.map((pair) => {
              const selected = activePair?.id === pair.id;
              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => {
                    setActivePairId(pair.id);
                    setWinnerChoice('A');
                    setFieldChoices({
                      fullName: 'A',
                      phone: 'A',
                      email: 'A',
                      branchName: 'A',
                      membershipStatus: 'A',
                      homecell: 'A',
                      address: 'A',
                    });
                  }}
                  className={`gf-card w-full p-5 text-left transition-all ${
                    selected ? 'ring-2 ring-[#A6CE39]' : 'hover:bg-white/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill label={`${pair.score}% match`} variant="warning" />
                    <GitMerge className="h-4 w-4 text-[#2B4373]" />
                  </div>
                  <p className="mt-3 text-[14.5px] font-bold text-[#1B2A4E]">
                    {pair.recordA.fullName} &amp; {pair.recordB.fullName}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {pair.reasons.map((r) => (
                      <span
                        key={r}
                        className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#2B4373]"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right: Side-by-side Merge Screen */}
          {activePair && (
            <section className="gf-card space-y-6 p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-[18px] font-bold text-[#1B2A4E]">Compare &amp; merge</h3>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8ECF5] px-3 py-1 text-xs font-semibold text-[#1B2A4E]">
                  <Info className="h-3.5 w-3.5" />
                  Keep all history enabled
                </div>
              </div>

              {/* Record Headers */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(['A', 'B'] as const).map((side) => {
                  const rec = side === 'A' ? activePair.recordA : activePair.recordB;
                  const isWinner = winnerChoice === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setWinnerChoice(side)}
                      className={`flex items-center gap-3 rounded-[16px] p-4 text-left transition-all ${
                        isWinner ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#1B2A4E]'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[rec.avatarTone]}`}
                      >
                        {rec.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold">{rec.fullName}</p>
                        <p className={`text-xs ${isWinner ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>
                          {rec.id} · {rec.source}
                        </p>
                      </div>
                      {isWinner && (
                        <span className="rounded-full bg-[#A6CE39] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#1B2A4E]">
                          Keep
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Field-by-field Radio Selector */}
              <div className="space-y-3">
                {MERGE_FIELDS.map((f) => {
                  const valA = activePair.recordA[f.key] || '—';
                  const valB = activePair.recordB[f.key] || '—';
                  return (
                    <div
                      key={f.key}
                      className="rounded-[14px] bg-[#F4F6FA] p-4"
                    >
                      <p className="mb-2 text-xs font-bold text-[#8A919A]">{f.label}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {(['A', 'B'] as const).map((side) => {
                          const val = side === 'A' ? valA : valB;
                          const picked = fieldChoices[f.key] === side;
                          return (
                            <label
                              key={side}
                              className={`flex cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] font-semibold transition-colors ${
                                picked ? 'bg-white text-[#1B2A4E] shadow-sm' : 'text-[#5C636B] hover:bg-white/60'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`merge-${f.key}`}
                                checked={picked}
                                onChange={() =>
                                  setFieldChoices((prev) => ({ ...prev, [f.key]: side }))
                                }
                                className="h-4 w-4 accent-[#1B2A4E]"
                              />
                              <span className="truncate">{val}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Preview */}
              <div className="rounded-[16px] bg-[#F1F8E0]/80 p-4">
                <p className="text-xs font-bold text-[#1B2A4E]">Merged preview</p>
                <p className="mt-1 text-[14px] font-semibold text-[#1B2A4E]">
                  {(fieldChoices.fullName === 'A' ? activePair.recordA : activePair.recordB).fullName} ·{' '}
                  {(fieldChoices.phone === 'A' ? activePair.recordA : activePair.recordB).phone} ·{' '}
                  {(fieldChoices.branchName === 'A' ? activePair.recordA : activePair.recordB).branchName}
                </p>
                <p className="mt-1 text-xs text-[#363F48]">
                  Combines attendance, follow ups, giving, notes, skills, and timeline from both records.
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleConfirmMerge}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                >
                  <GitMerge className="h-4 w-4" />
                  Confirm merge
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
