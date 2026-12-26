import { useState } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { approveTestimony, canApproveTestimony, canOffer, canWithdraw, offerTestimony, SHARE_WHERE, testimonyOf, withdrawTestimony } from '../../care/testimonies';
import { PrayerRequest, ShareWhere } from '../../care/types';
import { area, btnGhost, btnMain, chip, fmtDay, input, label } from './careStyles';

/**
 * After an answer: "Would you like to share this?" Default is No.
 * Consent records where, with or without a name, and until when. It can be withdrawn at any time.
 */
export function TestimonyPrompt({ request, member }: { request: PrayerRequest; member?: boolean }) {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx = { ...careCtx(), grants: store.grants };
  const r = store.requests.find((x) => x.id === request.id) ?? request;
  const t = testimonyOf(store, r);
  const [yes, setYes] = useState(false);
  const [f, setF] = useState({ text: '', where: [] as ShareWhere[], withName: false, until: '', consent: false });
  const [message, setMessage] = useState('');
  const run = (res: ReturnType<typeof offerTestimony>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
    setYes(false);
  };

  if (t && t.status !== 'Withdrawn') {
    return (
      <div className="space-y-3" data-testimony-state={t.status}>
        <p className="text-[14px] text-[#363F48]">
          <b className="text-[#1B2A4E]">{t.status === 'Approved' ? 'Shared' : 'Waiting for a pastor to approve'}</b> · {t.withName ? 'with name' : 'without a name'} · {t.where.join(', ')} · until {fmtDay(t.until)}
        </p>
        <p className="text-[14px] text-[#363F48]">“{t.text}”</p>
        <div className="flex flex-wrap gap-2">
          {!member && canApproveTestimony(user, t, r, ctx) && (
            <button type="button" className={btnMain} onClick={() => run(approveTestimony(user, t, r, readCare(), ctx), 'Approved. Media can now use it.')} data-testimony-approve>
              Approve
            </button>
          )}
          {canWithdraw(user, t, r, ctx) && (
            <button type="button" className={btnGhost} onClick={() => run(withdrawTestimony(user, t, r, readCare(), ctx), 'Withdrawn. It has been removed.')} data-testimony-withdraw>
              Withdraw
            </button>
          )}
        </div>
        {message && <p className="text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
      </div>
    );
  }
  if (!canOffer(user, r, store, ctx)) return t?.status === 'Withdrawn' ? <p className="text-[13.5px] text-[#5C636B]" data-testimony-state="Withdrawn">The testimony was withdrawn and removed.</p> : null;

  return (
    <div data-testimony-offer>
      <p className="text-[14px] font-bold text-[#1B2A4E]">{member ? 'Would you like to share this?' : 'Would they like to share this?'}</p>
      <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Share this">
        <button type="button" role="radio" aria-checked={!yes} onClick={() => setYes(false)} className={chip(!yes)} data-share="no">
          No
        </button>
        <button type="button" role="radio" aria-checked={yes} onClick={() => setYes(true)} className={chip(yes)} data-share="yes">
          Yes
        </button>
      </div>
      {yes && (
        <div className="mt-4 space-y-3">
          <label className={label}>
            {member ? 'What happened, in your words' : 'What happened, in their words'}
            <textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} rows={3} maxLength={600} className={`${area} mt-1`} data-testimony-text />
          </label>
          <div>
            <p className={label}>Where it may be shared</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {SHARE_WHERE.map((w) => {
                const on = f.where.includes(w);
                return (
                  <button key={w} type="button" aria-pressed={on} onClick={() => setF({ ...f, where: on ? f.where.filter((x) => x !== w) : [...f.where, w] })} className={chip(on)} data-share-where={w}>
                    {w}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="With name">
            <button type="button" role="radio" aria-checked={!f.withName} onClick={() => setF({ ...f, withName: false })} className={chip(!f.withName)}>
              Without a name
            </button>
            <button type="button" role="radio" aria-checked={f.withName} onClick={() => setF({ ...f, withName: true })} className={chip(f.withName)} data-share-name>
              With {member ? 'my' : 'their'} name
            </button>
          </div>
          <label className={`${label} max-w-[220px]`}>
            Until
            <input type="date" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} className={`${input} mt-1`} data-share-until />
          </label>
          <label className="flex min-h-[44px] items-center gap-3 text-[13.5px] font-bold text-[#1B2A4E]">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="h-5 w-5 shrink-0 accent-[#A6CE39]" data-share-consent />
            {member ? 'I agree to it being shared like this. I can withdraw at any time.' : 'They agreed to it being shared like this, and know they can withdraw at any time.'}
          </label>
          <button type="button" className={btnMain} onClick={() => run(offerTestimony(user, r, f, readCare(), ctx), 'Thank you. A pastor will approve it before it is used.')} data-share-send>
            Send for approval
          </button>
        </div>
      )}
      {message && <p className="mt-2 text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
    </div>
  );
}
