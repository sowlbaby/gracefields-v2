import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Phone, Home } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { askPastor, addUpdate, markAnsweredByMember, memberStatus, myRecordRequest, myRequests, requestMyRecord, withdrawRequest } from '../../care/portal';
import { readCare, useCare, writeCare } from '../../care/store';
import { PrayerRequest } from '../../care/types';
import { homeBranch } from '../../care/requests';
import { RequestForm } from './RequestForm';
import { TestimonyPrompt } from './TestimonyPrompt';
import { area, btnGhost, chip, fmtDay } from './careStyles';

const now = () => new Date().toISOString();

/** One of my requests: status and my own updates only. Never notes, next steps or who did what. */
function MyRequest({ r }: { r: PrayerRequest }) {
  const { user } = useSettings();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [message, setMessage] = useState('');
  const cur = () => readCare().requests.find((x) => x.id === r.id)!;
  const run = (res: ReturnType<typeof addUpdate>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
  };
  const active = r.status !== 'Closed' && r.status !== 'Answered';
  return (
    <li className="gf-card p-4" data-my-request={r.ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[44px] w-full items-start justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block text-[14px] font-bold text-[#1B2A4E]">{r.category}</span>
          <span className="block text-[12.5px] text-[#5C636B]">Sent {fmtDay(r.createdAt)}</span>
        </span>
        <span className="shrink-0 rounded-full bg-[#F4F6FA] px-2.5 py-1 text-[11.5px] font-bold text-[#363F48]" data-my-status>
          {memberStatus(r)}
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t border-[#EEF0F4] pt-3">
          <p className="text-[14px] text-[#363F48]">{r.text}</p>
          {(r.updates ?? []).map((u) => (
            <p key={u.at} className="rounded-[10px] bg-[#F4F6FA] p-3 text-[13px] text-[#363F48]">
              <span className="block text-[11.5px] font-bold text-[#8A919A]">Your update · {fmtDay(u.at)}</span>
              {u.text}
            </p>
          ))}
          {active && (
            <>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={500} className={area} placeholder="Add an update" aria-label="Add an update" data-my-update />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnGhost} onClick={() => run(addUpdate(user, cur(), text, readCare(), now()), 'Update sent to your pastor.')} data-my-update-send>
                  Send update
                </button>
                <button type="button" className={btnGhost} onClick={() => run(markAnsweredByMember(user, cur(), readCare(), now()), 'Praise God. Marked answered.')} data-my-answered>
                  It was answered
                </button>
                {!r.wantsContact && (
                  <button type="button" className={btnGhost} onClick={() => run(askPastor(user, 'Call', cur(), readCare(), now(), r.branchId, r.personName ?? ''), 'A pastor will call you.')} data-my-call>
                    Ask for a call
                  </button>
                )}
              </div>
              {confirmWithdraw ? (
                <div className="flex flex-wrap items-center gap-2" data-my-withdraw-confirm>
                  <span className="text-[13px] font-bold text-[#1B2A4E]">Withdraw this request?</span>
                  <button type="button" className={btnGhost} onClick={() => run(withdrawRequest(user, cur(), readCare(), now()), 'Withdrawn. It is off every prayer list.')} data-my-withdraw-yes>
                    Yes, withdraw
                  </button>
                  <button type="button" className={btnGhost} onClick={() => setConfirmWithdraw(false)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <button type="button" className="min-h-[44px] text-[13px] font-bold text-[#5C636B] underline underline-offset-2" onClick={() => setConfirmWithdraw(true)} data-my-withdraw>
                  Withdraw request
                </button>
              )}
            </>
          )}
          {r.status === 'Answered' && <TestimonyPrompt request={r} member />}
          {message && <p className="text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
        </div>
      )}
    </li>
  );
}

/** The member portal's Prayer section: send, see my requests, ask for a pastor, ask to see my record. */
export function MemberPrayer({ personName }: { personName: string }) {
  const { user } = useSettings();
  // Care follows the member's own account branch, the same as their requests.
  const branchId = homeBranch(user);
  const { store } = useCare();
  const [view, setView] = useState<'send' | 'mine'>('send');
  const [message, setMessage] = useState('');
  const mine = myRequests(user, store);
  const record = myRecordRequest(user, store);
  const ask = (how: 'Call' | 'Visit') => {
    const res = askPastor(user, how, undefined, readCare(), now(), branchId, personName);
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(how === 'Call' ? 'A pastor will call you.' : 'A pastor will arrange a visit.');
  };
  return (
    <div className="space-y-4" data-member-prayer>
      <div className="flex gap-2" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'send'} onClick={() => setView('send')} className={chip(view === 'send')} data-member-view="send">
          Send a request
        </button>
        <button type="button" role="tab" aria-selected={view === 'mine'} onClick={() => setView('mine')} className={chip(view === 'mine')} data-member-view="mine">
          My requests{mine.length ? ` · ${mine.length}` : ''}
        </button>
      </div>
      {view === 'send' ? (
        <RequestForm mode="member" />
      ) : mine.length ? (
        <ul className="space-y-3">
          {mine.map((r) => (
            <MyRequest key={r.id} r={r} />
          ))}
        </ul>
      ) : (
        <p className="gf-card p-4 text-[14px] text-[#5C636B]">You have not sent a named request yet.</p>
      )}
      <div className="gf-card space-y-3 p-4">
        <p className="text-[14px] font-bold text-[#1B2A4E]">Would you like a pastor to call or visit?</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={btnGhost} onClick={() => ask('Call')} data-ask-call>
            <Phone className="h-4 w-4" aria-hidden="true" /> Call me
          </button>
          <button type="button" className={btnGhost} onClick={() => ask('Visit')} data-ask-visit>
            <Home className="h-4 w-4" aria-hidden="true" /> Visit me
          </button>
        </div>
        {message && <p className="text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
      </div>
      <div className="gf-card space-y-2 p-4">
        <p className="text-[14px] font-bold text-[#1B2A4E]">See what the church holds about you</p>
        <p className="text-[13px] text-[#5C636B]">Pastoral notes are not shown in the app. Your request goes to Administration, who pass it to your pastor to go through with you.</p>
        {record && record.status !== 'Reviewed' ? (
          <p className="text-[13px] font-bold text-[#1B2A4E]" data-record-status>
            Asked {fmtDay(record.at)} · {record.status}
          </p>
        ) : (
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              const res = requestMyRecord(user, personName, branchId, readCare(), now());
              if (!res.ok) return setMessage(res.why);
              writeCare(res.store);
            }}
            data-record-ask
          >
            Ask to see my record
          </button>
        )}
        {record?.status === 'Reviewed' && <p className="text-[12.5px] text-[#5C636B]">Your last request was reviewed on {fmtDay(record.doneAt)}.</p>}
      </div>
      <Link to="/help-now" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#B42318] px-5 text-[14px] font-bold text-white hover:bg-[#912018] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]" data-help-now-link>
        <LifeBuoy className="h-4 w-4" aria-hidden="true" /> I need help now
      </Link>
    </div>
  );
}
