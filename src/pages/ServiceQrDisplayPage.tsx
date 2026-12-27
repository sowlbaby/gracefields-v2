import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Expand, RefreshCw, X } from 'lucide-react';
import { QrCodeSvg } from '../components/attendance/QrCodeSvg';
import { useServiceSession } from '../context/AttendanceContext';
import {
  checkInPath,
  qrSlot,
  qrToken,
  serviceById,
  shortLink,
} from '../data/attendanceData';
import { useChurch, useSettingValue } from '../settings/useProcessRules';
import { LogoBadge } from '../components/settings/SystemPanels';

/** Small countdown ring showing time left before the code rotates. */
function RotationRing({ secondsLeft, total }: { secondsLeft: number; total: number }) {
  const size = 44;
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex h-11 w-11 items-center justify-center" aria-label={`New code in ${secondsLeft} seconds`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={4} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#A6CE39"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (secondsLeft / total) * c}
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>
      <span className="absolute text-[12px] font-bold tabular-nums text-white">{secondsLeft}</span>
    </span>
  );
}

export function ServiceQrDisplayPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const svc = serviceById(id);
  const session = useServiceSession(svc);
  const [now, setNow] = useState(() => Date.now());
  const [rotating, setRotating] = useState(svc?.rotatingQr ?? false);
  const qrSeconds = useSettingValue<number>('attendance.qrSeconds');
  const church = useChurch();

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!svc) {
    return (
      <div className="gf-hero-gradient flex min-h-screen items-center justify-center p-6 text-center text-white">
        <div>
          <p className="text-[22px] font-bold">Service not found</p>
          <button
            type="button"
            onClick={() => navigate('/attendance')}
            className="mt-5 rounded-full bg-[#A6CE39] px-6 py-3 text-[14px] font-bold text-[#1B2A4E]"
          >
            Back to Attendance
          </button>
        </div>
      </div>
    );
  }

  const slot = qrSlot(now, qrSeconds);
  const token = rotating ? qrToken(svc.id, slot) : undefined;
  const url = `${window.location.origin}${window.location.pathname}#${checkInPath(svc.id, token)}`;
  const secondsLeft = qrSeconds - Math.floor((now / 1000) % qrSeconds);
  const accepting = svc.status === 'Open' && !session.closed;

  const goFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div className="gf-hero-gradient flex min-h-screen flex-col text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between gap-4 px-6 pt-6 sm:px-10">
        <div className="flex items-center gap-3">
          <LogoBadge size={44} />
          <div>
            <p className={church.nameInLogo ? 'sr-only' : 'text-[18px] font-bold leading-tight'}>{church.name}</p>
            <p className="text-[12px] font-medium text-white/60">Self check in</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRotating((v) => !v)}
            aria-pressed={rotating}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors ${
              rotating ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-white/14 text-white hover:bg-white/22'
            }`}
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Rotating code</span>
          </button>
          <button
            type="button"
            onClick={goFullscreen}
            aria-label="Toggle full screen"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/14 hover:bg-white/22"
          >
            <Expand className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/attendance/services/${svc.id}`)}
            aria-label="Exit display"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/14 hover:bg-white/22"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-10 lg:flex-row lg:gap-20">
        {/* QR */}
        <div className="flex flex-col items-center">
          <div className="gf-qr-card rounded-[32px] bg-white p-6 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-8">
            {accepting ? (
              <QrCodeSvg
                key={url}
                value={url}
                size={360}
                label={`Check in QR for ${svc.name}`}
                className="gf-qr-swap h-[min(52vh,360px)] w-[min(52vh,360px)]"
              />
            ) : (
              <div className="flex h-[min(52vh,360px)] w-[min(52vh,360px)] items-center justify-center text-center text-[18px] font-bold text-[#1B2A4E]">
                {session.closed || svc.status === 'Closed' ? 'Check in has closed' : `Check in opens ${svc.windowOpens}`}
              </div>
            )}
          </div>
          <div className="mt-6 flex items-center gap-4">
            <p className="text-[26px] font-extrabold tracking-tight tabular-nums">{shortLink(svc.id)}</p>
            {rotating && accepting && <RotationRing secondsLeft={secondsLeft} total={qrSeconds} />}
          </div>
        </div>

        {/* Service + live count */}
        <div className="max-w-md text-center lg:text-left">
          <p className="text-[13px] font-bold tracking-[0.18em] text-[#A6CE39] uppercase">Scan to check in</p>
          <h1 className="mt-3 text-[40px] leading-[1.1] font-extrabold text-white sm:text-[52px]">{svc.name}</h1>
          <p className="mt-3 text-[18px] font-medium text-white/70">
            {svc.date} · {svc.startTime} · {svc.branch}
          </p>

          <ol className="mt-8 space-y-3 text-left text-[17px] font-semibold text-white/85">
            {['Scan the code with your phone camera', 'Sign in with your phone number', 'Tap Check in'].map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/14 text-[14px] font-bold">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>

          <div className="mt-10 inline-flex items-center gap-4 rounded-[24px] bg-white/10 px-6 py-5" aria-live="polite">
            <span className="relative flex h-3 w-3">
              {accepting && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A6CE39] opacity-70" />}
              <span className="relative inline-flex h-3 w-3 rounded-full bg-[#A6CE39]" />
            </span>
            <div>
              <p key={session.present} className="gf-count-pop text-[44px] leading-none font-extrabold tabular-nums">
                {session.present.toLocaleString('en-GH')}
              </p>
              <p className="mt-1 text-[14px] font-semibold text-white/65">checked in so far</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
