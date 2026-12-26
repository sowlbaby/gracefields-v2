import { DateBlock, EmptyState, StatusPill } from '../../components/pwa';
import { FormEvent, useState } from 'react';
import { ArrowLeftRight, CalendarOff, CalendarPlus, CheckCircle2, Clock, UserCheck, UserX } from 'lucide-react';
import { useServices } from '../../context/ServicesContext';
import { useSettings } from '../../context/SettingsContext';
import { Scope, fmtDay, membersFor } from '../../data/servicesData';
import { MyDuty, awayOf, clearAway, myDuties, setAway } from '../../member/services';
import { ErrorText, Note, Primary, Secondary, card, field, label, TextButton } from '../../components/member/memberUi';
import { calendarFile, time12 } from './ServicesTab';

const REASONS = ['Travelling', 'Working that day', 'Unwell', 'Family matter', 'Other'];

/** E4. Role, date, arrival time and team; Confirm or Decline with an optional reason; swap; days away. */
export function DutiesTab() {
  const { instances, respondDuty, requestSwap } = useServices();
  const { user } = useSettings();
  const { upcoming, past } = myDuties(instances, user.name);
  const [open, setOpen] = useState<{ id: string; kind: 'decline' | 'swap' } | null>(null);
  const [reason, setReason] = useState('');
  const [swapWith, setSwapWith] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [away, setAwayNow] = useState(() => awayOf(user.name));

  const decline = (e: FormEvent, x: MyDuty) => {
    e.preventDefault();
    respondDuty(x.service.id, x.duty.id, 'Declined', user.name, reason || undefined);
    setNote(`You declined ${x.duty.role}. Your team leader has been told.`);
    setOpen(null);
    setReason('');
  };
  const swap = (e: FormEvent, x: MyDuty) => {
    e.preventDefault();
    if (!swapWith) return setError('Choose who could take your place.');
    requestSwap(x.service.id, x.duty.id, swapWith, reason || 'Asked from the member app', user.name);
    setNote(`Swap asked. The roster leader will decide.`);
    setOpen(null);
    setReason('');
    setSwapWith('');
    setError('');
  };
  const saveAway = (e: FormEvent) => {
    e.preventDefault();
    const r = setAway(user.name, from, to);
    if (!r.ok) return setError(r.why);
    setError('');
    setAwayNow(awayOf(user.name));
    setNote('Saved. You will not be put on the roster on those days.');
  };

  return (
    <div className="space-y-3" data-member-duties>
      {note && <Note>{note}</Note>}
      {!upcoming.length && <div data-empty><EmptyState art="usher" title="No duties coming up" detail="When you are on a roster, it shows here." /></div>}
      {upcoming.map((x) => {
        const status = x.duty.status;
        const asked = x.duty.swap?.status === 'Requested';
        const isOpen = open?.id === x.duty.id;
        return (
          <section key={x.duty.id} className={`${card} p-4`} data-duty={x.duty.id} data-duty-status={status}>
            <div className="flex items-start gap-3">
              <DateBlock iso={x.service.date} tone={status === 'Pending' ? 'amber' : 'navy'} />
              <div className="min-w-0 flex-1">
                <h3 className="text-p-lead font-semibold text-p-navy">{x.duty.role}</h3>
                <p className="text-p-label font-medium text-p-quiet">{x.service.name} · {fmtDay(x.service.date)}</p>
                <div className="mt-1.5">
                  <StatusPill tone={status === 'Confirmed' || status === 'Swapped' ? 'ok' : status === 'Declined' ? 'info' : 'wait'}>{status === 'Pending' ? 'Please confirm' : status}</StatusPill>
                </div>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 text-p-body text-p-text"><Clock className="h-5 w-5 text-p-navy" aria-hidden="true" />Arrive by {time12(x.arrive)}</p>
            {x.team.length > 0 && <p className="text-p-body text-p-quiet">Team: {x.team.slice(0, 3).join(', ')}{x.team.length > 3 ? ' and others' : ''}</p>}
            {asked && <p className="mt-2 rounded-p-ctl bg-p-soft-blue px-3 py-2 text-p-body font-semibold text-p-blue">Swap with {x.duty.swap!.with} asked. Waiting for the roster leader.</p>}

            {!isOpen && status !== 'Declined' && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {status === 'Pending' && (
                  <Primary className="col-span-2" onClick={() => { respondDuty(x.service.id, x.duty.id, 'Confirmed', user.name); setNote(`Confirmed: ${x.duty.role}, ${fmtDay(x.service.date)}.`); }} data-duty-confirm>
                    <UserCheck className="h-5 w-5" aria-hidden="true" />Confirm
                  </Primary>
                )}
                {status !== 'Swapped' && <Secondary onClick={() => setOpen({ id: x.duty.id, kind: 'decline' })} data-duty-decline><UserX className="h-5 w-5" aria-hidden="true" />Decline</Secondary>}
                {!asked && status !== 'Swapped' && <Secondary onClick={() => setOpen({ id: x.duty.id, kind: 'swap' })} data-duty-swap><ArrowLeftRight className="h-5 w-5" aria-hidden="true" />Swap</Secondary>}
                <TextButton className="col-span-2" onClick={() => calendarFile(`${x.duty.role} · ${x.service.name}`, x.service.date, x.arrive, x.service.end, `${x.service.venue}, ${x.service.branch}`)}><CalendarPlus className="mr-1.5 h-5 w-5" aria-hidden="true" />Add to calendar</TextButton>
              </div>
            )}

            {isOpen && open.kind === 'decline' && (
              <form onSubmit={(e) => decline(e, x)} className="mt-3 space-y-3" data-decline-form>
                <div>
                  <label htmlFor={`r-${x.duty.id}`} className={label}>Reason (optional)</label>
                  <select id={`r-${x.duty.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className={field}>
                    <option value="">No reason</option>
                    {REASONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <Primary type="submit" data-decline-send>Decline</Primary>
                <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
              </form>
            )}
            {isOpen && open.kind === 'swap' && (
              <form onSubmit={(e) => swap(e, x)} className="mt-3 space-y-3" data-swap-form>
                <div>
                  <label htmlFor={`s-${x.duty.id}`} className={label}>Who could take your place?</label>
                  <select id={`s-${x.duty.id}`} value={swapWith} onChange={(e) => setSwapWith(e.target.value)} className={field}>
                    <option value="">Choose a person</option>
                    {membersFor(x.duty.role, x.service.branch as Scope).filter((m) => m !== user.name).slice(0, 12).map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={`sr-${x.duty.id}`} className={label}>Reason (optional)</label>
                  <select id={`sr-${x.duty.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className={field}>
                    <option value="">No reason</option>
                    {REASONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <ErrorText>{error}</ErrorText>
                <Primary type="submit" data-swap-send>Ask for a swap</Primary>
                <Secondary onClick={() => setOpen(null)}>Cancel</Secondary>
              </form>
            )}
          </section>
        );
      })}

      <section className={`${card} p-4`} aria-label="Days I am away" data-away>
        <h3 className="flex items-center gap-2 text-p-lead font-semibold text-p-navy"><span className="flex h-10 w-10 items-center justify-center rounded-p-ctl bg-p-soft-amber"><CalendarOff className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>Days I am away</h3>
        {away ? (
          <div className="mt-2 space-y-2">
            <p className="text-p-body text-p-text" data-away-now>{away.replace('Away ', 'Away from ').replace(' to ', ' to ')}</p>
            <Secondary onClick={() => { clearAway(user.name); setAwayNow(null); setNote('Removed. You can be put on the roster again.'); }}>Remove</Secondary>
          </div>
        ) : (
          <form onSubmit={saveAway} className="mt-2 grid gap-3 sm:grid-cols-2" noValidate>
            <div>
              <label htmlFor="away-from" className={label}>First day</label>
              <input id="away-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="away-to" className={label}>Last day</label>
              <input id="away-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className={field} />
            </div>
            <div className="sm:col-span-2 space-y-2">
              <ErrorText>{open ? '' : error}</ErrorText>
              <Secondary type="submit" data-away-save>Save days away</Secondary>
            </div>
          </form>
        )}
      </section>

      {past.length > 0 && (
        <section className={`${card} p-4`} aria-label="Served">
          <h3 className="text-p-lead font-bold text-p-navy">Served</h3>
          <ul className="mt-2 divide-y divide-p-line">
            {past.slice(0, 5).map((x) => (
              <li key={x.duty.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-p-body text-p-navy">{x.duty.role} · {fmtDay(x.service.date)}</span>
                <CheckCircle2 className="h-5 w-5 text-p-ok" aria-label="Served" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
