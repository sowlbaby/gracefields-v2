import { useState } from 'react';
import { ArrowLeftRight, CalendarCheck, CalendarPlus, CheckCircle2, Clock, History, MapPin, UserCheck, UserX, Video } from 'lucide-react';
import { Modal } from '../components/ui';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { ServicesHeroCard, ServicesToast, useServicesToast } from '../components/services/servicesUi';
import { Initials } from '../components/services/orderOfService';
import { useAuthRole } from '../context/AuthRoleContext';
import { useSettings } from '../context/SettingsContext';
import { useServices } from '../context/ServicesContext';
import { Duty, SVC_TODAY, ServiceOccurrence, dutyConflicts, fmtDay, fmtTime, membersFor } from '../data/servicesData';

const REASONS = ['Travelling', 'Working that day', 'Unwell', 'Family matter', 'Other'];
type Item = { s: ServiceOccurrence; d: Duty };

/** A one-event .ics file the phone calendar can open. */
function downloadIcs({ s, d }: Item) {
  const stamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gracefields Chapel//Services//EN', 'BEGIN:VEVENT',
    `UID:${d.id}@gracefields`, `DTSTART;TZID=Africa/Accra:${stamp(s.date, s.start)}`, `DTEND;TZID=Africa/Accra:${stamp(s.endDate, s.end)}`,
    `SUMMARY:${d.role} · ${s.name}`, `LOCATION:${s.online ?? `${s.venue}, ${s.branch}`}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${s.date}-${d.role.toLowerCase().replace(/\W+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function MyDutiesPage() {
  const { role } = useAuthRole();
  const { instances, respondDuty, requestSwap } = useServices();
  const [toast, showToast] = useServicesToast();
  const [declining, setDeclining] = useState<Item | null>(null);
  const [swapping, setSwapping] = useState<Item | null>(null);
  const { user } = useSettings();
  // Members see their own duties: the person who signed in to the member app.
  const me = role.id === 'member' ? user.name : role.personaName;

  const mine: Item[] = instances.flatMap((s) => s.roster.filter((d) => d.person === me).map((d) => ({ s, d })));
  const upcoming = mine.filter(({ s }) => s.date >= SVC_TODAY).sort((a, b) => a.s.date.localeCompare(b.s.date));
  const past = mine.filter(({ s }) => s.date < SVC_TODAY).sort((a, b) => b.s.date.localeCompare(a.s.date));
  const toConfirm = upcoming.filter(({ d }) => d.status === 'Pending').length;
  const kpis = [
    { label: 'Upcoming', value: upcoming.length, icon: CalendarCheck, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'To confirm', value: toConfirm, icon: Clock, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Confirmed', value: upcoming.filter(({ d }) => d.status === 'Confirmed' || d.status === 'Swapped').length, icon: UserCheck, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Served this year', value: past.filter(({ s }) => s.date.startsWith(SVC_TODAY.slice(0, 4))).length, icon: History, tint: 'bg-[#E3EAF7] text-[#2B4373]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <ServicesHeroCard title="My duties" chip={toConfirm ? `${toConfirm} to confirm` : undefined} subtitle={`${me} · confirm, decline or swap your duties`} overlapBelow />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}><k.icon className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-12 gap-6">
        <section className="col-span-12 space-y-4 xl:col-span-8" aria-labelledby="upcoming-title">
          <h3 id="upcoming-title" className="pt-2 text-[18px] font-bold text-[#1B2A4E]">Upcoming</h3>
          {upcoming.length === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-[16px] border border-[#DDE0E6] bg-white py-12 text-center">
              <CheckCircle2 className="h-9 w-9 text-[#A6CE39]" />
              <p className="text-[14px] font-bold text-[#1B2A4E]">No duties coming up</p>
              <p className="text-[12.5px] text-[#5C636B]">When you are put on a roster it shows here.</p>
            </div>
          )}
          {upcoming.map((item) => {
            const { s, d } = item;
            const team = s.roster.filter((r) => r.person && r.person !== me && r.status !== 'Declined').slice(0, 5);
            const swapAsked = d.swap?.status === 'Requested';
            return (
              <article key={d.id} className="rounded-[16px] border border-[#DDE0E6] bg-white p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[14px] bg-[#1B2A4E] text-white">
                    <span className="text-[10.5px] font-bold uppercase opacity-85">{fmtDay(s.date, { weekday: 'short' })}</span>
                    <span className="text-[20px] font-extrabold leading-none">{fmtDay(s.date, { day: 'numeric' })}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[16px] font-bold text-[#1B2A4E]">{d.role}</p>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${d.status === 'Confirmed' || d.status === 'Swapped' ? 'bg-[#3BA776]/[0.12] text-[#246E4C]' : d.status === 'Declined' ? 'bg-[#E5534B]/[0.12] text-[#A42E27]' : 'bg-[#F0A23B]/[0.14] text-[#945B12]'}`}>{d.status === 'Pending' ? 'Please confirm' : d.status}</span>
                    </div>
                    <p className="text-[13px] text-[#363F48]">{s.name} · {fmtDay(s.date, { day: 'numeric', month: 'long' })}</p>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#5C636B]">
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-[#2B4373]" />{fmtTime(s.start)}</span>
                      <span className="inline-flex items-center gap-1">{s.online ? <Video className="h-3.5 w-3.5 text-[#2B4373]" /> : <MapPin className="h-3.5 w-3.5 text-[#2B4373]" />}{s.online ?? `${s.venue}, ${s.branch}`}</span>
                    </p>
                  </div>
                </div>
                {team.length > 0 && (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="flex -space-x-2">{team.map((t) => <span key={t.id} className="rounded-full ring-2 ring-white" title={`${t.person} · ${t.role}`}><Initials name={t.person!} size={28} /></span>)}</span>
                    <span className="text-[12px] text-[#5C636B]">Serving with {team.slice(0, 2).map((t) => t.person!.split(' ').slice(-2).join(' ')).join(', ')}{s.roster.length > 3 ? ' and others' : ''}</span>
                  </div>
                )}
                {d.status === 'Declined' && d.reason && <p className="mt-3 rounded-[10px] bg-[#E5534B]/8 px-3 py-2 text-[12.5px] text-[#A42E27]">You declined: “{d.reason}”. The pastor has been told.</p>}
                {swapAsked && <p className="mt-3 rounded-[10px] bg-[#E8ECF5] px-3 py-2 text-[12.5px] font-semibold text-[#2B4373]">Swap with {d.swap!.with} asked. Waiting on the pastor.</p>}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  {d.status !== 'Confirmed' && d.status !== 'Swapped' && d.status !== 'Declined' && (
                    <button type="button" onClick={() => { respondDuty(s.id, d.id, 'Confirmed', me); showToast(`Confirmed: ${d.role} on ${fmtDay(s.date)}`); }} className={`${primaryButton} inline-flex items-center justify-center gap-1.5`}><CheckCircle2 className="h-4 w-4" />Confirm</button>
                  )}
                  {d.status !== 'Declined' && (
                    <button type="button" onClick={() => setDeclining(item)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><UserX className="h-4 w-4" />Decline</button>
                  )}
                  {!swapAsked && d.status !== 'Declined' && (
                    <button type="button" onClick={() => setSwapping(item)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><ArrowLeftRight className="h-4 w-4" />Request swap</button>
                  )}
                  <button type="button" onClick={() => { downloadIcs(item); showToast('Calendar file downloaded'); }} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]"><CalendarPlus className="h-4 w-4" />Add to calendar</button>
                </div>
              </article>
            );
          })}
        </section>

        <section className="col-span-12 xl:col-span-4" aria-labelledby="history-title">
          <h3 id="history-title" className="pt-2 pb-4 text-[18px] font-bold text-[#1B2A4E]">History</h3>
          <div className="rounded-[16px] border border-[#DDE0E6] bg-white p-6">
            {past.length === 0 ? (
              <p className="text-[13px] text-[#5C636B]">No past duties yet.</p>
            ) : (
              <ul className="divide-y divide-[#EEF1F6]">
                {past.map(({ s, d }) => (
                  <li key={d.id} className="flex min-h-[56px] items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#1B2A4E]">{d.role}</p>
                      <p className="truncate text-[12px] text-[#5C636B]">{s.name} · {fmtDay(s.date)}</p>
                    </div>
                    <span className="shrink-0 text-[12px] font-semibold text-[#246E4C]">Served</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <DeclineModal item={declining} onClose={() => setDeclining(null)} onDone={(reason) => { respondDuty(declining!.s.id, declining!.d.id, 'Declined', me, reason); showToast('Declined. The pastor sees it in roster gaps.'); setDeclining(null); }} />
      <SwapModal item={swapping} me={me} onClose={() => setSwapping(null)} onDone={(who, reason) => { requestSwap(swapping!.s.id, swapping!.d.id, who, reason, me); showToast(`Swap with ${who} sent to the pastor`); setSwapping(null); }} />
      <ServicesToast message={toast} />
    </div>
  );
}

function DeclineModal({ item, onClose, onDone }: { item: Item | null; onClose: () => void; onDone: (reason: string) => void }) {
  const [chip, setChip] = useState('');
  const [other, setOther] = useState('');
  if (!item) return null;
  const reason = chip === 'Other' ? other.trim() : chip;
  return (
    <Modal
      open
      onClose={() => { setChip(''); setOther(''); onClose(); }}
      title="Decline this duty?"
      description={`${item.d.role} · ${item.s.name} · ${fmtDay(item.s.date)}`}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" disabled={!reason} onClick={() => { onDone(reason); setChip(''); setOther(''); }} className={`${primaryButton} disabled:opacity-40`}>Decline</button>
        </div>
      }
    >
      <p className={labelClass}>Reason</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Reason">
        {REASONS.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={chip === r} onClick={() => setChip(r)} className={`min-h-[40px] rounded-full px-4 text-[13px] font-bold ${chip === r ? 'bg-[#1B2A4E] text-white' : 'bg-white text-[#363F48] ring-1 ring-[#DDE0E6]'}`}>{r}</button>
        ))}
      </div>
      {chip === 'Other' && <input aria-label="Other reason" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Say why" className={`${inputClass} mt-3`} />}
    </Modal>
  );
}

function SwapModal({ item, me, onClose, onDone }: { item: Item | null; me: string; onClose: () => void; onDone: (who: string, reason: string) => void }) {
  const { instances } = useServices();
  const [who, setWho] = useState('');
  const [reason, setReason] = useState('');
  if (!item) return null;
  const options = membersFor(item.d.role, item.s.branch).filter((n) => n !== me && dutyConflicts(instances, item.s, n, item.d.role, item.d.id).length === 0);
  return (
    <Modal
      open
      onClose={() => { setWho(''); setReason(''); onClose(); }}
      title="Request a swap"
      description={`${item.d.role} · ${fmtDay(item.s.date)}. The pastor approves swaps.`}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ghostButton}>Cancel</button>
          <button type="button" disabled={!who || !reason.trim()} onClick={() => { onDone(who, reason.trim()); setWho(''); setReason(''); }} className={`${primaryButton} disabled:opacity-40`}>Send request</button>
        </div>
      }
    >
      <label htmlFor="sw-who" className={labelClass}>Swap with</label>
      <select id="sw-who" value={who} onChange={(e) => setWho(e.target.value)} className={inputClass}>
        <option value="">Choose someone free that day</option>
        {options.map((n) => <option key={n}>{n}</option>)}
      </select>
      <label htmlFor="sw-why" className={`${labelClass} mt-4`}>Reason</label>
      <input id="sw-why" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
    </Modal>
  );
}
