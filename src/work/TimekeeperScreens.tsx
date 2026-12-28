import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, FileText, Timer } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useServices } from '../context/ServicesContext';
import { fmtLong, fmtTime, ServiceOccurrence, SVC_TODAY } from '../data/servicesData';
import { isLive } from '../settings/access';
import { isBranchId, scopeName } from '../settings/branches';
import { loggedServiceIds, runningId, useServiceRun } from '../services/timekeeping';
import { Timekeeper } from '../components/services/timekeeper';
import { Button, EmptyState, HeroCard, StatusPill } from '../components/pwa';
import { card } from '../components/member/memberUi';
import { workLink } from './WorkPage';

/*
 * Service time on a phone (service manager team): today's services, the live timer for one of them,
 * and the reports of services already timed. The timer is the same one as the full system's
 * Time adherence tab, so both show the same log.
 */

/** The branch on the user's assignment; church-wide roles see every branch. */
function useMyBranch(): string | null {
  const { user } = useSettings();
  const b = user.assignments.find((a) => isLive(a) && a.branchId && isBranchId(a.branchId))?.branchId;
  return b ? scopeName(b) : null;
}

function OpenService({ id, back }: { id: string; back: string }) {
  const navigate = useNavigate();
  const { instances } = useServices();
  const s = instances.find((x) => x.id === id);
  if (!s) return <EmptyState art="church" title="Service not found" action={<Button tone="navy" onClick={() => navigate(back)}>Back</Button>} />;
  return (
    <div className="space-y-4" data-timekeeper-service={s.id}>
      <button type="button" onClick={() => navigate(back)} className="p-press inline-flex min-h-11 items-center gap-1.5 text-p-body font-bold text-p-navy">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
      </button>
      <div>
        <h2 className="text-p-title font-bold text-p-navy">{s.name}</h2>
        <p className="text-p-label text-p-quiet">{fmtLong(s.date)} · {fmtTime(s.start)} to {fmtTime(s.end)} · {s.branch}</p>
      </div>
      <Timekeeper service={s} phone />
    </div>
  );
}

function ServiceRow({ s, back }: { s: ServiceOccurrence; back: string }) {
  const navigate = useNavigate();
  const [run] = useServiceRun(s);
  const live = !!run.startedAt && !run.endedAt;
  const status = run.endedAt ? <StatusPill tone="ok">Timed</StatusPill> : live ? <StatusPill tone="wait">{runningId(run) ? 'Running' : 'Started'}</StatusPill> : null;
  return (
    <li>
      <button type="button" onClick={() => navigate(`${back}&id=${encodeURIComponent(s.id)}`)} className={`${card} p-press flex w-full items-center gap-3 p-4 text-left`} data-timekeeper-open={s.id}>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${live ? 'bg-p-lemon text-p-navy' : 'bg-p-soft-purple text-p-navy'}`}>
          <Timer className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-p-lead font-semibold text-p-navy">{s.name}</span>
          <span className="block truncate text-p-label text-p-quiet">
            {s.date === SVC_TODAY ? 'Today' : fmtLong(s.date)} · {fmtTime(s.start)} · {s.order.length} items{s.branch ? ` · ${s.branch}` : ''}
          </span>
        </span>
        {status}
        <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Today: the services to time, then the next few days. */
export function TimekeeperHome() {
  const [params] = useSearchParams();
  const { instances } = useServices();
  const branch = useMyBranch();
  const back = workLink('timekeeper', 'home');
  const id = params.get('id');
  if (id) return <OpenService id={id} back={back} />;

  const mine = instances.filter((s) => (!branch || s.branch === branch) && s.order.length);
  const today = mine.filter((s) => s.date === SVC_TODAY).sort((a, b) => a.start.localeCompare(b.start));
  const soon = mine.filter((s) => s.date > SVC_TODAY).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 4);

  return (
    <div className="space-y-6" data-timekeeper-home>
      <HeroCard
        eyebrow="Service time"
        title={today.length ? `${today.length} ${today.length === 1 ? 'service' : 'services'} to time today` : 'No service today'}
        detail={today.length ? 'Open it and tap Start service.' : 'The timer opens on the day of a service.'}
        art="calendar"
      />
      {today.length > 0 && (
        <section>
          <h2 className="mb-3 text-p-lead font-semibold text-p-navy">Today</h2>
          <ul className="space-y-3">{today.map((s) => <ServiceRow key={s.id} s={s} back={back} />)}</ul>
        </section>
      )}
      {soon.length > 0 && (
        <section>
          <h2 className="mb-1 text-p-lead font-semibold text-p-navy">Coming up</h2>
          <p className="mb-3 text-p-label text-p-quiet">Check the order of service before the day.</p>
          <ul className="space-y-3">{soon.map((s) => <ServiceRow key={s.id} s={s} back={back} />)}</ul>
        </section>
      )}
    </div>
  );
}

/** Reports: services already timed, newest first. */
export function TimekeeperReports() {
  const [params] = useSearchParams();
  const { instances } = useServices();
  const branch = useMyBranch();
  const back = workLink('timekeeper', 'reports');
  const id = params.get('id');
  if (id) return <OpenService id={id} back={back} />;

  const logged = new Set(loggedServiceIds());
  const done = instances.filter((s) => logged.has(s.id) && (!branch || s.branch === branch)).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start));
  return (
    <div className="space-y-4" data-timekeeper-reports>
      <h2 className="flex items-center gap-2 text-p-lead font-semibold text-p-navy"><FileText className="h-5 w-5" aria-hidden="true" />Service reports</h2>
      {done.length ? (
        <ul className="space-y-3">{done.map((s) => <ServiceRow key={s.id} s={s} back={back} />)}</ul>
      ) : (
        <EmptyState art="calendar" title="No reports yet" detail="A report appears here once a service has been timed." />
      )}
    </div>
  );
}
