import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useAttendanceOps } from '../../context/AttendanceOpsContext';
import { householdOf } from '../../member/family';
import { useMemberAccount } from '../../member/useMemberApp';
import { Button, EmptyState, Illustration, StatusPill } from '../../components/pwa';
import { CheckCard, ErrorText, card } from '../../components/member/memberUi';
import { time12 } from './ServicesTab';

const at12 = (t: string) => (/^\d{1,2}:\d{2}$/.test(t) ? time12(t) : t);

/**
 * K5: a parent picks which children to check in and gets a pickup code for each.
 * The children's desk asks for the code at collection; it works once.
 * Medical details are not shown here: only children's workers with access see them at the desk.
 */
export function ChildrenTab() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const { childCheckIns, checkInChild } = useAttendanceOps();
  const h = householdOf(a.userId);
  const kids = (h?.isParent ? h.others : []).filter((p) => p.child);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  // SERVER: the desk and the app share the check in records; the code is checked there, once.
  const mine = childCheckIns.filter((c) => c.guardian === a.fullName && kids.some((k) => k.name === c.childName));
  const inClass = mine.filter((c) => !c.pickedUp);
  const collected = mine.filter((c) => c.pickedUp && !inClass.some((x) => x.childName === c.childName));
  const free = kids.filter((k) => !inClass.some((c) => c.childName === k.name));

  if (!kids.length)
    return <EmptyState art="children" title="No children on your record" detail="Parents and approved guardians check children in here. Speak to the children's church desk to add a child." action={<Button tone="white" onClick={() => navigate('/mobile/member?tab=checkin')}>Back to check in</Button>} />;

  const go = () => {
    if (!picked.length) return setError('Choose at least one child.');
    for (const name of picked) {
      const k = kids.find((x) => x.name === name)!;
      checkInChild({ childId: `${a.userId}:${k.name}`, childName: k.name, guardian: a.fullName, room: k.child!.className });
    }
    setPicked([]);
    setError('');
  };

  return (
    <div className="mx-auto max-w-xl space-y-5" data-member-children>
      <div className="flex items-end justify-between gap-3 overflow-hidden rounded-p-card bg-p-soft-purple px-4 pt-4">
        <div className="pb-4">
          <p className="text-p-title font-bold text-p-navy">Children's check in</p>
          <p className="text-p-label font-medium text-p-quiet">Keep the code to collect them</p>
        </div>
        <Illustration name="children" large className="h-[84px] w-auto max-w-[40%]" />
      </div>

      {inClass.length > 0 && (
        <section className="space-y-3" aria-label="In class now" data-children-in>
          {inClass.map((c) => (
            <div key={c.code} className="relative isolate overflow-hidden rounded-p-card bg-p-navy p-5 text-p-on-navy" data-pickup={c.childName}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-p-lead font-semibold text-p-on-navy">{c.childName}</p>
                  <p className="text-p-label font-medium text-p-on-navy-quiet">{c.room} · in since {at12(c.time)}</p>
                </div>
                <KeyRound className="h-6 w-6 shrink-0 text-p-lemon" aria-hidden="true" />
              </div>
              <p className="mt-4 text-p-label font-bold text-p-lemon">Pickup code</p>
              <p className="text-[44px] font-bold leading-none tracking-[0.25em] tabular-nums text-p-on-navy" data-pickup-code>{c.code}</p>
              <p className="mt-3 text-p-label font-medium text-p-on-navy-quiet">Show this at collection. It works once.</p>
            </div>
          ))}
        </section>
      )}

      {free.length > 0 && (
        <section className="space-y-3" aria-label="Check in" data-children-pick>
          <h2 className="text-p-title font-bold text-p-navy">{inClass.length ? 'Check in another child' : 'Who is coming today?'}</h2>
          {free.map((k) => (
            <CheckCard key={k.name} checked={picked.includes(k.name)} onChange={(on) => setPicked(on ? [...picked, k.name] : picked.filter((n) => n !== k.name))} detail={`${k.child!.className}${k.age ? ` · ${k.age} years` : ''}`} data-child={k.name}>
              {k.name}
            </CheckCard>
          ))}
          <ErrorText>{error}</ErrorText>
          <Button onClick={go} data-children-go>{picked.length > 1 ? `Check in ${picked.length} children` : 'Check in'}</Button>
        </section>
      )}

      {collected.length > 0 && (
        <section className={`${card} divide-y divide-p-line`} aria-label="Collected today" data-children-out>
          {collected.map((c) => (
            <div key={c.code} className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-p-body font-semibold text-p-navy">{c.childName}</p>
              <StatusPill tone="ok">Collected {at12(c.pickedUp!)}</StatusPill>
            </div>
          ))}
        </section>
      )}
      <p className="text-p-label font-medium text-p-quiet">Only these people can collect them: {[...new Set(kids.flatMap((k) => k.child!.pickup))].join(', ')}.</p>
    </div>
  );
}
