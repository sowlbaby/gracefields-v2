import { useState } from 'react';
import { ArrowRightLeft, CalendarX, Check, ChevronRight, MapPin, Shirt, UserRound, Users, Clock } from 'lucide-react';
import { BottomSheet, Button, ChoiceCard, EmptyState, PersonRow, Section, StatusPill, TextField, focusLight } from '../components/pwa';
import { time12 } from './core';
import { CHECKLIST, DutySlot, GUIDES, MESSAGE_MAX, POSITIONS, Position, teamStatus } from './duty';
import { AkKey, t } from './i18n';
import { Question } from './Register';
import { RESERVES } from './sample';
import { useAkwaaba } from './store';
import { useSettings } from '../context/SettingsContext';

const TONE = { Confirmed: 'ok', Arrived: 'ok', Missing: 'stop', 'Not confirmed': 'wait' } as const;

/**
 * AK13 My duty: date, arrival, position, team lead and dress note; Confirm, Cannot come or Request swap;
 * "I have arrived" once the service is open; and a short guide for the position. The lead also opens
 * the team view from here.
 */
export function MyDuty({ onTeam }: { onTeam?: () => void }) {
  const ak = useAkwaaba();
  const { user } = useSettings();
  const me = ak.duty.slots.find((s) => s.name === user.name);
  const [ask, setAsk] = useState<'cannot' | 'swap' | null>(null);
  const [note, setNote] = useState('');

  if (!me) return <EmptyState art="calendar" title={t('duty.notRostered')} />;
  const status = me.status;
  const line: Partial<Record<DutySlot['status'], string>> = {
    confirmed: t('duty.confirmed', { time: time12(me.arrive) }), arrived: t('duty.isArrived'), cannot: t('duty.isCannot'), swap: t('duty.isSwap'),
  };
  // Only one lemon button: the next step for where they are.
  const main = status === 'pending' ? (
    <Button icon={Check} onClick={() => ak.setMyDuty('confirmed')} data-ak-duty-confirm>{t('duty.confirm')}</Button>
  ) : status === 'confirmed' && ak.session ? (
    <Button icon={MapPin} onClick={() => ak.setMyDuty('arrived')} data-ak-duty-arrived>{t('duty.arrived')}</Button>
  ) : null;

  return (
    <div className="space-y-5 pb-4" data-ak-duty-screen={status}>
      <section className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
        <Row icon={Clock} label={t('duty.arrive')} value={`${t('duty.today')} · ${time12(me.arrive)}`} />
        <Row icon={MapPin} label={t('duty.position')} value={me.position} />
        <Row icon={UserRound} label={t('duty.lead')} value={ak.duty.lead} />
        <Row icon={Shirt} label={t('duty.dress')} value={ak.duty.dress} />
      </section>

      {/* Inline, not a fixed bar: the bottom bar stays on this screen. */}
      {main}
      {line[status] && <StatusPill tone={status === 'cannot' || status === 'swap' ? 'wait' : 'ok'}>{line[status]!}</StatusPill>}

      {status !== 'arrived' && (
        <div className="grid grid-cols-2 gap-3">
          <Button tone="white" icon={CalendarX} onClick={() => { setNote(''); setAsk('cannot'); }} data-ak-duty-cannot>{t('duty.cannot')}</Button>
          <Button tone="white" icon={ArrowRightLeft} onClick={() => { setNote(''); setAsk('swap'); }} data-ak-duty-swap>{t('duty.swap')}</Button>
        </div>
      )}
      {(status === 'cannot' || status === 'swap') && <Button tone="ghost" onClick={() => ak.setMyDuty('pending')}>{t('duty.undo')}</Button>}

      <Section title={t('duty.guide')}>
        <ul className="space-y-2 rounded-p-card border border-p-line bg-p-card p-4" data-ak-duty-guide={me.position}>
          {GUIDES[me.position].slice(0, 5).map((g) => (
            <li key={g} className="flex gap-3 text-p-body text-p-text"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-p-navy" />{g}</li>
          ))}
        </ul>
      </Section>

      {onTeam && (
        <button type="button" onClick={onTeam} className={`p-press flex min-h-16 w-full items-center gap-3 rounded-p-card border border-p-line bg-p-card px-4 text-left ${focusLight}`} data-ak-team-open>
          <Users className="h-6 w-6 shrink-0 text-p-navy" aria-hidden="true" />
          <span className="flex-1 text-p-body font-bold text-p-navy">{t('team.open')}</span>
          <ChevronRight className="h-5 w-5 text-p-quiet" aria-hidden="true" />
        </button>
      )}


      <BottomSheet open={!!ask} title={t(ask === 'swap' ? 'duty.swapTitle' : 'duty.cannotTitle')} onClose={() => setAsk(null)}>
        <div className="space-y-3 pb-2" data-ak-duty-ask={ask ?? ''}>
          <TextField label={t(ask === 'swap' ? 'duty.swapLabel' : 'duty.cannotLabel')} value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" maxLength={120} />
          <Button onClick={() => { ak.setMyDuty(ask!, note.trim() || undefined); setAsk(null); }} data-ak-duty-send>{t('duty.send')}</Button>
        </div>
      </BottomSheet>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-p-label font-medium text-p-quiet">{label}</p>
        <p className="text-p-body font-semibold text-p-navy">{value}</p>
      </div>
    </div>
  );
}

/**
 * AK14 Team view (lead only): each position with its person and status, tap to move or replace, one short
 * message to the team, and the before-service checklist.
 */
export function TeamView() {
  const ak = useAkwaaba();
  const now = new Date();
  const [open, setOpen] = useState<DutySlot | null>(null);
  const [mode, setMode] = useState<'pick' | 'move' | 'replace'>('pick');
  const [msg, setMsg] = useState('');
  const [sent, setSent] = useState(false);
  const ready = CHECKLIST.filter((c) => ak.duty.checklist[c]).length;
  const used = ak.duty.slots.map((s) => s.name);

  return (
    <div className="space-y-6 pb-4" data-ak-team>
      {POSITIONS.map((p) => {
        const here = ak.duty.slots.filter((s) => s.position === p);
        if (!here.length) return null;
        return (
          <section key={p}>
            <Question>{p}</Question>
            <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
              {here.map((s) => {
                const st = teamStatus(s, now, ak.duty.day);
                return (
                  <li key={s.name}>
                    <button type="button" onClick={() => { setOpen(s); setMode('pick'); }} className={`block w-full text-left ${focusLight}`} data-ak-team-person={s.name}>
                      <PersonRow name={s.name} detail={[time12(s.arrive), s.note].filter(Boolean).join(' · ')} action={<StatusPill tone={TONE[st]}>{t(`team.${st}` as AkKey)}</StatusPill>} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <Section title={t('team.checklist')}>
        <p className="-mt-1 mb-3 text-p-label font-medium text-p-quiet">{t('team.checkDone', { n: ready, total: CHECKLIST.length })}</p>
        <div className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4" data-ak-checklist>
          {CHECKLIST.map((c) => (
            <label key={c} className="flex min-h-13 cursor-pointer items-center gap-3 py-2">
              <input type="checkbox" checked={!!ak.duty.checklist[c]} onChange={() => ak.tick(c)} className="h-6 w-6 shrink-0 accent-p-navy" data-ak-check={c} />
              <span className="flex-1 text-p-body font-semibold text-p-navy">{c}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section title={t('team.message')}>
        <div className="space-y-3">
          {ak.duty.messages.slice(-2).map((m) => <p key={m.at} className="rounded-p-card bg-p-soft-blue p-3 text-p-body text-p-navy">{m.text}</p>)}
          <TextField label={t('team.messageLabel')} hint={t('team.messageHint', { n: MESSAGE_MAX - msg.length })} value={msg} maxLength={MESSAGE_MAX}
            onChange={(e) => { setMsg(e.target.value); setSent(false); }} autoComplete="off" data-ak-team-msg="" />
          {sent && <StatusPill tone="ok">{t('team.sent')}</StatusPill>}
          <Button tone="white" disabled={!msg.trim()} onClick={() => { if (ak.sendTeam(msg)) { setMsg(''); setSent(true); } }} data-ak-team-send>{t('team.send')}</Button>
        </div>
      </Section>

      <BottomSheet open={!!open} title={open?.name ?? ''} onClose={() => setOpen(null)}>
        {open && mode === 'pick' && (
          <div className="space-y-3 pb-2">
            {open.note && <p className="text-p-body text-p-text">{open.note}</p>}
            <Button tone="white" icon={MapPin} onClick={() => setMode('move')} data-ak-team-move>{t('team.move')}</Button>
            <Button tone="white" icon={ArrowRightLeft} onClick={() => setMode('replace')} data-ak-team-replace>{t('team.replace')}</Button>
          </div>
        )}
        {open && mode === 'move' && (
          <div className="space-y-3 pb-2">
            {POSITIONS.map((p: Position) => (
              <ChoiceCard key={p} icon={MapPin} name="ak-move" value={p} title={p} checked={open.position === p} onChange={() => { ak.moveDuty(open.name, { position: p }); setOpen(null); }} data-ak-move-to={p} />
            ))}
          </div>
        )}
        {open && mode === 'replace' && (
          <div className="space-y-3 pb-2">
            {RESERVES.filter((r) => !used.includes(r)).map((r) => (
              <ChoiceCard key={r} icon={UserRound} name="ak-replace" value={r} title={r} checked={false} onChange={() => { ak.moveDuty(open.name, { replaceWith: r }); setOpen(null); }} data-ak-replace-with={r} />
            ))}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
