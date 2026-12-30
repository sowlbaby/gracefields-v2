import { ReactNode, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, ChevronRight, LogOut, Monitor, Timer } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { useServices } from '../context/ServicesContext';
import { SVC_TODAY, ServiceOccurrence, addDays, fmtDay, fmtTime, rosterStats, segmentTotals, typeById } from '../data/servicesData';
import { inScope, useDefaultScope } from '../components/services/servicesUi';
import { AppHeader, BottomBar, BottomSheet, Button, ChoiceCard, EmptyState, FeatureTile, HeroCard, InnerHeader, PersonRow, Section, Sheet, StatusPill, focusLight } from '../components/pwa';
import { NotificationBell } from '../components/layout/NotificationBell';
import { PreviewRolePicker } from '../components/member/PreviewRolePicker';
import { greeting } from '../akwaaba/core';
import { endSession } from '../settings/session';
import { loggedServiceIds, runningId, useServiceRun } from '../services/timekeeping';
import { WORK, WorkRole } from './roles';
import { Approvals } from './LeadershipScreens';
import { RosterBar, RosterGaps, ServiceDetail, ServicesWeek, useOpenService } from './ServicesScreens';

/*
 * The service manager's phone app (branch admins share it): the member app's home, with a greeting
 * header, the next service, what needs attention and picture tiles; inner screens with the navy header
 * and sheet; and the bottom bar with the service timer in the lemon centre.
 */

const TITLES: Record<string, string> = { week: 'This week', gaps: 'Roster gaps', timer: 'Service timer', approvals: 'Approvals', reports: 'Service reports', me: 'Me' };

/** Worship services in this role's branches, soonest first. */
function useMyServices() {
  const { instances } = useServices();
  const scope = useDefaultScope();
  return instances
    .filter((s) => inScope(scope, s.branch) && typeById(s.typeId).category === 'Worship service')
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export function ServicesApp({ tab, go, mine, onRole, onFullSystem }: { tab: string; go: (tab: string) => void; mine: WorkRole[]; onRole: (r: WorkRole) => void; onFullSystem: () => void }) {
  const [params, setParams] = useSearchParams();
  const { instances } = useServices();
  const id = params.get('id');
  // Each screen starts at the top, not where the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, id]);
  const bar = <BottomBar items={WORK.services.tabs} active={WORK.services.tabs.some((x) => x.id === tab) ? tab : 'home'} onPick={go} />;

  if (id) {
    const s = instances.find((x) => x.id === id);
    const back = () => {
      const next = new URLSearchParams(params);
      next.delete('id');
      next.delete('view');
      setParams(next);
    };
    return (
      <div className="min-h-dvh bg-p-page" data-svc-shell="service">
        <InnerHeader title={s?.name ?? 'Service'} onBack={back} />
        <Sheet overlap={false}>
          <ServiceDetail id={id} bare />
        </Sheet>
        {bar}
      </div>
    );
  }

  if (!TITLES[tab])
    return (
      <div className="min-h-dvh bg-p-navy" data-svc-shell="home">
        <Home go={go} />
        {bar}
      </div>
    );

  const body: Record<string, ReactNode> = {
    week: <ServicesWeek />,
    gaps: <RosterGaps />,
    timer: <TimerList />,
    approvals: <Approvals />,
    reports: <Reports />,
    me: <Me mine={mine} onRole={onRole} onFullSystem={onFullSystem} />,
  };
  return (
    <div className="min-h-dvh bg-p-page" data-svc-shell={tab}>
      <InnerHeader title={TITLES[tab]} onBack={tab === 'approvals' || tab === 'reports' ? () => go('home') : undefined} />
      <Sheet overlap={false}>
        <div>{body[tab]}</div>
      </Sheet>
      {bar}
    </div>
  );
}

function Home({ go }: { go: (tab: string) => void }) {
  const { user } = useSettings();
  const { role } = useAuthRole();
  const open = useOpenService();
  const all = useMyServices();
  const first = user.name.replace(/^(Rev\.|Mr\.|Mrs\.|Ms\.|Sis\.|Bro\.|Dr\.)\s+/, '').split(' ')[0];
  const until = addDays(SVC_TODAY, 14);
  const ahead = all.filter((s) => s.date >= SVC_TODAY);
  const today = ahead.filter((s) => s.date === SVC_TODAY && s.order.length);
  const next = today[0] ?? ahead[0];
  const soon = ahead.filter((s) => s.date <= until);
  const duties = soon.flatMap((s) => s.roster);
  const declined = duties.filter((r) => r.status === 'Declined').length;
  const unassigned = duties.filter((r) => !r.person).length;
  const returned = soon.filter((s) => s.approval.status === 'Returned');
  const review = all.filter((s) => s.approval.status === 'In review').length;
  const overTime = soon.filter((s) => segmentTotals(s).some((t) => t.planned > t.slot));
  const lines = [
    declined > 0 && { tone: 'stop' as const, text: declined === 1 ? '1 duty declined' : `${declined} duties declined`, onClick: () => go('gaps'), id: 'declined' },
    unassigned > 0 && { tone: 'wait' as const, text: unassigned === 1 ? '1 duty has no one' : `${unassigned} duties have no one`, onClick: () => go('gaps'), id: 'open' },
    returned.length > 0 && { tone: 'stop' as const, text: returned.length === 1 ? '1 order of service returned' : `${returned.length} orders of service returned`, onClick: () => open(returned[0].id, 'order'), id: 'returned' },
    overTime.length > 0 && { tone: 'wait' as const, text: overTime.length === 1 ? '1 order runs over its time' : `${overTime.length} orders run over their time`, onClick: () => open(overTime[0].id, 'order'), id: 'over' },
    review > 0 && { tone: 'info' as const, text: `${review} waiting for approval`, onClick: () => go('approvals'), id: 'review' },
  ].filter(Boolean) as { tone: 'stop' | 'wait' | 'info'; text: string; onClick: () => void; id: string }[];
  const monday = addDays(SVC_TODAY, -((new Date(`${SVC_TODAY}T00:00:00Z`).getUTCDay() + 6) % 7));
  const week = all.filter((s) => s.date >= monday && s.date <= addDays(monday, 6));
  const gapsSoon = declined + unassigned;

  return (
    <>
      <AppHeader greeting={`${greeting()},`} name={first} branch={role.branchScope} initials={user.initials} page="Services" right={<div className="flex items-center gap-1"><PreviewRolePicker /><NotificationBell phone /></div>}>
        {next && (
          <p className="mt-5 flex items-center gap-2 px-4 text-p-body font-medium text-p-on-navy-quiet p-sm:px-5" data-svc-next-line>
            <CalendarClock className="h-5 w-5 shrink-0 text-p-lemon" aria-hidden="true" />
            <span className="min-w-0 truncate">{next.date === SVC_TODAY ? 'Today' : fmtDay(next.date)} · {fmtTime(next.start)} · {next.name}</span>
          </p>
        )}
      </AppHeader>
      <Sheet>
        {today.length ? (
          <HeroCard eyebrow="Today" title={`Time ${today[0].name}`} detail={`${fmtTime(today[0].start)} to ${fmtTime(today[0].end)} · ${today[0].order.length} items`} art="calendar" action={<Button block={false} icon={Timer} onClick={() => open(today[0].id, 'time')} data-svc-hero>Open the timer</Button>} />
        ) : next ? (
          <HeroCard eyebrow="Next service" title={next.name} detail={`${fmtDay(next.date)} · ${fmtTime(next.start)} · roster ${rosterStats(next).pct}% filled`} art="church" action={<Button block={false} onClick={() => open(next.id, 'order')} data-svc-hero>Open</Button>} />
        ) : (
          <HeroCard title="No services ahead" detail="New services show here once they are planned." art="church" />
        )}

        {lines.length > 0 && (
          <Section title="Needs attention">
            <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-svc-attention>
              {lines.map((l) => (
                <li key={l.id}>
                  <button type="button" onClick={l.onClick} className={`p-press flex min-h-13 w-full items-center justify-between gap-2 py-2 text-left ${focusLight}`} data-svc-attention-row={l.id}>
                    <StatusPill tone={l.tone}>{l.text}</StatusPill>
                    <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FeatureTile label="This week" art="calendar" soft="blue" count={week.length} onClick={() => go('week')} data-svc-tile="week" />
          <FeatureTile label="Roster gaps" art="usher" soft="amber" count={gapsSoon} onClick={() => go('gaps')} data-svc-tile="gaps" />
          <FeatureTile label="Service timer" art="checkin" soft="lemon" onClick={() => go('timer')} data-svc-tile="timer" />
          <FeatureTile label="Order of service" art="bible" soft="teal" onClick={() => next && open(next.id, 'order')} disabled={!next} data-svc-tile="order" />
          <FeatureTile label="Approvals" art="certificate" soft="purple" count={review} onClick={() => go('approvals')} data-svc-tile="approvals" />
          <FeatureTile label="Service reports" art="choir" soft="rose" onClick={() => go('reports')} data-svc-tile="reports" />
        </div>

        {week.length > 0 && (
          <Section title="This week" action={<button type="button" onClick={() => go('week')} className={`min-h-11 text-p-body font-bold text-p-navy underline underline-offset-4 ${focusLight}`}>See all</button>}>
            <ul className="space-y-3" data-svc-home-week>
              {week.slice(0, 4).map((s) => <li key={s.id}><WeekRow s={s} onOpen={() => open(s.id)} /></li>)}
            </ul>
          </Section>
        )}
      </Sheet>
    </>
  );
}

/** A service in a timeline: day on the left, a soft card with the name, time and roster. */
function WeekRow({ s, onOpen }: { s: ServiceOccurrence; onOpen: () => void }) {
  const past = s.date < SVC_TODAY;
  return (
    <div className={`flex gap-3 ${past ? 'opacity-60' : ''}`} data-p-timeline>
      <span className="w-12 shrink-0 pt-3 text-center leading-none">
        <span className="block text-p-label font-bold uppercase text-p-quiet">{fmtDay(s.date, { weekday: 'short' })}</span>
        <span className="mt-1 block text-p-title font-bold tabular-nums text-p-navy">{fmtDay(s.date, { day: 'numeric' })}</span>
      </span>
      <button type="button" onClick={onOpen} className={`p-press min-w-0 flex-1 rounded-p-card p-4 text-left ${s.date === SVC_TODAY ? 'bg-p-soft-lemon' : 'bg-p-soft-blue'} ${focusLight}`} data-svc-home-row={s.id}>
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block text-p-lead font-semibold leading-snug text-p-navy">{s.name}</span>
            <span className="block text-p-label font-medium text-p-blue">{fmtTime(s.start)} to {fmtTime(s.end)}</span>
          </span>
          <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
        </span>
        <span className="mt-3 block"><RosterBar s={[s]} /></span>
      </button>
    </div>
  );
}

/** A service to time: a card with its day, name and timer state. */
function TimerRow({ s, onOpen }: { s: ServiceOccurrence; onOpen: () => void }) {
  const [run] = useServiceRun(s);
  const live = !!run.startedAt && !run.endedAt;
  return (
    <button type="button" onClick={onOpen} className={`p-press flex w-full items-center gap-3 rounded-p-card border border-p-line bg-p-card p-4 text-left ${focusLight}`} data-svc-timer-row={s.id}>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${live ? 'bg-p-lemon text-p-navy' : 'bg-p-soft-purple text-p-navy'}`} aria-hidden="true">
        <Timer className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-p-lead font-semibold leading-snug text-p-navy">{s.name}</span>
        <span className="block text-p-label font-medium text-p-quiet">{s.date === SVC_TODAY ? 'Today' : fmtDay(s.date)} · {fmtTime(s.start)} · {s.order.length} items</span>
      </span>
      {run.endedAt ? <StatusPill tone="ok">Timed</StatusPill> : live ? <StatusPill tone="wait">{runningId(run) ? 'Running' : 'Started'}</StatusPill> : <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />}
    </button>
  );
}

/** Today's services to time, then the next few, so the order can be checked before the day. */
function TimerList() {
  const open = useOpenService();
  const all = useMyServices().filter((s) => s.order.length);
  const today = all.filter((s) => s.date === SVC_TODAY);
  const soon = all.filter((s) => s.date > SVC_TODAY).slice(0, 4);
  return (
    <div className="space-y-7" data-svc-timer>
      <HeroCard tone="lemon" title={today.length ? `${today.length} ${today.length === 1 ? 'service' : 'services'} to time today` : 'No service today'} detail={today.length ? 'Open it and tap Start service.' : 'The timer opens on the day of a service.'} art="checkin" />
      {today.length > 0 && (
        <Section title="Today">
          <ul className="space-y-3">{today.map((s) => <li key={s.id}><TimerRow s={s} onOpen={() => open(s.id, 'time')} /></li>)}</ul>
        </Section>
      )}
      {soon.length > 0 && (
        <Section title="Coming up">
          <p className="-mt-2 text-p-body text-p-quiet">Check the order of service before the day.</p>
          <ul className="space-y-3">{soon.map((s) => <li key={s.id}><TimerRow s={s} onOpen={() => open(s.id, 'order')} /></li>)}</ul>
        </Section>
      )}
    </div>
  );
}

/** Services already timed, newest first. */
function Reports() {
  const open = useOpenService();
  const logged = new Set(loggedServiceIds());
  const done = useMyServices().filter((s) => logged.has(s.id)).reverse();
  if (!done.length) return <EmptyState art="calendar" title="No reports yet" detail="A report appears here once a service has been timed." />;
  return <ul className="space-y-3" data-svc-reports>{done.map((s) => <li key={s.id}><TimerRow s={s} onOpen={() => open(s.id, 'time')} /></li>)}</ul>;
}

function Me({ mine, onRole, onFullSystem }: { mine: WorkRole[]; onRole: (r: WorkRole) => void; onFullSystem: () => void }) {
  const navigate = useNavigate();
  const { user } = useSettings();
  const [out, setOut] = useState(false);
  const signOut = () => {
    endSession();
    try {
      sessionStorage.removeItem('gfc_work_2fa');
    } catch {
      /* nothing to clear */
    }
    navigate('/login', { replace: true });
  };
  return (
    <div className="space-y-7" data-svc-me>
      <div className="rounded-p-card border border-p-line bg-p-card px-4"><PersonRow name={user.name} detail={user.title} /></div>
      {mine.length > 1 && (
        <Section title="My roles">
          <div className="space-y-3">
            {mine.map((r) => <ChoiceCard key={r} name="svc-role" value={r} icon={WORK[r].icon} title={WORK[r].label} checked={r === 'services'} onChange={() => onRole(r)} data-svc-role={r} />)}
          </div>
        </Section>
      )}
      <div className="space-y-3">
        <Button tone="white" icon={Monitor} onClick={onFullSystem} data-svc-full>Full system</Button>
        <Button tone="white" icon={LogOut} onClick={() => setOut(true)} data-svc-signout>Sign out</Button>
      </div>
      <BottomSheet open={out} title="Sign out?" onClose={() => setOut(false)}>
        <div className="space-y-3 pb-2">
          <p className="text-p-body text-p-text">You will need your password and code to sign in again.</p>
          <Button tone="navy" icon={LogOut} onClick={signOut}>Sign out</Button>
          <Button tone="ghost" onClick={() => setOut(false)}>Stay signed in</Button>
        </div>
      </BottomSheet>
    </div>
  );
}
