import { FormEvent, useEffect, useState } from 'react';
import { HeartHandshake, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { isBranchPastor } from '../../care/access';
import { canFlag, canTellPastor, FLAG_KINDS, FlagKind, flagForCare, tellPastor } from '../../care/flag';
import { readCare, writeCare } from '../../care/store';

const input = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';

/**
 * PC9 on a person's profile. Pastors and ministers: Flag for care. Homecell and group leaders: Tell a pastor.
 * Everyone else sees nothing. After sending, the leader has no way to open what follows.
 */
export function FlagForCare({ personId, personName }: { personId: string; personName: string }) {
  const { user } = useSettings();
  const flag = canFlag(user);
  const tell = canTellPastor(user);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FlagKind>('Prayer');
  const [reason, setReason] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [priv, setPriv] = useState<'pastors' | 'private'>('pastors');
  const [done, setDone] = useState('');
  const [why, setWhy] = useState('');
  // Closing always clears what was sent, so the next person or next flag starts empty.
  const close = () => {
    setOpen(false);
    setDone('');
    setWhy('');
    setReason('');
  };
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  useEffect(close, [user.id]);
  if (!flag && !tell) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const res = flag ? flagForCare(user, { personId, personName, kind, reason, urgent, privacy: priv }, readCare(), now) : tellPastor(user, { personId, personName, concern: reason }, readCare(), now);
    if (!res.ok) return setWhy(res.why);
    writeCare(res.store);
    setDone(flag ? (res.value.kind === 'case' ? `Case ${res.value.ref} created. You lead it.` : `Request ${res.value.ref} created. You care for it.`) : 'Sent to the pastors. Thank you for caring.');
    setReason('');
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]" data-flag-open>
        <HeartHandshake className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />
        {flag ? 'Flag for care' : 'Tell a pastor'}
      </button>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-end justify-center bg-[#1B2A4E]/40 sm:items-center" role="dialog" aria-modal="true" aria-label={flag ? 'Flag for care' : 'Tell a pastor'} data-flag-dialog>
          <div className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-white p-6 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[#1B2A4E]">{flag ? 'Flag for care' : 'Tell a pastor'}</h2>
                <p className="mt-1 text-[13px] text-[#5C636B]">{personName}</p>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F4F6FA]">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {done ? (
              <div className="mt-5" data-flag-done>
                <p className="text-[14px] font-bold text-[#1B2A4E]">{done}</p>
                {tell && <p className="mt-1 text-[13px] text-[#5C636B]">A pastor will follow up. You will not see what happens next; that keeps it private.</p>}
                <button type="button" onClick={close} className="mt-5 inline-flex h-11 items-center rounded-[12px] border border-[#DDE0E6] px-5 text-[13px] font-bold text-[#1B2A4E]">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                {flag && (
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is needed">
                    {FLAG_KINDS.map((k) => (
                      <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`h-11 rounded-[12px] border text-[13.5px] font-bold ${kind === k ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#DDE0E6] text-[#363F48]'}`} data-flag-kind={k}>
                        {k}
                      </button>
                    ))}
                  </div>
                )}
                <label className="block text-[13px] font-bold text-[#1B2A4E]">
                  {flag ? 'Short reason' : 'What is the concern?'}
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} required className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] p-3 text-[13.5px] font-normal focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" data-flag-reason />
                </label>
                {tell && <p className="text-[12.5px] text-[#5C636B]">If someone may be at risk of harm, tell the safeguarding lead today.</p>}
                {flag && (
                  <>
                    <label className="inline-flex h-11 items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
                      <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-5 w-5 accent-[#A6CE39]" />
                      Urgent
                    </label>
                    <label className="block text-[13px] font-bold text-[#1B2A4E]">
                      Who may see it
                      <select value={priv} onChange={(e) => setPriv(e.target.value as 'pastors' | 'private')} className={`${input} mt-1.5`} data-flag-privacy>
                        <option value="pastors">Pastors only</option>
                        {isBranchPastor(user) && <option value="private">Private (you only)</option>}
                      </select>
                    </label>
                  </>
                )}
                {why && <p className="text-[13px] font-bold text-[#1B2A4E]">{why}</p>}
                <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-[12px] bg-[#A6CE39] text-[13.5px] font-bold text-[#1B2A4E]" data-flag-send>
                  {flag ? 'Flag for care' : 'Send to the pastors'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
