import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Baby, CalendarX2, CheckCircle2, ChevronDown, Clock, CloudOff, Download, Info, MapPinOff, QrCode, ScanLine, ShieldAlert, Smartphone, UserCheck } from 'lucide-react';
import { CheckInSession, CheckState, FAR_TEXT, NO_LOCATION_TEXT, STATE_TEXT, nearVenue } from '../../member/checkin';
import { clearRefused } from '../../member/checkinStore';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { promptInstall, useInstallWay } from '../../member/pwa';
import { t } from '../../member/i18n';
import { Button, ChoiceCard, StatusPill, SuccessScreen, TimelineRow } from '../../components/pwa';
import { ScanSheet } from '../../components/member/ScanSheet';
import { useSettingValue } from '../../settings/useProcessRules';
import { scopeName } from '../../settings/branches';
import { useMemberAccount } from '../../member/useMemberApp';
import { householdOf } from '../../member/family';

const time = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const INSTALL_KEY = 'gfc_member_install_dismissed';
const installDismissed = () => {
  try {
    const at = Number(localStorage.getItem(INSTALL_KEY) ?? 0);
    return Date.now() - at < 30 * 86400000;
  } catch {
    return false;
  }
};

type Result = { kind: 'done' } | { kind: 'waiting' } | { kind: 'far' } | { kind: 'no-location' } | { kind: 'refused'; why: string };

const ICON: Record<string, typeof Clock> = { opens: Clock, closed: CalendarX2, already: CheckCircle2, waiting: CloudOff, expired: QrCode, 'wrong-branch': MapPinOff, none: CalendarX2, far: MapPinOff, 'no-location': MapPinOff, refused: ShieldAlert };

/** A calm result for anything other than "You are in": large icon, what happened, what to do next. */
function StateCard({ kind, title, next, session }: { kind: string; title: string; next?: string; session?: CheckInSession }) {
  const Icon = ICON[kind] ?? Info;
  const good = kind === 'already' || kind === 'done';
  const stop = ['refused', 'far', 'no-location', 'expired', 'wrong-branch'].includes(kind);
  return (
    <section className="rounded-p-card bg-p-card p-6 text-center" role="status" data-checkin-state={kind}>
      <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${good ? 'bg-p-ok-soft text-p-ok' : stop ? 'bg-p-stop-soft text-p-stop' : 'bg-p-soft-blue text-p-navy'}`}>
        <Icon className="h-10 w-10" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-p-title font-bold text-p-navy">{title}</h2>
      {session && <p className="mt-1 text-p-body text-p-quiet">{session.name} · {time(session.start)}</p>}
      {next && <p className="mt-2 text-p-body text-p-text">{next}</p>}
    </section>
  );
}

// The result fills the space between the header and the bar.
const FILL = '-mx-4 -my-4 !rounded-none min-h-[calc(100dvh-56px-var(--p-bar)-var(--p-safe-top)-var(--p-safe-bottom))] lg:min-h-[calc(100dvh-56px)]';

/** K1 to K4, K7. Tap Check in > the open service > Check in. Bible study and the main service are separate. */
export function CheckInTab() {
  const [params] = useSearchParams();
  const token = params.get('t') ?? undefined;
  const fromQr = params.get('s');
  const { sessions, stateFor, checkIn, refused } = useMemberCheckIn();
  const [picked, setPicked] = useState<string | null>(fromQr);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [installHidden, setInstallHidden] = useState(installDismissed);
  const [scanning, setScanning] = useState(false);
  const navigate = useNavigate();
  const way = useInstallWay();
  // Settings > Member portal: self check in can be off for a branch; members then go to an usher.
  const account = useMemberAccount();
  const allowed = useSettingValue<boolean>('portal.checkIn', scopeName(account.branchId));
  // K5: parents and approved guardians check their children in from here.
  const kids = householdOf(account.userId)?.isParent ?? false;

  const open = sessions.filter((s) => stateFor(s) === 'open');
  const shown = sessions.filter((s) => s.status !== 'Closed' || stateFor(s) === 'already');
  const current = picked ? sessions.find((s) => s.id === picked) : open.length === 1 ? open[0] : undefined;
  const state: CheckState = current ? stateFor(current, picked === fromQr ? token : undefined) : open.length ? 'open' : 'none';

  const go = async (s: CheckInSession) => {
    setBusy(true);
    try {
      if (navigator.onLine && s.locationCheck) {
        // Asked only for services that need it; used once, never saved.
        const where = await new Promise<{ lat: number; lng: number } | null>((res) => {
          if (!navigator.geolocation) return res(null);
          navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 8000, maximumAge: 0 });
        });
        if (!where) return setResult({ kind: 'no-location' });
        if (!nearVenue(where)) return setResult({ kind: 'far' });
      }
      const r = checkIn(s, picked === fromQr ? token : undefined);
      setResult(r === 'done' ? { kind: 'done' } : r === 'waiting' ? { kind: 'waiting' } : { kind: 'refused', why: r.refused });
    } finally {
      setBusy(false);
    }
  };

  const how = (
    <div className="rounded-p-card border border-p-line bg-p-card px-4">
      <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} className="flex min-h-14 w-full items-center justify-between gap-3 text-left text-p-lead font-semibold text-p-navy" data-checkin-how>
        How to check in
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${howOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {howOpen && (
        <ol className="space-y-3 pb-4">
          {[
            [Smartphone, 'Open the app and tap Check in.'],
            [ScanLine, 'Choose the service, or scan the code on the screen at church.'],
            [UserCheck, 'Tap Check in. You will see "You are in".'],
          ].map(([Icon, text], i) => {
            const I = Icon as typeof Clock;
            return (
              <li key={i} className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-lemon text-p-navy"><I className="h-6 w-6" aria-hidden="true" /></span>
                <span className="text-p-body text-p-text">{i + 1}. {text as string}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
  const scan = (
    <>
      <Button tone="white" icon={QrCode} onClick={() => setScanning(true)} data-checkin-scan>Scan QR</Button>
      <ScanSheet open={scanning} onClose={() => setScanning(false)} />
    </>
  );

  if (!allowed) return <StateCard kind="closed" title="Check in with an usher" next="Ask an usher or go to the welcome desk." />;

  if (result) {
    const session = current;
    if (result.kind === 'done') {
      const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      return (
        <div data-checkin-state="done">
          <SuccessScreen fill={false} className={FILL} title="You are in" detail={session ? `${session.name} · ${at}` : at} actionLabel="Show my card" onAction={() => navigate('/mobile/member?tab=card')}>
            {way !== 'installed' && !installHidden && (
              // Offered after a useful moment, never on the first screen. Dismissed: asked again after 30 days.
              <div className="mt-4 rounded-p-card border border-p-blue bg-p-navy p-4 text-left" data-install-offer>
                <p className="text-p-lead font-semibold text-p-on-navy">Add Gracefields to your home screen?</p>
                {way === 'prompt' ? (
                  <Button tone="white" className="mt-3" icon={Download} onClick={() => void promptInstall()}>{t('me.install')}</Button>
                ) : (
                  <p className="mt-1 text-p-body text-p-on-navy-quiet">Go to Me, then Install app, for the steps.</p>
                )}
                <Button
                  tone="ghost"
                  className="mt-1 text-p-on-navy"
                  onClick={() => {
                    try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch { /* not saved */ }
                    setInstallHidden(true);
                  }}
                  data-install-later
                >
                  Not now
                </Button>
              </div>
            )}
          </SuccessScreen>
        </div>
      );
    }
    if (result.kind === 'waiting') {
      return (
        <div data-checkin-state="waiting">
          <SuccessScreen fill={false} tone="lemon" tick={false} art="checkin" className={FILL} title="Saved on your phone" detail={`${session ? `${session.name}. ` : ''}${STATE_TEXT.waiting.title}. ${STATE_TEXT.waiting.next}`} actionLabel="Back to Home" onAction={() => navigate('/mobile/member')} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {result.kind === 'far' && <StateCard kind="far" title={FAR_TEXT.title} next={FAR_TEXT.next} session={session} />}
        {result.kind === 'no-location' && <StateCard kind="no-location" title={NO_LOCATION_TEXT.title} next={NO_LOCATION_TEXT.next} session={session} />}
        {result.kind === 'refused' && <StateCard kind="refused" title="We could not check you in" next={`${result.why} Ask an usher to check you in.`} session={session} />}
        <Button onClick={() => setResult(null)}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5" data-checkin>
      {refused && (
        <div className="space-y-3">
          <StateCard kind="refused" title="A saved check in was not accepted" next={`${refused.why} Ask an usher to check you in.`} />
          <Button tone="white" onClick={clearRefused}>OK</Button>
        </div>
      )}
      {!navigator.onLine && <p className="rounded-p-card bg-p-wait-soft px-4 py-3 text-p-body text-p-navy">No internet. Your check in will be saved and sent when you are back online.</p>}

      {current ? (
        state === 'open' ? (
          /* T6: the service, then one very large round button. */
          <section className="flex flex-col items-center pt-2 text-center" data-checkin-confirm={current.id}>
            <StatusPill tone="ok">{current.part === 'bible' ? 'Bible study is open' : 'Check in is open'}</StatusPill>
            <h2 className="mt-3 text-p-hero font-bold text-p-navy">{current.name}</h2>
            <p className="mt-1 text-p-body text-p-quiet">{time(current.start)} · {current.venue}</p>
            <button
              type="button"
              onClick={() => void go(current)}
              disabled={busy}
              aria-busy={busy}
              className="p-press mt-7 flex h-48 w-48 flex-col items-center justify-center gap-2 rounded-full bg-p-lemon text-p-navy ring-8 ring-p-soft-lemon focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-p-navy disabled:opacity-70"
              data-checkin-go
            >
              <UserCheck className="h-14 w-14" strokeWidth={2} aria-hidden="true" />
              <span className="text-p-title font-bold">{busy ? 'Checking…' : 'Check in'}</span>
            </button>
            {current.locationCheck && navigator.onLine && (
              <p className="mt-6 text-p-label font-medium text-p-quiet">This service checks that you are at church. Your location is used once and not saved.</p>
            )}
            <div className="mt-6 w-full space-y-2">
              {!fromQr && scan}
              {open.length > 1 && !fromQr && <Button tone="ghost" onClick={() => setPicked(null)}>Choose another</Button>}
            </div>
          </section>
        ) : (
          <>
            <StateCard kind={state} title={STATE_TEXT[state as Exclude<CheckState, 'open'>].title} next={STATE_TEXT[state as Exclude<CheckState, 'open'>].next} session={current} />
            {state === 'expired' && scan}
          </>
        )
      ) : open.length > 1 ? (
        <fieldset className="min-w-0 space-y-3" aria-label="Choose what to check in to">
          <legend className="mb-3 text-p-title font-bold text-p-navy">Which one?</legend>
          {open.map((s) => (
            <div key={s.id} data-checkin-pick={s.id}>
              <ChoiceCard name="checkin-pick" value={s.id} icon={UserCheck} title={s.name} detail={`${time(s.start)} · ${s.venue}`} checked={false} onChange={() => setPicked(s.id)} />
            </div>
          ))}
          {scan}
        </fieldset>
      ) : (
        <>
          <StateCard kind="none" title={STATE_TEXT.none.title} next={STATE_TEXT.none.next} />
          {scan}
        </>
      )}

      {/* Today at a glance: what else is open, done or coming. */}
      {shown.length > 1 && shown.some((s) => stateFor(s) !== 'open') && (
        <section className="space-y-3" aria-label="Today" data-checkin-today>
          <h2 className="text-p-title font-bold text-p-navy">Today</h2>
          {shown.map((s) => {
            const st = stateFor(s);
            const label = st === 'open' ? 'Open' : st === 'already' ? 'Checked in' : st === 'waiting' ? 'Waiting to send' : st === 'opens' ? `Opens ${time(s.opens)}` : STATE_TEXT[st as Exclude<CheckState, 'open'>]?.title ?? '';
            const tone = st === 'already' || st === 'open' ? 'ok' : st === 'waiting' ? 'wait' : 'info';
            return (
              <TimelineRow key={s.id} time={time(s.start)} title={s.name} detail={s.venue} soft={s.part === 'bible' ? 'teal' : 'blue'}
                right={<span data-today-state={st}><StatusPill tone={tone}>{label}</StatusPill></span>} />
            );
          })}
        </section>
      )}
      {kids && <Button tone="white" icon={Baby} onClick={() => navigate('/mobile/member?tab=children')} data-checkin-children>Check in my children</Button>}
      {how}
    </div>
  );
}
