import { useEffect } from 'react';
import { sendDrafts } from '../../ledger/drafts';
import { logPayment } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { useLedger } from '../../ledger/useLedger';

/** Sends payments saved on the phone once the connection is back. The same clientKey makes a resend the same payment. */
export function GivingDrafts({ person }: { person: { id: string; fullName: string } }) {
  const { ctx, run, read } = useLedger();
  useEffect(() => {
    const go = () => {
      if (!navigator.onLine) return;
      sendDrafts((d) => {
        if (d.input.memberId !== person.id) return { ok: false, why: 'Saved by someone else on this phone.' };
        const r = run(logPayment(read(), { ...d.input, sure: true }, { name: person.fullName, personId: person.id, role: 'member' }, ctx(), nowAt()));
        return r.ok ? { ok: true } : { ok: false, why: r.why };
      });
    };
    go();
    window.addEventListener('online', go);
    return () => window.removeEventListener('online', go);
  }, [ctx, run, read, person.id, person.fullName]);
  return null;
}
