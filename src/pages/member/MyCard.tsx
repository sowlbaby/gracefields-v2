import { useEffect, useState } from 'react';
import { QrCodeSvg } from '../../components/attendance/QrCodeSvg';
import { CARD_SECONDS, cardCode, cardSlot } from '../../member/checkin';
import { useMemberAccount } from '../../member/useMemberApp';
import { scopeName } from '../../settings/branches';
import { card } from '../../components/member/memberUi';

type WakeLock = { release: () => Promise<void> };

/**
 * K6. Name, photo, membership number and a QR for the usher desk. The code changes every minute and holds
 * no personal details. The screen stays bright while this is open. Offline, the last valid code shows.
 * SERVER: codes are signed and checked by the usher desk.
 */
export function MyCard() {
  const a = useMemberAccount();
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
    <section className={`${card} mx-auto max-w-[420px] p-5 text-center`} data-my-card>
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#1B2A4E] text-[26px] font-bold text-[#A6CE39]" aria-hidden="true">{a.initials}</span>
      <h2 className="mt-3 text-[22px] font-bold text-[#1B2A4E]">{a.fullName}</h2>
      <p className="text-[16px] text-[#5C636B]">{a.kind === 'visitor' ? 'Visitor' : a.membershipNo} · {scopeName(a.branchId)}</p>
      <div className="mx-auto mt-4 w-fit rounded-[16px] border border-[#DDE0E6] bg-white p-3">
        <QrCodeSvg value={code} size={220} label="Code for the usher desk" />
      </div>
      <p className="mt-3 text-[16px] font-bold tabular-nums text-[#1B2A4E]" data-card-code>{code}</p>
      <p className="text-[15px] text-[#5C636B]">Show this at the usher desk. It changes in {left}s.</p>
    </section>
  );
}
