import { lazy, ReactNode, Suspense } from 'react';
import { ThemeSwitch } from '../../components/ui/ThemeSwitch';
import { ChevronRight, Gift, GraduationCap, IdCard, ScanLine, CalendarPlus, Ticket, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useServices } from '../../context/ServicesContext';
import { useEventRegs } from '../../context/EventRegContext';
import { useSettings } from '../../context/SettingsContext';
import { useCare } from '../../care/store';
import { celebrationPauses } from '../../care/cases';
import { INITIAL_EVENTS, SVC_TODAY, addDays, fmtDay, fmtTime } from '../../data/servicesData';
import { useGroups } from '../../context/GroupsContext';
import { myGroupsOf } from '../../member/groups';
import { finishList, profileOf, useRecords } from '../../member/records';
import { balanceOf } from '../../data/eventRegData';
import { nextService } from '../../member/checkin';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { useMemberAccount, useTabOn } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { useSettingValue } from '../../settings/useProcessRules';
import { memberServices } from '../../member/services';
import { AppHeader, Button, DateBlock, FeatureTile, HeroCard, ProgressCard, Section, Sheet } from '../../components/pwa';
import type { ArtName } from '../../components/pwa';
import { NotificationBell } from '../../components/layout/NotificationBell';
import { PreviewRolePicker } from '../../components/member/PreviewRolePicker';
import { profileOf as photoOf } from '../../member/records';

// Daily Word loads only where the branch has it switched on.
const TodayWordCard = lazy(() => import('./TodayWordCard').then((m) => ({ default: m.TodayWordCard })));

const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** The next date a weekly group meets, from the sample's today. */
export function nextMeeting(day: string): string {
  const iso = nextMeetingIso(day);
  return iso === SVC_TODAY ? 'Today' : iso === addDays(SVC_TODAY, 1) ? 'Tomorrow' : fmtDay(iso);
}
/** The date of that next meeting. */
export function nextMeetingIso(day: string): string {
  const today = new Date(`${SVC_TODAY}T12:00:00Z`).getUTCDay();
  const target = DAYS.indexOf(day);
  return addDays(SVC_TODAY, target < 0 ? 0 : (target - today + 7) % 7);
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

const greetingNow = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,';
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "You are ushering on Sunday" for the teams people name that way; otherwise the duty's own name. */
const servingTitle = (role: string, iso: string) => {
  const when = iso === SVC_TODAY ? 'today' : `on ${WEEKDAYS[new Date(`${iso}T12:00:00Z`).getUTCDay()]}`;
  return /usher/i.test(role) ? `You are ushering ${when}` : /choir|music|singer/i.test(role) ? `You are singing ${when}` : `You are serving ${when}: ${role}`;
};

interface Coming { id: string; iso: string; title: string; detail: string; to: string; group?: boolean }

/** T1 Home: navy header with the one thing to do, then For you, My church, Coming up, My journey, Church news. No giving figures. */
export function HomeTab({ news }: { news: ReactNode }) {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const tabOn = useTabOn();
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
  // Ages 13 to 17 and visitors never see giving.
  const showGiving = useSettingValue<boolean>('portal.giving', branch) && a.kind === 'member';
  const onlineGiving = useSettingValue<boolean>('portal.onlineGiving');
  const visitor = a.kind === 'visitor';

  // Duties and bookings belong to this person only.
  const duties = instances
    .flatMap((s) => s.roster.filter((d) => d.person === user.name).map((d) => ({ s, d })))
    .filter(({ s }) => s.date >= SVC_TODAY)
    .sort((x, y) => x.s.date.localeCompare(y.s.date));
  const pending = duties.filter(({ d }) => d.status === 'Pending');
  // A duty still to confirm in the coming week.
  const servingSoon = pending.find(({ s }) => s.date <= addDays(SVC_TODAY, 6));
  const owing = regs.filter((r) => (r.personId === (a.userId === 'u-agyemang' ? 'p-5' : a.personId) || r.bookedBy === user.name) && r.status !== 'Cancelled' && balanceOf(r) > 0);

  /* The hero: the one most important thing right now. */
  const openOnes = sessions.filter((s) => stateFor(s) === 'open');
  const doneOnes = sessions.filter((s) => stateFor(s) === 'already');
  const next = nextService();
  let hero: ReactNode = null;
  let heroState = '';
  if (openOnes.length) {
    const s = openOnes[0];
    heroState = 'open';
    hero = (
      <HeroCard tone="lemon" eyebrow="Check in is open" title={openOnes.length > 1 ? openOnes.map((x) => x.name).join(' and ') : s.name} detail={`${time12(s.start)}, ${s.venue}`} art="welcome"
        action={<Button tone="navy" block={false} icon={ScanLine} onClick={() => navigate('/mobile/member?tab=checkin')} data-today-go>Check in</Button>} />
    );
  } else if (servingSoon && (servingSoon.s.date === SVC_TODAY || !doneOnes.length)) {
    heroState = 'serving';
    hero = (
      <HeroCard title={servingTitle(servingSoon.d.role, servingSoon.s.date)} detail={`${servingSoon.s.name}, ${fmtTime(servingSoon.s.start)}`} art="usher"
        action={<Button block={false} onClick={() => navigate('/mobile/member?tab=duties')}>Confirm</Button>} />
    );
  } else if (doneOnes.length) {
    heroState = 'done';
    hero = <HeroCard title={`You are in. Welcome, ${a.firstName}.`} detail={doneOnes.map((s) => s.name).join(' and ')} art="checkin" />;
  } else if (next) {
    heroState = 'next';
    hero = (
      <HeroCard eyebrow="Next service" title={next.name} detail={`${next.dayLabel} ${next.date.split(' ').slice(0, 2).join(' ')}, ${time12(next.startTime)}`} art="church"
        action={<Button block={false} icon={CalendarPlus} onClick={() => addToCalendar(next.name, isoOf(next.date), next.startTime, next.branch)}>Add to calendar</Button>} />
    );
  }

  /* For you: only what needs doing, in one card. */
  const forYou: { id: string; label: string; detail: string; to: string; icon: typeof Ticket }[] = [
    // Not repeated when the hero already asks to confirm it.
    ...pending.filter((x) => !(heroState === 'serving' && x === servingSoon)).slice(0, 1).map(({ s, d }) => ({ id: 'duty', label: `Confirm your duty: ${d.role}`, detail: `${s.name} · ${fmtDay(s.date)}`, to: '/mobile/member?tab=duties', icon: UserCheck })),
    ...owing.slice(0, 1).map((r) => ({
      id: 'balance',
      label: 'Pay your event balance',
      // The whole household's balance for that event, under the event's name.
      detail: `GHS ${owing.filter((x) => x.eventId === r.eventId).reduce((n, x) => n + balanceOf(x), 0)} · ${INITIAL_EVENTS.find((e) => e.id === r.eventId)?.name ?? 'Event'}`,
      to: '/mobile/member?tab=events&view=mine',
      icon: Ticket,
    })),
    ...(a.journey ? [{ id: 'lesson', label: `Class lesson ${a.journey.nextWhen.toLowerCase().startsWith('tomorrow') ? 'tomorrow' : a.journey.nextWhen}`, detail: a.journey.next, to: '/mobile/member?tab=journey', icon: GraduationCap }] : []),
    ...(missing.length ? [{ id: 'profile', label: 'Finish your profile', detail: missing.slice(0, 2).map((m) => m.label).join(', '), to: '/mobile/member?tab=profile', icon: IdCard }] : []),
  ].slice(0, 3);

  /* My church: six tiles at most. Visitors get Services, Events, Prayer, Word and Help. */
  const tiles: { id: string; label: string; art: ArtName; soft: 'rose' | 'lemon' | 'amber' | 'blue' | 'teal' | 'purple'; to: string }[] = visitor
    ? [
        { id: 'services', label: 'Services', art: 'church', soft: 'blue', to: '/mobile/member?tab=services' },
        { id: 'events', label: 'Events', art: 'camp', soft: 'amber', to: '/mobile/member?tab=events' },
        ...(allowPrayer ? [{ id: 'prayer', label: 'Prayer', art: 'praying' as ArtName, soft: 'rose' as const, to: '/mobile/member?tab=prayer' }] : []),
        { id: 'word', label: 'Word', art: 'bible', soft: 'teal', to: '/mobile/member?tab=word' },
        { id: 'help', label: 'Help', art: 'chat', soft: 'teal', to: '/mobile/member?tab=help' },
      ]
    : [
        ...(allowPrayer ? [{ id: 'prayer', label: 'Prayer', art: 'praying' as ArtName, soft: 'rose' as const, to: '/mobile/member?tab=prayer' }] : []),
        { id: 'word', label: 'Word', art: 'bible', soft: 'teal', to: '/mobile/member?tab=word' },
        { id: 'groups', label: 'Groups', art: 'homecell', soft: 'lemon', to: '/mobile/member?tab=groups' },
        { id: 'events', label: 'Events', art: 'camp', soft: 'amber', to: '/mobile/member?tab=events' },
        ...(showGiving ? [{ id: 'give', label: 'Give', art: 'offering' as ArtName, soft: 'blue' as const, to: onlineGiving ? '/mobile/member?tab=giving' : '/mobile/member?tab=give' }] : []),
        { id: 'attendance', label: 'Attendance', art: 'calendar', soft: 'blue', to: '/mobile/member?tab=attendance' },
        { id: 'card', label: 'My card', art: 'checkin', soft: 'lemon', to: '/mobile/member?tab=card' },
      ];

  /* Coming up: the next three things, services, events and group meetings together. */
  const groups = visitor ? [] : myGroupsOf(liveGroups, a);
  const coming: Coming[] = [
    ...memberServices(instances, 'mine', branch).filter((s) => s.date > SVC_TODAY).slice(0, 3).map((s) => ({ id: `s-${s.id}`, iso: s.date, title: s.name, detail: `${time12(s.start)} · ${s.venue}`, to: `/mobile/member?tab=service&id=${encodeURIComponent(s.id)}` })),
    ...INITIAL_EVENTS.filter((e) => e.start >= SVC_TODAY && e.status !== 'Draft' && e.status !== 'Completed').map((e) => ({ id: `e-${e.id}`, iso: e.start, title: e.name, detail: `${time12(e.startTime)} · ${e.venue}`, to: `/mobile/member?tab=event&id=${e.id}` })),
    ...groups.map((g) => ({ id: `g-${g.id}`, iso: nextMeetingIso(g.day), title: g.name, detail: `${time12(g.time)} · ${g.locality}`, to: '/mobile/member?tab=groups', group: true })),
  ]
    .sort((x, y) => x.iso.localeCompare(y.iso))
    .slice(0, 3);

  // One simple greeting on a birthday, unless a pastor has paused celebrations (never says why).
  const birthday = a.dob.slice(5) === SVC_TODAY.slice(5) && !celebrationPauses(care, SVC_TODAY).has(a.fullName.toLowerCase());

  return (
    <div data-member-home>
      <AppHeader
        greeting={birthday ? 'Happy birthday,' : greetingNow()}
        name={a.firstName}
        branch={branch}
        photo={photoOf(a.userId).photo}
        initials={a.initials}
        page="Home"
        stuckClassName="lg:left-[240px]"
        // On a computer the header sits as a large card in the content column.
        className="lg:mt-4 lg:rounded-p-hero"
        right={
          <div className="flex shrink-0 items-center gap-2">
            <PreviewRolePicker />
            <ThemeSwitch />
            <NotificationBell phone />
          </div>
        }
      >
        <div className="mx-auto mt-5 max-w-xl space-y-3 px-4 p-sm:px-5">
          {birthday && <p className="flex items-center gap-2 text-p-body text-p-on-navy" data-birthday><Gift className="h-5 w-5 shrink-0 text-p-lemon" aria-hidden="true" />We thank God for you today.</p>}
          {hero && <div data-today-card><div data-today={heroState}>{hero}</div></div>}
        </div>
      </AppHeader>

      <Sheet bar={false}>
        {tabOn('word') && <Suspense fallback={null}><TodayWordCard /></Suspense>}
        {forYou.length > 0 && (
          <Section title="For you">
            <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-for-you>
              {forYou.map((f) => {
                const inner = (
                  <>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-amber text-p-navy"><f.icon className="h-6 w-6" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-p-lead font-semibold text-p-navy">{f.label}</span>
                      <span className="block truncate text-p-label font-medium text-p-quiet">{f.detail}</span>
                    </span>
                  </>
                );
                return (
                  <li key={f.id}>
                    {f.to ? (
                      <button type="button" onClick={() => navigate(f.to)} className="p-press flex min-h-18 w-full items-center gap-3 py-3 text-left" data-for-you-item={f.id}>
                        {inner}
                        <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                      </button>
                    ) : (
                      <div className="flex min-h-18 items-center gap-3 py-3" data-for-you-item={f.id}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        <Section title="My church">
          <nav aria-label="My church" className="grid grid-cols-2 gap-3" data-shortcuts>
            {tiles.filter((s) => tabOn(s.id)).slice(0, 6).map((s) => (
              <FeatureTile key={s.id} label={s.label} art={s.art} soft={s.soft} onClick={() => navigate(s.to)} data-shortcut={s.id} />
            ))}
          </nav>
        </Section>

        {coming.length > 0 && (
          <Section title="Coming up" action={<Button tone="ghost" block={false} className="min-h-12 px-2" onClick={() => navigate('/mobile/member?tab=services')}>See all</Button>}>
            <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-coming-up>
              {coming.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => navigate(c.to)} className="p-press flex min-h-18 w-full items-center gap-3 py-3 text-left" data-coming={c.id} data-my-group={c.group ? '' : undefined}>
                    <DateBlock iso={c.iso} tone={c.group ? 'lemon' : 'navy'} />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block text-p-lead font-semibold text-p-navy">{c.title}</span>
                      <span className="block text-p-label font-medium text-p-quiet">{c.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {a.journey && (
          <Section title="My journey">
            <div data-my-journey>
              <ProgressCard title={a.journey.className} done={a.journey.done} total={a.journey.total} next={`Next: ${a.journey.nextWhen}`} onClick={() => navigate('/mobile/member?tab=journey')} />
            </div>
          </Section>
        )}

        {news}
      </Sheet>
    </div>
  );
}
