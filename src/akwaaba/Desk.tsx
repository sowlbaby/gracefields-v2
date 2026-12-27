import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, Info, ScanLine, Search, UserPlus, XCircle } from 'lucide-react';
import { usePeople } from '../context/PeopleContext';
import { MEMBER_ACCOUNTS } from '../member/accounts';
import { CheckInPerson } from '../context/AttendanceContext';
import { Button, EmptyState, PersonRow, focusLight } from '../components/pwa';
import { CodeScan } from '../work/CodeScan';
import { at12, personFromCard } from '../work/UsherDesk';
import { saveDraft, emptyDraft } from './core';
import { t } from './i18n';
import { useAkwaaba } from './store';

type Tone = 'ok' | 'wait' | 'blue' | 'stop';
type Shown = { tone: Tone; title: string; detail: string; person?: CheckInPerson; phone?: string };
const TONE: Record<Tone, { cls: string; icon: typeof CheckCircle2 }> = {
  ok: { cls: 'bg-p-ok text-white', icon: CheckCircle2 },
  wait: { cls: 'bg-p-wait text-white', icon: CircleAlert },
  blue: { cls: 'bg-p-blue text-p-on-navy', icon: Info },
  stop: { cls: 'bg-p-stop text-white', icon: XCircle },
};
/** Seconds before the desk goes back to search after a check in. */
export const DESK_RETURN = 2;

/**
 * AK11 Usher desk: search or scan a member's card, one large result with one button, colours with words.
 * Uses the Attendance rules, so a person is checked in once per session. Back to search after 2 seconds.
 */
export function Desk({ onRegister }: { onRegister: () => void }) {
  const ak = useAkwaaba();
  const { people } = usePeople();
  const [q, setQ] = useState('');
  const [scan, setScan] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // Members only: a visitor is registered, never checked in as a member.
  const pool = useMemo<CheckInPerson[]>(() => {
    const seen = new Set<string>();
    const out: CheckInPerson[] = [];
    const add = (p: CheckInPerson) => { if (!seen.has(p.name.toLowerCase())) { seen.add(p.name.toLowerCase()); out.push(p); } };
    people.filter((p) => p.ageBand !== 'Child' && (p.membershipStatus === 'Member' || p.membershipStatus === 'New Members Class')).forEach((p) => add({ name: p.fullName, initials: p.initials, group: p.homecell || p.department || 'Member', phone: p.phone }));
    MEMBER_ACCOUNTS.filter((a) => a.kind !== 'visitor').forEach((a) => add({ name: a.fullName, initials: a.initials, group: 'Member', phone: a.phone }));
    return out;
  }, [people]);

  useEffect(() => {
    if (!shown || (shown.tone !== 'ok' && shown.tone !== 'wait')) return;
    const id = window.setTimeout(() => { setShown(null); input.current?.focus(); }, DESK_RETURN * 1000);
    return () => window.clearTimeout(id);
  }, [shown]);

  const digits = q.replace(/\D/g, '');
  const words = q.trim().toLowerCase();
  const matches = words.length >= 2 ? pool.filter((p) => p.name.toLowerCase().includes(words) || (digits.length >= 3 && (p.phone ?? '').replace(/\D/g, '').includes(digits))).slice(0, 5) : [];

  const checkIn = (p: CheckInPerson) => {
    const r = ak.deskCheckIn(p);
    setQ('');
    if (r.ok) setShown({ tone: 'ok', title: t('desk.in'), detail: t('desk.inLine', { name: p.name, service: ak.session?.name ?? '' }), person: p });
    else if (r.reason === 'duplicate') setShown({ tone: 'wait', title: t('desk.already'), detail: t('desk.alreadyLine', { name: p.name, time: at12(r.existing.time) }), person: p });
    else setShown({ tone: 'stop', title: t('desk.closed'), detail: t('desk.closedLine') });
  };
  const fromCode = (code: string) => {
    setScan(false);
    const a = personFromCard(code);
    if (!a) return setShown({ tone: 'stop', title: t('desk.badCode'), detail: t('desk.badCodeLine') });
    if (a.kind === 'visitor') return setShown({ tone: 'blue', title: t('desk.notMember'), detail: a.fullName, phone: a.phone });
    checkIn({ name: a.fullName, initials: a.initials, group: 'Member', phone: a.phone });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (matches.length === 1) return checkIn(matches[0]);
    if (words.length >= 2 && !matches.length) setShown({ tone: 'blue', title: t('desk.notMember'), detail: t('desk.notMemberLine'), phone: digits.length >= 9 ? q : undefined });
  };
  const register = () => {
    // A typed number goes with them to Register, so it is not asked twice.
    if (shown?.phone) saveDraft({ ...emptyDraft(), phone: shown.phone });
    onRegister();
  };

  if (!ak.session) return <EmptyState art="usher" title={t('desk.noService')} detail={t('desk.noServiceLine')} />;
  const none = words.length >= 2 && !matches.length && !shown;

  return (
    <div className="space-y-4" data-ak-desk-screen>
      <div className="flex items-end justify-between gap-3">
        <button type="button" onClick={() => setScan(true)} className={`p-press flex min-h-16 flex-1 items-center justify-center gap-3 rounded-p-card bg-p-navy text-p-lead font-bold text-p-on-navy ${focusLight}`} data-ak-desk-scan>
          <ScanLine className="h-7 w-7 text-p-lemon" aria-hidden="true" />{t('desk.scan')}
        </button>
        <p className="shrink-0 text-right" data-ak-desk-count><span className="block text-p-hero font-bold leading-none text-p-navy">{ak.present}</span><span className="text-p-label font-medium text-p-quiet">{t('desk.hereNow')}</span></p>
      </div>
      <form onSubmit={submit} className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="ak-desk-q" className="sr-only">{t('desk.search')}</label>
        <input id="ak-desk-q" ref={input} value={q} onChange={(e) => { setQ(e.target.value); setShown(null); }} placeholder={t('desk.search')} autoComplete="off" enterKeyHint="search"
          className={`min-h-14 w-full rounded-p-ctl border border-p-field bg-p-card pl-12 pr-4 text-p-lead text-p-text placeholder:text-p-quiet ${focusLight}`} data-ak-desk-q />
      </form>

      {shown && <Result s={shown} onRegister={register} />}

      {!shown && matches.length === 1 && <Big p={matches[0]} onCheckIn={() => checkIn(matches[0])} />}
      {!shown && matches.length > 1 && (
        <ul className="divide-y divide-p-line rounded-p-card border border-p-line bg-p-card px-4">
          {matches.map((p) => (
            <li key={p.name}><button type="button" onClick={() => checkIn(p)} className={`block w-full text-left ${focusLight}`} data-ak-desk-person={p.name}><PersonRow name={p.name} detail={p.group} /></button></li>
          ))}
        </ul>
      )}
      {none && <Result s={{ tone: 'blue', title: t('desk.notMember'), detail: t('desk.notMemberLine'), phone: digits.length >= 9 ? q : undefined }} onRegister={register} />}
      <CodeScan open={scan} title={t('desk.scanTitle')} onClose={() => setScan(false)} onCode={fromCode} />
    </div>
  );
}

/** One match: photo or initials, name, and the one button. */
function Big({ p, onCheckIn }: { p: CheckInPerson; onCheckIn: () => void }) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-p-hero border border-p-line bg-p-card p-6 text-center" data-ak-desk-big={p.name}>
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-p-soft-blue text-p-hero font-bold text-p-navy" aria-hidden="true">{p.initials}</span>
      <p className="text-p-hero font-bold text-p-navy [overflow-wrap:anywhere]">{p.name}</p>
      <p className="text-p-body text-p-quiet">{p.group}</p>
      <div className="w-full pt-2"><Button onClick={onCheckIn} data-ak-desk-checkin>{t('desk.checkIn')}</Button></div>
    </section>
  );
}

function Result({ s, onRegister }: { s: Shown; onRegister: () => void }) {
  const { cls, icon: Icon } = TONE[s.tone];
  return (
    <section role="status" aria-live="polite" className={`rounded-p-hero p-5 ${cls}`} data-ak-desk-result={s.tone}>
      <div className="flex items-center gap-4">
        {s.person ? (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/20 text-p-lead font-bold" aria-hidden="true">{s.person.initials}</span>
        ) : (
          <Icon className="h-12 w-12 shrink-0" strokeWidth={2.25} aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-p-title font-bold [overflow-wrap:anywhere]">{s.person && <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />}{s.title}</p>
          <p className="text-p-body font-semibold opacity-90">{s.detail}</p>
        </div>
      </div>
      {s.tone === 'blue' && <div className="mt-4"><Button tone="white" icon={UserPlus} onClick={onRegister} data-ak-desk-register>{t('desk.register')}</Button></div>}
    </section>
  );
}
