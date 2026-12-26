import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ClipboardCheck, MessageCircle, Phone, X } from 'lucide-react';
import { useGroups } from '../context/GroupsContext';
import { useSettings } from '../context/SettingsContext';
import { Group, GroupMember } from '../data/groupsData';
import { Button, EmptyState, HeroCard, PersonRow, StatusPill, SuccessScreen } from '../components/pwa';
import { card, field } from '../components/member/memberUi';
import { workLink } from './WorkPage';
import { at12 } from './UsherDesk';

const digits = (s: string) => s.replace(/\D/g, '');
const DAYS: Record<string, string> = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const isoToday = () => new Date().toISOString().slice(0, 10);

/** The groups this person leads now (Homecell leader, HOD or assistant). */
export function useMyGroups(): Group[] {
  const { groups } = useGroups();
  const { user } = useSettings();
  return groups.filter((g) => g.status === 'Active' && g.leaders.some((l) => l.name === user.name && !l.end));
}

/** Missed the last two meetings they were expected at. */
const missing = (g: Group) => {
  const last2 = g.meetings.slice(-2);
  return last2.length < 2 ? [] : g.members.filter((m) => last2.every((x) => x.absentIds.includes(m.id)));
};

/** My group (T1): next meeting, last attendance, who to check on. */
export function GroupHome() {
  const navigate = useNavigate();
  const mine = useMyGroups();
  const g = mine[0];
  if (!g) return <EmptyState art="homecell" title="You do not lead a group" detail="When you are appointed, your group shows here." />;
  const last = g.meetings[g.meetings.length - 1];
  const away = missing(g);
  return (
    <div className="space-y-6" data-group-home={g.id}>
      <HeroCard eyebrow={g.name} title={`Next: ${DAYS[g.day] ?? g.day}, ${at12(g.time)}`} detail={`${g.memberCount} members · ${g.locality}`} art="homecell" action={<Button block={false} icon={ClipboardCheck} onClick={() => navigate(workLink('leader', 'rollcall'))} data-group-rollcall>Take roll call</Button>} />
      <div className="grid grid-cols-3 gap-3">
        {[{ n: last?.present ?? 0, l: 'came last time' }, { n: `${g.avgAttendance}%`, l: 'average' }, { n: away.length, l: 'missed twice' }].map((k) => (
          <div key={k.l} className={`${card} p-3 text-center`}><p className="text-p-hero font-bold leading-none text-p-navy">{k.n}</p><p className="mt-1 text-p-label font-medium text-p-quiet">{k.l}</p></div>
        ))}
      </div>
      {mine.length > 1 && <p className="text-p-label font-medium text-p-quiet">You also lead {mine.slice(1).map((x) => x.name).join(', ')}.</p>}
      <section className="space-y-2" aria-label="Check on them">
        <h2 className="text-p-title font-bold text-p-navy">Check on them</h2>
        {away.length ? (
          <div className={`${card} divide-y divide-p-line px-4`}>
            {away.map((m) => <div key={m.id} data-group-away={m.id}><PersonRow name={m.name} detail={`Last came ${m.lastAttended}`} action={<a href={`tel:${digits(m.phone)}`} aria-label={`Call ${m.name}`} className="p-press flex h-12 w-12 items-center justify-center rounded-full bg-p-navy text-p-lemon"><Phone className="h-5 w-5" aria-hidden="true" /></a>} /></div>)}
          </div>
        ) : (
          <p className={`${card} p-4 text-p-body text-p-quiet`}>Nobody has missed the last two meetings.</p>
        )}
      </section>
    </div>
  );
}

type Mark = 'in' | 'out' | 'excused';

/** Roll call (T6): every member marked present by default; tap to mark absent or excused. Big counts, one Save. */
export function RollCall() {
  const navigate = useNavigate();
  const g = useMyGroups()[0];
  const { recordMeeting } = useGroups();
  const { user } = useSettings();
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [q, setQ] = useState('');
  const [saved, setSaved] = useState(false);
  if (!g) return <EmptyState art="homecell" title="No group to mark" />;
  const markOf = (m: GroupMember): Mark => marks[m.id] ?? 'in';
  const cycle = (m: GroupMember) => setMarks({ ...marks, [m.id]: markOf(m) === 'in' ? 'out' : markOf(m) === 'out' ? 'excused' : 'in' });
  const ids = (k: Mark) => g.members.filter((m) => markOf(m) === k).map((m) => m.id);
  const absent = ids('out').length;
  const excused = ids('excused').length;
  const present = g.memberCount - absent - excused;
  if (saved)
    return <SuccessScreen fill={false} title="Roll call saved" detail={`${present} present · ${absent} absent · ${excused} excused`} action={<Button tone="navy" onClick={() => navigate(workLink('leader', 'home'))}>Back to my group</Button>} />;
  const shown = g.members.filter((m) => !q.trim() || m.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4 pb-24" data-rollcall={g.id}>
      <div className="flex items-baseline justify-between">
        <p className="text-p-lead font-semibold text-p-navy">{g.name}</p>
        <p className="text-p-label font-medium text-p-quiet">Tap to change</p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center" aria-live="polite">
        <p className="rounded-p-card bg-p-soft-teal py-3"><span className="block text-p-hero font-bold text-p-navy" data-count-in>{present}</span><span className="text-p-label font-semibold text-p-navy">Present</span></p>
        <p className="rounded-p-card bg-p-soft-rose py-3"><span className="block text-p-hero font-bold text-p-navy" data-count-out>{absent}</span><span className="text-p-label font-semibold text-p-navy">Absent</span></p>
        <p className="rounded-p-card bg-p-soft-amber py-3"><span className="block text-p-hero font-bold text-p-navy">{excused}</span><span className="text-p-label font-semibold text-p-navy">Excused</span></p>
      </div>
      <label htmlFor="rc-q" className="sr-only">Find a member</label>
      <input id="rc-q" value={q} onChange={(e) => setQ(e.target.value)} className={field} placeholder="Find a member" />
      <ul className="space-y-2">
        {shown.map((m) => {
          const k = markOf(m);
          return (
            <li key={m.id}>
              <button type="button" onClick={() => cycle(m)} aria-label={`${m.name}: ${k === 'in' ? 'present' : k === 'out' ? 'absent' : 'excused'}`} className={`p-press flex min-h-16 w-full items-center gap-3 rounded-p-card border-2 px-4 text-left ${k === 'in' ? 'border-p-ok bg-p-card' : k === 'out' ? 'border-p-stop bg-p-soft-rose' : 'border-p-wait bg-p-soft-amber'}`} data-roll={m.id} data-mark={k}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${k === 'in' ? 'bg-p-ok text-white' : k === 'out' ? 'bg-p-stop text-white' : 'bg-p-wait text-white'}`}>
                  {k === 'in' ? <Check className="h-5 w-5" aria-hidden="true" /> : k === 'out' ? <X className="h-5 w-5" aria-hidden="true" /> : <span className="text-p-label font-bold">E</span>}
                </span>
                <span className="min-w-0 flex-1 text-p-lead font-semibold text-p-navy">{m.name}</span>
                <span className="text-p-label font-bold text-p-navy">{k === 'in' ? 'Present' : k === 'out' ? 'Absent' : 'Excused'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {g.memberCount > g.members.length && <p className="text-p-label font-medium text-p-quiet">The other {g.memberCount - g.members.length} members count as present.</p>}
      <div className="fixed inset-x-0 bottom-[calc(72px+var(--p-safe-bottom))] z-30 border-t border-p-line bg-p-card px-4 py-3">
        <div className="mx-auto max-w-xl"><Button onClick={() => { recordMeeting(g.id, { date: isoToday(), absentIds: ids('out'), excusedIds: ids('excused') }, user.name); setSaved(true); }} data-rollcall-save>Save roll call</Button></div>
      </div>
    </div>
  );
}

/** Members (T3): everyone in the group with Call and WhatsApp. */
export function GroupMembers() {
  const g = useMyGroups()[0];
  const [q, setQ] = useState('');
  if (!g) return <EmptyState art="homecell" title="No group yet" />;
  const shown = g.members.filter((m) => !q.trim() || m.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4" data-group-members>
      <label htmlFor="gm-q" className="sr-only">Find a member</label>
      <input id="gm-q" value={q} onChange={(e) => setQ(e.target.value)} className={field} placeholder="Find a member" />
      <div className={`${card} divide-y divide-p-line px-4`}>
        {shown.map((m) => (
          <div key={m.id}>
            <PersonRow name={m.name} detail={`${m.role} · ${m.attendance}% attendance`} action={
              <span className="flex shrink-0 items-center gap-1.5">
                {m.attendance < 50 && <StatusPill tone="wait">Low</StatusPill>}
                <a href={`tel:${digits(m.phone)}`} aria-label={`Call ${m.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-soft-blue text-p-navy"><Phone className="h-5 w-5" aria-hidden="true" /></a>
                <a href={`https://wa.me/${digits(m.phone).replace(/^0/, '233')}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${m.name}`} className="p-press flex h-11 w-11 items-center justify-center rounded-full bg-p-soft-lemon text-p-navy"><MessageCircle className="h-5 w-5" aria-hidden="true" /></a>
              </span>
            } />
          </div>
        ))}
      </div>
    </div>
  );
}
