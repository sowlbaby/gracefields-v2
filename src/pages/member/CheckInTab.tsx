import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarX2, CheckCircle2, Clock, CloudOff, Download, Info, MapPin, MapPinOff, QrCode, ScanLine, ShieldAlert, Smartphone, UserCheck } from 'lucide-react';
import { CheckInSession, CheckState, FAR_TEXT, NO_LOCATION_TEXT, STATE_TEXT, nearVenue } from '../../member/checkin';
import { clearRefused } from '../../member/checkinStore';
import { useMemberCheckIn } from '../../member/useCheckIn';
import { promptInstall, useInstallWay } from '../../member/pwa';
import { t } from '../../member/i18n';
import { Primary, Secondary, card } from '../../components/member/memberUi';
import { useSettingValue } from '../../settings/useProcessRules';
import { scopeName } from '../../settings/branches';
import { useMemberAccount } from '../../member/useMemberApp';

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

function StateCard({ kind, title, next, session }: { kind: string; title: string; next?: string; session?: CheckInSession }) {
  const Icon = ICON[kind] ?? Info;
  const good = kind === 'already' || kind === 'done';
  return (
    <section className={`${card} p-5 text-center`} role="status" data-checkin-state={kind}>
      <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${good ? 'bg-[#EEF6DA] text-[#3D7A1C]' : 'bg-[#E8ECF5] text-[#2B4373]'}`}>
        <Icon className="h-8 w-8" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-[20px] font-bold text-[#1B2A4E]">{title}</h2>
      {session && <p className="mt-1 text-[16px] text-[#5C636B]">{session.name} · {time(session.start)}</p>}
      {next && <p className="mt-2 text-[16px] text-[#363F48]">{next}</p>}
    </section>
  );
}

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
  const way = useInstallWay();
  // Settings > Member portal: self check in can be off for a branch; members then go to an usher.
  const allowed = useSettingValue<boolean>('portal.checkIn', scopeName(useMemberAccount().branchId));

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
    <div className={`${card} p-4`}>
      <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} className="flex min-h-[48px] w-full items-center justify-between text-left text-[16px] font-bold text-[#1B2A4E]" data-checkin-how>
        How to check in
        <Info className="h-5 w-5 text-[#2B4373]" aria-hidden="true" />
      </button>
      {howOpen && (
        <ol className="mt-2 space-y-3">
          {[
            [Smartphone, 'Open the app and tap Check in.'],
            [ScanLine, 'Choose the service, or scan the code on the screen at church.'],
            [UserCheck, 'Tap Check in. You will see "You are checked in".'],
          ].map(([Icon, text], i) => {
            const I = Icon as typeof Clock;
            return (
              <li key={i} className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#2B4373]"><I className="h-6 w-6" aria-hidden="true" /></span>
                <span className="text-[16px] text-[#1B2A4E]">{i + 1}. {text as string}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );

  if (!allowed) return <StateCard kind="closed" title="Check in with an usher" next="Ask an usher or go to the welcome desk." />;

  if (result) {
    const session = current;
    return (
      <div className="space-y-4">
        {result.kind === 'done' && <StateCard kind="done" title="You are checked in. Welcome." session={session} />}
        {result.kind === 'waiting' && <StateCard kind="waiting" title={STATE_TEXT.waiting.title} next={STATE_TEXT.waiting.next} session={session} />}
        {result.kind === 'far' && <StateCard kind="far" title={FAR_TEXT.title} next={FAR_TEXT.next} session={session} />}
        {result.kind === 'no-location' && <StateCard kind="no-location" title={NO_LOCATION_TEXT.title} next={NO_LOCATION_TEXT.next} session={session} />}
        {result.kind === 'refused' && <StateCard kind="refused" title="We could not check you in" next={`${result.why} Ask an usher to check you in.`} session={session} />}
        {result.kind === 'done' && way !== 'installed' && !installHidden && (
          // Offered after a useful moment, never on the first screen. Dismissed: asked again after 30 days.
          <section className={`${card} space-y-3 p-4`} data-install-offer>
            <p className="text-[16px] font-bold text-[#1B2A4E]">Add Gracefields to your home screen?</p>
            {way === 'prompt' ? (
              <Primary onClick={() => void promptInstall()}><Download className="h-5 w-5" aria-hidden="true" />{t('me.install')}</Primary>
            ) : (
              <p className="text-[16px] text-[#363F48]">Go to Me, then Install app, for the steps.</p>
            )}
            <Secondary
              onClick={() => {
                try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch { /* not saved */ }
                setInstallHidden(true);
              }}
              data-install-later
            >
              Not now
            </Secondary>
          </section>
        )}
        {result.kind !== 'done' && result.kind !== 'waiting' && <Secondary onClick={() => setResult(null)}>Try again</Secondary>}
      </div>
    );
  }

  return (
    <div className="space-y-4" data-checkin>
      {refused && (
        <div className="space-y-2">
          <StateCard kind="refused" title="A saved check in was not accepted" next={`${refused.why} Ask an usher to check you in.`} />
          <Secondary onClick={clearRefused}>OK</Secondary>
        </div>
      )}
      {!navigator.onLine && <p className="rounded-[12px] bg-[#E8ECF5] px-4 py-3 text-[16px] text-[#1B2A4E]">No internet. Your check in will be saved and sent when you are back online.</p>}

      {current ? (
        state === 'open' ? (
          <section className={`${card} p-5`} data-checkin-confirm={current.id}>
            <p className="text-[15px] font-bold text-[#5C636B]">{current.part === 'bible' ? 'Bible study' : 'Service'}</p>
            <h2 className="text-[22px] font-bold text-[#1B2A4E]">{current.name}</h2>
            <p className="mt-1 flex items-center gap-2 text-[16px] text-[#363F48]"><Clock className="h-4 w-4" aria-hidden="true" />{time(current.start)}</p>
            <p className="flex items-center gap-2 text-[16px] text-[#363F48]"><MapPin className="h-4 w-4" aria-hidden="true" />{current.venue}</p>
            {current.locationCheck && navigator.onLine && (
              <p className="mt-3 rounded-[12px] bg-[#F4F6FA] px-4 py-3 text-[15px] text-[#363F48]">This service checks that you are at church. Your location is used once and not saved.</p>
            )}
            <Primary className="mt-4" onClick={() => void go(current)} disabled={busy} data-checkin-go>
              <UserCheck className="h-5 w-5" aria-hidden="true" />
              {busy ? 'Checking…' : 'Check in'}
            </Primary>
            {open.length > 1 && !fromQr && <Secondary className="mt-2" onClick={() => setPicked(null)}>Choose another</Secondary>}
          </section>
        ) : (
          <StateCard kind={state} title={STATE_TEXT[state as Exclude<CheckState, 'open'>].title} next={STATE_TEXT[state as Exclude<CheckState, 'open'>].next} session={current} />
        )
      ) : open.length > 1 ? (
        <section className="space-y-3" aria-label="Choose what to check in to">
          <h2 className="text-[18px] font-bold text-[#1B2A4E]">Which one?</h2>
          {open.map((s) => (
            <button key={s.id} type="button" onClick={() => setPicked(s.id)} className={`${card} flex min-h-[72px] w-full items-center justify-between gap-3 p-4 text-left`} data-checkin-pick={s.id}>
              <span>
                <span className="block text-[18px] font-bold text-[#1B2A4E]">{s.name}</span>
                <span className="block text-[16px] text-[#5C636B]">{time(s.start)} · {s.venue}</span>
              </span>
              <UserCheck className="h-6 w-6 shrink-0 text-[#2B4373]" aria-hidden="true" />
            </button>
          ))}
        </section>
      ) : (
        <StateCard kind="none" title={STATE_TEXT.none.title} next={STATE_TEXT.none.next} />
      )}

      {/* Today at a glance: what else is open, done or coming. */}
      {shown.length > 1 && shown.some((s) => stateFor(s) !== 'open') && (
        <ul className={`${card} divide-y divide-[#E3E7EE]`} aria-label="Today" data-checkin-today>
          {shown.map((s) => {
            const st = stateFor(s);
            const label = st === 'open' ? 'Open' : st === 'already' ? 'Checked in' : st === 'waiting' ? 'Waiting to send' : st === 'opens' ? `Opens ${time(s.opens)}` : STATE_TEXT[st as Exclude<CheckState, 'open'>]?.title ?? '';
            return (
              <li key={s.id} className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2">
                <span className="text-[16px] font-bold text-[#1B2A4E]">{s.name}</span>
                <span className="text-[15px] text-[#5C636B]" data-today-state={st}>{label}</span>
              </li>
            );
          })}
        </ul>
      )}
      {how}
    </div>
  );
}
