import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck, CalendarPlus, CheckCircle2, ChevronRight, Gift, GraduationCap, HeartHandshake, IdCard, ScanLine, Ticket, UserCheck, Users } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { useEventRegs } from '../../context/EventRegContext';
import { useSettings } from '../../context/SettingsContext';
import { useCare } from '../../care/store';
import { celebrationPauses } from '../../care/cases';
import { INITIAL_EVENTS, SVC_TODAY, addDays, fmtDay, fmtTime } from '../../data/servicesData';
import { useGroups } from '../../context/GroupsContext';
import { myGroupsOf } from './GroupsTab';
import { finishList, profileOf, useRecords } from '../../member/records';
import { balanceOf } from '../../data/eventRegData';
import { nextService } from '../../member/checkin';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { card, Primary } from '../../components/member/memberUi';

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** The next date a weekly group meets, from the sample's today. */
export function nextMeeting(day: string): string {
  const today = new Date(`${SVC_TODAY}T12:00:00Z`).getUTCDay();
  const target = DAYS.indexOf(day);
  const gap = target < 0 ? 0 : (target - today + 7) % 7;
  return gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : fmtDay(addDays(SVC_TODAY, gap));
}

/** A one-event calendar file for the next service. */
function addToCalendar(name: string, isoDate: string, start: string, place: string) {
  const stamp = `${isoDate.replace(/-/g, '')}T${start.replace(':', '')}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gracefields Chapel//Member//EN', 'BEGIN:VEVENT', `UID:${name}-${isoDate}@gracefields`, `DTSTART;TZID=Africa/Accra:${stamp}`, `SUMMARY:${name}`, `LOCATION:${place}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${isoDate}-${name.toLowerCase().replace(/\W+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

const MONTHS: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const isoOf = (d: string) => {
  const [day, mon, year] = d.split(' ');
  return `${year}-${MONTHS[mon]}-${day.padStart(2, '0')}`;
};

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={`${card} p-4`} aria-label={title}>
      <div className="flex min-h-[32px] items-center justify-between gap-3">
        <h2 className="text-[18px] font-bold text-[#1B2A4E]">{title}</h2>
        {action}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** H1 to H7. One Today card, up to 3 things to do, shortcuts, updates, groups, journey. No giving figures. */
export function HomeTab({ news }: { news: ReactNode }) {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const { groups: liveGroups } = useGroups();
  useRecords();
  const missing = a.kind === 'visitor' ? [] : finishList(profileOf(a.userId));
  const { user } = useSettings();
  const { instances } = useServices();
  const { regs } = useEventRegs();
  const { store: care } = useCare();
  const { sessions, stateFor } = useMemberCheckIn();
  const branch = scopeName(a.branchId);
  const allowPrayer = useSettingValue<boolean>('portal.prayer', branch);

  // Duties and bookings belong to this person only.
  const duties = instances
    .flatMap((s) => s.roster.filter((d) => d.person === user.name).map((d) => ({ s, d })))
    .filter(({ s }) => s.date >= SVC_TODAY)
    .sort((x, y) => x.s.date.localeCompare(y.s.date));
  const pending = duties.filter(({ d }) => d.status === 'Pending');
  const servingToday = duties.find(({ s }) => s.date === SVC_TODAY);
  const owing = regs.filter((r) => (r.personId === (a.userId === 'u-agyemang' ? 'p-5' : a.personId) || r.bookedBy === user.name) && r.status !== 'Cancelled' && balanceOf(r) > 0);

  /* H1: the one most important thing right now. */
  const openOnes = sessions.filter((s) => stateFor(s) === 'open');
  const doneOnes = sessions.filter((s) => stateFor(s) === 'already');
  const next = nextService();
  let today: ReactNode;
  if (openOnes.length) {
    const s = openOnes[0];
    today = (
      <div data-today="open">
        <p className="text-[15px] font-bold text-[#5C636B]">Check in is open</p>
        <p className="text-[20px] font-bold text-[#1B2A4E]">{openOnes.length > 1 ? openOnes.map((x) => x.name).join(' and ') : s.name}</p>
        <p className="text-[16px] text-[#363F48]">{time12(s.start)} · {s.venue}</p>
        <Primary className="mt-3" onClick={() => navigate('/mobile/member?tab=checkin')} data-today-go>
          <ScanLine className="h-5 w-5" aria-hidden="true" />
          Check in
        </Primary>
      </div>
    );
  } else if (servingToday && servingToday.d.status === 'Pending') {
    today = (
      <div data-today="serving">
        <p className="text-[15px] font-bold text-[#5C636B]">You are serving</p>
        <p className="text-[20px] font-bold text-[#1B2A4E]">{servingToday.d.role}</p>
        <p className="text-[16px] text-[#363F48]">{servingToday.s.name} · {fmtTime(servingToday.s.start)}</p>
        <Primary className="mt-3" onClick={() => navigate('/mobile/member?tab=duties')}>Confirm</Primary>
      </div>
    );
  } else if (doneOnes.length) {
    today = (
      <div className="flex items-center gap-3" data-today="done">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EEF6DA] text-[#3D7A1C]"><CheckCircle2 className="h-6 w-6" aria-hidden="true" /></span>
        <p className="text-[18px] font-bold text-[#1B2A4E]">You are checked in. Welcome.</p>
      </div>
    );
  } else if (next) {
    today = (
      <div data-today="next">
        <p className="text-[15px] font-bold text-[#5C636B]">Next service</p>
        <p className="text-[20px] font-bold text-[#1B2A4E]">{next.name}</p>
        <p className="text-[16px] text-[#363F48]">{next.dayLabel} {next.date} · {time12(next.startTime)} · {next.branch}</p>
        <Primary className="mt-3" onClick={() => addToCalendar(next.name, isoOf(next.date), next.startTime, next.branch)}>
          <CalendarPlus className="h-5 w-5" aria-hidden="true" />
          Add to calendar
        </Primary>
      </div>
    );
  }

  /* H2: up to three things that need doing. */
  const forYou: { id: string; label: string; detail: string; to: string; icon: typeof Ticket }[] = [
    ...pending.slice(0, 1).map(({ s, d }) => ({ id: 'duty', label: `Confirm your duty: ${d.role}`, detail: `${s.name} · ${fmtDay(s.date)}`, to: '/mobile/member?tab=duties', icon: UserCheck })),
    ...owing.slice(0, 1).map((r) => ({
      id: 'balance',
      label: 'Pay your event balance',
      // The whole household's balance for that event, under the event's name.
      detail: `GHS ${owing.filter((x) => x.eventId === r.eventId).reduce((n, x) => n + balanceOf(x), 0)} · ${INITIAL_EVENTS.find((e) => e.id === r.eventId)?.name ?? 'Event'}`,
      to: `/services/events/${r.eventId}/register`,
      icon: Ticket,
    })),
    ...(a.journey ? [{ id: 'lesson', label: `Class lesson ${a.journey.nextWhen.toLowerCase().startsWith('tomorrow') ? 'tomorrow' : a.journey.nextWhen}`, detail: a.journey.next, to: '', icon: GraduationCap }] : []),
    ...(missing.length ? [{ id: 'profile', label: 'Finish your profile', detail: missing.slice(0, 2).map((m) => m.label).join(', '), to: '/mobile/member?tab=profile', icon: IdCard }] : []),
  ].slice(0, 3);

  /* H3: six shortcuts at most. */
  const shortcuts = [
    ...(allowPrayer ? [{ id: 'prayer', label: 'Prayer', icon: HeartHandshake, to: '/mobile/member?tab=prayer' }] : []),
    { id: 'groups', label: 'Groups', icon: Users, to: '/mobile/member?tab=groups' },
    { id: 'events', label: 'Events', icon: Ticket, to: '/services/events' },
    { id: 'attendance', label: 'My attendance', icon: CalendarCheck, to: '/mobile/member?tab=attendance' },
    { id: 'card', label: 'My card', icon: IdCard, to: '/mobile/member?tab=card' },
  ].slice(0, 6);

  const groups = myGroupsOf(liveGroups, a);
  // H7: one simple greeting on a birthday, unless a pastor has paused celebrations (never says why).
  const birthday = a.dob.slice(5) === SVC_TODAY.slice(5) && !celebrationPauses(care, SVC_TODAY).has(a.fullName.toLowerCase());

  return (
    <div className="space-y-4" data-member-home>
      <header className="gf-hero-gradient rounded-[16px] px-5 py-5 text-white">
        <p className="text-[15px] text-white/80">{branch} · Sample data</p>
        <h2 className="mt-0.5 text-[22px] font-bold text-white">{birthday ? `Happy birthday, ${a.firstName}!` : `Hi, ${a.firstName}`}</h2>
        {birthday && <p className="mt-1 flex items-center gap-2 text-[16px] text-white/90" data-birthday><Gift className="h-5 w-5" aria-hidden="true" />We thank God for you today.</p>}
      </header>

      {today && <section className={`${card} p-5`} aria-label="Today" data-today-card>{today}</section>}

      {forYou.length > 0 && (
        <Section title="For you">
          <ul className="divide-y divide-[#E3E7EE]" data-for-you>
            {forYou.map((f) => (
              <li key={f.id}>
                {f.to ? (
                  <button type="button" onClick={() => navigate(f.to)} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left" data-for-you-item={f.id}>
                    <f.icon className="h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-bold text-[#1B2A4E]">{f.label}</span>
                      <span className="block truncate text-[15px] text-[#5C636B]">{f.detail}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#8A919A]" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="flex min-h-[60px] items-center gap-3 py-2" data-for-you-item={f.id}>
                    <f.icon className="h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-bold text-[#1B2A4E]">{f.label}</span>
                      <span className="block truncate text-[15px] text-[#5C636B]">{f.detail}</span>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <nav aria-label="Shortcuts" className="grid grid-cols-3 gap-3" data-shortcuts>
        {shortcuts.map((s) => (
          <button key={s.id} type="button" onClick={() => navigate(s.to)} className={`${card} flex min-h-[88px] flex-col items-center justify-center gap-1.5 p-2 text-center`} data-shortcut={s.id}>
            <s.icon className="h-6 w-6 text-[#2B4373]" aria-hidden="true" />
            <span className="text-[15px] font-bold leading-tight text-[#1B2A4E]">{s.label}</span>
          </button>
        ))}
      </nav>

      {news}

      {groups.length > 0 && (
        <Section title="My groups">
          <ul className="divide-y divide-[#E3E7EE]" data-my-groups>
            {groups.map((g) => (
              <li key={g.id} className="py-2.5">
                <p className="text-[16px] font-bold text-[#1B2A4E]">{g.name}</p>
                <p className="text-[15px] text-[#5C636B]">Next: {nextMeeting(g.day)} · {time12(g.time)} · {g.locality}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {a.journey && (
        <Section title="My journey">
          <div data-my-journey>
            <p className="text-[16px] font-bold text-[#1B2A4E]">{a.journey.className}</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#E8ECF5]" role="progressbar" aria-valuemin={0} aria-valuemax={a.journey.total} aria-valuenow={a.journey.done} aria-label="Lessons done">
              <div className="h-full rounded-full bg-[#A6CE39]" style={{ width: `${(a.journey.done / a.journey.total) * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[15px] text-[#363F48]">{a.journey.done} of {a.journey.total} lessons done · Next: {a.journey.nextWhen}</p>
          </div>
        </Section>
      )}
    </div>
  );
}
