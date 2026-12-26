import { useEffect, useState } from 'react';
import { QrCodeSvg } from '../../components/attendance/QrCodeSvg';
import { CARD_SECONDS, cardCode, cardSlot } from '../../member/checkin';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { FieldPattern } from '../../components/pwa';
import { profileOf, useRecords } from '../../member/records';

type WakeLock = { release: () => Promise<void> };

/**
 * K6. Name, photo, membership number and a QR for the usher desk. The code changes every minute and holds
 * no personal details. The screen stays bright while this is open. Offline, the last valid code shows.
 * SERVER: codes are signed and checked by the usher desk.
 */
export function MyCard() {
  const a = useMemberAccount();
  useRecords();
  const photo = profileOf(a.userId).photo;
  const [slot, setSlot] = useState(cardSlot);
  useEffect(() => {
    const id = window.setInterval(() => setSlot(cardSlot()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    let lock: WakeLock | null = null;
    const nav = navigator as unknown as { wakeLock?: { request: (k: 'screen') => Promise<WakeLock> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => undefined);
    return () => void lock?.release().catch(() => undefined);
  }, []);
  const code = cardCode(a.userId, slot);
  const left = CARD_SECONDS - Math.floor((Date.now() / 1000) % CARD_SECONDS);

  return (
    <section className="relative isolate mx-auto max-w-[420px] overflow-hidden rounded-p-hero bg-p-navy px-5 pb-6 pt-6 text-center text-p-on-navy" data-my-card>
      <FieldPattern crop="card" className="-z-10" />
      <p className="text-p-label font-bold uppercase tracking-wide text-p-lemon">Gracefields Chapel</p>
      <div className="mt-4 flex items-center gap-4 text-left">
        {photo ? (
          <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover ring-4 ring-p-blue" />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-p-lemon text-p-title font-bold text-p-navy" aria-hidden="true">{a.initials}</span>
        )}
        <div className="min-w-0">
          <h2 className="text-p-title font-bold text-p-on-navy [overflow-wrap:anywhere]">{a.fullName}</h2>
          <p className="text-p-body text-p-on-navy-quiet">{a.kind === 'visitor' ? 'Visitor' : a.membershipNo} · {scopeName(a.branchId)}</p>
        </div>
      </div>
      {/* The code sits on white so the usher's scanner reads it in bright sun. */}
      <div className="mx-auto mt-5 w-fit max-w-full rounded-p-card bg-p-card p-4">
        <QrCodeSvg value={code} size={232} label="Code for the usher desk" />
        <p className="mt-2 text-p-lead font-bold tabular-nums text-p-navy" data-card-code>{code}</p>
      </div>
      <p className="mt-4 text-p-body text-p-on-navy-quiet">Show this at the usher desk. It changes in {left}s.</p>
    </section>
  );
}
