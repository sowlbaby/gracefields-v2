import { useMemo, useState } from 'react';
import { AppearancePicker } from '../../components/settings/AppearancePicker';
import { Link } from 'react-router-dom';
import { BellRing, Check, Lock, Share, Smartphone } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, isLive } from '../../settings/access';
import { BranchId } from '../../settings/types';
import { getDirectory } from '../../comms/directory';
import { viewerKey } from '../../comms/chat';
import { creditLeft, readComms, useComms } from '../../comms/store';
import { CHANNEL_LABEL, NEUTRAL_TEXT } from '../../comms/types';
import { cellOn, DEFAULT_PREFS, deviceInfo, fallbackText, GRID_CHANNELS, LANGUAGES, Language, lockReason, lockScreenText, Prefs, pushStep, setCell, setQuiet, TOPIC_LABEL, TOPICS } from '../../comms/preferences';
import { useCompact } from './compact';
import { branchName, expenseRef, monthLabel, monthTotals, sampleHistory, usageFromLog, visibleRows, withCost } from '../../comms/usage';

const field = 'h-11 rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const ghost = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#D3D8E0] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50';
const primary = 'inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] disabled:opacity-50';
const SHORT: Record<string, string> = { 'in-app': 'App', push: 'Push', sms: 'SMS', email: 'Email', whatsapp: 'WhatsApp' };
const ghs = (n: number) => `GHS ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmt = (n: number) => n.toLocaleString('en-GH');

function Toggle({ on, onChange, label, id }: { on: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-[#A6CE39]' : 'bg-[#C9CFD8]'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

/** P2 and P3: what reaches me, quiet hours, daily summary, language, receipts and push. */
export function PreferencesPage() {
  const { user } = useSettings();
  const { store, write } = useComms();
  const dir = getDirectory();
  const me = viewerKey(user, dir);
  const base = dir.consent.get(me);
  const prefs: Prefs = { ...DEFAULT_PREFS, ...store.prefs[me] };
  const [saved, setSaved] = useState('');
  const [quiet, setQuietDraft] = useState(prefs.quiet ?? { start: '21:00', end: '07:00' });
  const [quietError, setQuietError] = useState('');
  const [pushNote, setPushNote] = useState<'add-to-home' | 'unavailable' | null>(null);
  const device = useMemo(() => deviceInfo(), []);
  const compact = useCompact();
  const save = (next: Prefs, what: string) => {
    const s = readComms();
    write({ ...s, prefs: { ...s.prefs, [me]: next } });
    setSaved(what);
  };
  const reasons = [...new Set(TOPICS.flatMap((t) => GRID_CHANNELS.map((c) => lockReason(t, c)).filter((x): x is string => !!x)))];

  const turnOnPush = async () => {
    const step = pushStep(device);
    if (step.step === 'add-to-home') return setPushNote('add-to-home');
    if (step.step === 'unavailable') {
      setPushNote('unavailable');
      return save({ ...prefs, push: 'unavailable' }, 'Push is not available on this device.');
    }
    // Ask only now, after the person tapped the button.
    let result: NotificationPermission = 'denied';
    try {
      result = await Notification.requestPermission();
    } catch {
      result = 'denied';
    }
    save({ ...prefs, push: result === 'granted' ? 'on' : 'denied', pushAt: new Date().toISOString() }, result === 'granted' ? 'Notifications are on.' : 'Notifications were not allowed.');
  };

  return (
    <div className="space-y-6" data-preferences>
      {saved && (
        <p role="status" className="flex items-center gap-2 rounded-[12px] bg-[#EEF6E0] px-3 py-2 text-[13px] font-semibold text-[#2F5A12]">
          <Check className="h-4 w-4" aria-hidden="true" /> {saved}
        </p>
      )}
      <SCard title="Appearance">
        <AppearancePicker />
      </SCard>
      <SCard title="What reaches me">
        {/* Phones: one topic at a time, so nothing scrolls sideways. */}
        <ul className={`space-y-3 ${compact ? '' : 'sm:hidden'}`} data-pref-list>
          {TOPICS.map((t) => (
            <li key={t} className="border-t border-[#EEF0F3] pt-2 first:border-0 first:pt-0">
              <p className={compact ? 'text-p-body font-semibold text-p-navy' : 'text-[13.5px] font-semibold text-[#1B2A4E]'}>{TOPIC_LABEL[t]}</p>
              <div className={compact ? 'mt-2 flex flex-wrap gap-x-2' : 'mt-1 flex flex-wrap gap-x-3'}>
                {GRID_CHANNELS.map((c) => {
                  const lock = lockReason(t, c);
                  const on = cellOn(prefs, base, t, c);
                  return lock ? (
                    <span key={c} className={compact ? 'mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-p-page px-3 text-p-label font-medium text-p-quiet' : 'inline-flex h-11 items-center gap-1.5 text-[12.5px] text-[#8A919A]'} title={lock} data-locked={compact ? `${t}-${c}` : undefined}>
                      {on ? <Check className="h-4 w-4 text-[#2F7D4F]" aria-hidden="true" /> : <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                      {SHORT[c]}
                      <span className="sr-only">{`${on ? 'on' : 'off'}, locked. ${lock}`}</span>
                    </span>
                  ) : (
                    <label key={c} className={compact ? `p-press mb-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 px-4 text-p-label font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-p-navy ${on ? 'border-p-navy bg-p-navy text-p-on-navy' : 'border-p-line bg-p-card text-p-navy'}` : 'inline-flex h-11 cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-[#363F48]'}>
                      <input type="checkbox" checked={on} onChange={(e) => save(setCell(prefs, base, t, c, e.target.checked), 'Saved.')} className={compact ? 'sr-only' : 'h-5 w-5 accent-[#2B4373]'} aria-label={`${TOPIC_LABEL[t]} by ${CHANNEL_LABEL[c]}`} data-cell={compact ? `${t}-${c}` : undefined} />
                      {compact && on && <Check className="h-4 w-4 text-p-lemon" aria-hidden="true" />}
                      {SHORT[c]}
                    </label>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
        {/* The member app uses the chips only; the grid is for the staff page. */}
        {!compact && <div className="hidden sm:block">
          <table className="w-full min-w-0 text-[13px]" data-pref-grid>
            <thead>
              <tr className="text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                <th className="py-2 pr-2 font-bold">Topic</th>
                {GRID_CHANNELS.map((c) => (
                  <th key={c} className="w-16 px-0.5 py-2 text-center font-bold">
                    {CHANNEL_LABEL[c]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TOPICS.map((t) => (
                <tr key={t} className="border-t border-[#EEF0F3]">
                  <th scope="row" className="py-2 pr-2 text-left font-semibold text-[#1B2A4E]">
                    {TOPIC_LABEL[t]}
                  </th>
                  {GRID_CHANNELS.map((c) => {
                    const lock = lockReason(t, c);
                    const on = cellOn(prefs, base, t, c);
                    return (
                      <td key={c} className="px-0.5 py-1 text-center">
                        {lock ? (
                          <span className="inline-flex h-11 w-11 items-center justify-center" title={lock} data-locked={`${t}-${c}`}>
                            {on ? <Check className="h-4 w-4 text-[#2F7D4F]" aria-hidden="true" /> : <Lock className="h-3.5 w-3.5 text-[#AEB7C6]" aria-hidden="true" />}
                            <span className="sr-only">{`${TOPIC_LABEL[t]} by ${CHANNEL_LABEL[c]}: ${on ? 'on' : 'off'}, locked. ${lock}`}</span>
                          </span>
                        ) : (
                          <label className="inline-flex h-11 w-11 cursor-pointer items-center justify-center">
                            <input type="checkbox" checked={on} onChange={(e) => save(setCell(prefs, base, t, c, e.target.checked), 'Saved.')} className="h-5 w-5 accent-[#2B4373]" aria-label={`${TOPIC_LABEL[t]} by ${CHANNEL_LABEL[c]}`} data-cell={`${t}-${c}`} />
                          </label>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
        <ul className="mt-4 space-y-1 text-[12.5px] text-[#5C636B]" data-lock-reasons>
          {reasons.map((r) => (
            <li key={r} className="flex items-start gap-1.5">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" /> {r}
            </li>
          ))}
        </ul>
      </SCard>

      <SCard title="Notifications on this phone">
        <div className="space-y-3 text-[13.5px]" data-push>
          <p className="flex items-center gap-2 font-semibold text-[#1B2A4E]">
            <BellRing className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />
            {prefs.push === 'on' ? 'Notifications are on.' : prefs.push === 'denied' ? 'Notifications are blocked in your browser settings.' : prefs.push === 'unavailable' ? 'This device cannot show notifications.' : 'Notifications are off.'}
          </p>
          {prefs.push !== 'on' ? (
            <>
              <p className="text-[#5C636B]">Get approvals, tasks and reminders the moment they arrive, without opening the app.</p>
              <button type="button" onClick={turnOnPush} className={primary} data-push-on>
                Turn on notifications
              </button>
            </>
          ) : (
            <button type="button" onClick={() => save({ ...prefs, push: 'off' }, 'Notifications are off.')} className={ghost}>
              Turn off
            </button>
          )}
          {pushNote === 'add-to-home' && (
            <ol className="list-decimal space-y-1 rounded-[12px] bg-[#F3F6FC] p-3 pl-8 text-[13px] text-[#1B2A4E]" data-add-to-home>
              <li>
                Tap <Share className="inline h-3.5 w-3.5" aria-label="Share" /> in Safari.
              </li>
              <li>Choose Add to Home Screen.</li>
              <li>Open Gracefields from your Home Screen and tap Turn on notifications again.</li>
              <p className="-ml-5 pt-1 text-[12px] text-[#5C636B]">iPhone only allows notifications for apps on the Home Screen.</p>
            </ol>
          )}
          <p className="text-[12.5px] text-[#5C636B]" data-fallback>
            {fallbackText(prefs)}
          </p>
          <div className="rounded-[14px] bg-[#1B2A4E] p-3 text-white" aria-label="Lock screen example" data-lock-preview>
            <p className="flex items-center gap-1.5 text-[11px] text-white/70">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> Lock screen
            </p>
            <p className="mt-1 text-[13px] font-semibold">{lockScreenText({ title: 'Approval waiting: week 51 finance report' })}</p>
            <p className="mt-1 text-[13px] font-semibold">{lockScreenText({ title: 'Prayer request', topic: 'prayer' })}</p>
            <p className="mt-1 text-[11px] text-white/70">Private items only ever say “{NEUTRAL_TEXT}”</p>
          </div>
        </div>
      </SCard>

      <div className={`grid gap-6 ${compact ? '' : 'lg:grid-cols-2'}`}>
        <SCard title="Quiet hours">
          <p className="text-[13px] text-[#5C636B]">Messages wait until the end. Urgent notices and login codes still arrive.</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block text-[12.5px] font-bold text-[#363F48]">
              From
              <input id="pref-quiet-start" type="time" value={quiet.start} onChange={(e) => setQuietDraft({ ...quiet, start: e.target.value })} className={`${field} mt-1 block`} />
            </label>
            <label className="block text-[12.5px] font-bold text-[#363F48]">
              To
              <input id="pref-quiet-end" type="time" value={quiet.end} onChange={(e) => setQuietDraft({ ...quiet, end: e.target.value })} className={`${field} mt-1 block`} />
            </label>
            <button
              type="button"
              onClick={() => {
                const r = setQuiet(prefs, quiet.start, quiet.end);
                if (!r.ok) return setQuietError(r.error);
                setQuietError('');
                save(r.prefs, `Quiet hours ${quiet.start} to ${quiet.end}.`);
              }}
              className={ghost}
              data-quiet-save
            >
              Save
            </button>
          </div>
          {quietError && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#A23B2C]">{quietError}</p>}
        </SCard>
        <SCard title="Daily summary">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#5C636B]">Join general updates into one notification a day.</p>
            <Toggle id="pref-summary" on={prefs.dailySummary} onChange={(v) => save({ ...prefs, dailySummary: v }, v ? 'Daily summary on.' : 'Daily summary off.')} label="Daily summary" />
          </div>
          {prefs.dailySummary && (
            <label className="mt-3 block text-[12.5px] font-bold text-[#363F48]">
              Time
              <input type="time" value={prefs.summaryTime} onChange={(e) => e.target.value && save({ ...prefs, summaryTime: e.target.value }, `Summary at ${e.target.value}.`)} className={`${field} mt-1 block`} />
            </label>
          )}
        </SCard>
        <SCard title="Receipts">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#5C636B]">Show the amount in receipt messages. Off keeps it private on shared phones and lock screens.</p>
            <Toggle id="pref-amount" on={prefs.receiptAmount} onChange={(v) => save({ ...prefs, receiptAmount: v }, v ? 'Receipts include the amount.' : 'Receipts leave out the amount.')} label="Include the amount" />
          </div>
        </SCard>
        <SCard title="Language">
          <label htmlFor="pref-language" className="text-[13px] text-[#5C636B]">
            Automatic messages and notifications
          </label>
          <select id="pref-language" value={prefs.language} onChange={(e) => save({ ...prefs, language: e.target.value as Language }, `Language: ${LANGUAGES[e.target.value as Language]}.`)} className={`${field} mt-2 block w-full`}>
            {Object.entries(LANGUAGES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[12px] text-[#5C636B]">Where a translation is not ready, messages come in English.</p>
        </SCard>
      </div>
      {!compact && (
        <Link to="/communication/chat/all" className="inline-flex h-11 items-center text-[13px] font-bold text-[#2B4373] underline">
          Back to chats
        </Link>
      )}
    </div>
  );
}

const FINANCE_RECORDERS = ['general-overseer', 'head-admin', 'church-treasurer', 'hq-finance'];

/** History > Usage and cost: SMS and email by branch and month, credit left, and the monthly expense. */
export function UsagePage() {
  const { user } = useSettings();
  const { store, settings } = useComms();
  const { entries, addEntry } = useFinance();
  const rate = settings.smsRate ?? 0.035;
  const roles = user.assignments.filter((a) => isLive(a));
  const churchWide = roles.some((a) => ['general-overseer', 'head-admin', 'church-treasurer', 'hq-finance'].includes(a.roleId));
  const branches: 'all' | BranchId[] = churchWide ? 'all' : (roles.map((a) => a.branchId).filter(Boolean) as BranchId[]);
  const rows = useMemo(() => visibleRows(withCost([...usageFromLog(store.log), ...sampleHistory(rate)], rate), branches), [store.log, rate, branches]);
  const months = monthTotals(rows);
  const [month, setMonth] = useState(months[0]?.month ?? '');
  const [note, setNote] = useState('');
  const canRecord = churchWide && roles.some((a) => FINANCE_RECORDERS.includes(a.roleId));
  const recorded = (m: string) => entries.some((e) => e.reference === expenseRef(m));
  const byBranch = rows.filter((r) => r.month === month).sort((a, b) => b.costGhs - a.costGhs || b.credits - a.credits);
  const left = creditLeft(store);

  return (
    <div className="space-y-6" data-usage>
      <div className="grid gap-6 sm:grid-cols-3">
        <SCard>
          <p className="text-[12.5px] font-bold text-[#5C636B]">SMS credit left</p>
          <p className={`mt-1 text-[24px] font-extrabold ${left < (settings.reserveCredit ?? 0) * 2 ? 'text-[#A23B2C]' : 'text-[#1B2A4E]'}`} data-credit-left>
            {fmt(left)}
          </p>
          <p className="text-[12px] text-[#5C636B]">About {ghs(left * rate)} at {ghs(rate)} a credit</p>
        </SCard>
        <SCard>
          <p className="text-[12.5px] font-bold text-[#5C636B]">This month</p>
          <p className="mt-1 text-[24px] font-extrabold text-[#1B2A4E]">{ghs(months[0]?.costGhs ?? 0)}</p>
          <p className="text-[12px] text-[#5C636B]">{settings.testMode ? 'Test mode: nothing was charged.' : `${fmt(months[0]?.credits ?? 0)} credits`}</p>
        </SCard>
        <SCard>
          <p className="text-[12.5px] font-bold text-[#5C636B]">Emails this month</p>
          <p className="mt-1 text-[24px] font-extrabold text-[#1B2A4E]">{fmt(months[0]?.emails ?? 0)}</p>
          <p className="text-[12px] text-[#5C636B]">{months[0]?.testEmails ? `Plus ${fmt(months[0].testEmails)} test emails` : 'Included in the email plan'}</p>
        </SCard>
      </div>

      {note && (
        <p role="status" className="rounded-[12px] bg-[#EEF6E0] px-3 py-2 text-[13px] font-semibold text-[#2F5A12]">
          {note}
        </p>
      )}

      <SCard title="By month">
        <ul className="divide-y divide-[#EEF0F3]" data-usage-months>
          {months.map((m) => (
            <li key={m.month} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <button type="button" onClick={() => setMonth(m.month)} aria-pressed={month === m.month} className={`text-left ${month === m.month ? 'font-bold text-[#1B2A4E]' : 'text-[#2B4373] underline'}`}>
                <span className="block text-[14px]">{monthLabel(m.month)}</span>
                <span className="block text-[12px] font-normal text-[#5C636B]">
                  {fmt(m.smsSent)} SMS · {fmt(m.credits)} credits · {fmt(m.emails)} emails
                  {m.testCredits || m.testEmails ? ` · test sends not charged: ${fmt(m.testCredits)} credits, ${fmt(m.testEmails)} emails` : ''}
                </span>
              </button>
              <span className="flex items-center gap-2">
                <strong className="text-[14px] text-[#1B2A4E]">{ghs(m.costGhs)}</strong>
                {canRecord && m.costGhs > 0 && m.month < DEMO_TODAY.slice(0, 7) && (
                  recorded(m.month) ? (
                    <span className="rounded-full bg-[#EEF6E0] px-2.5 py-1 text-[11.5px] font-bold text-[#2F5A12]">In Finance</span>
                  ) : (
                    <button
                      type="button"
                      data-record-expense={m.month}
                      onClick={() => {
                        addEntry({ ledgerId: 'hq', type: 'Expense', date: DEMO_TODAY, category: 'Administrative and general', method: 'Bank transfer', amount: Math.round(m.costGhs * 100), payee: 'Mnotify', department: 'Communication', description: `SMS for ${monthLabel(m.month)}`, reference: expenseRef(m.month), source: 'Manual', recordedBy: user.name });
                        setNote(`${monthLabel(m.month)} SMS (${ghs(m.costGhs)}) recorded in Finance, HQ Central. It follows the usual expense approval.`);
                      }}
                      className={ghost}
                    >
                      Record as expense
                    </button>
                  )
                )}
              </span>
            </li>
          ))}
        </ul>
        {months.some((m) => m.sample) && <p className="mt-2 text-[12px] text-[#8A919A]">Months before December come from the Mnotify statements (sample data).</p>}
      </SCard>

      <SCard title={`By branch, ${month ? monthLabel(month) : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]" data-usage-branches>
            <thead>
              <tr className="text-left text-[11.5px] font-bold uppercase tracking-wide text-[#8A919A]">
                <th className="py-2 pr-2">Branch</th>
                <th className="px-2 py-2 text-right">SMS</th>
                <th className="hidden px-2 py-2 text-right sm:table-cell">Failed</th>
                <th className="px-2 py-2 text-right">Emails</th>
                <th className="py-2 pl-2 text-right">Cost</th>
              </tr>
            </thead>
            <tbody>
              {byBranch.map((r) => (
                <tr key={`${r.branchId}-${r.test}`} className="border-t border-[#EEF0F3]">
                  <td className="py-2 pr-2 font-semibold text-[#1B2A4E]">
                    {branchName(r.branchId)}
                    {r.test && <span className="ml-1.5 rounded-full bg-[#FFF6E5] px-2 text-[10.5px] font-bold text-[#8A5A00]">Test</span>}
                  </td>
                  <td className="px-2 py-2 text-right">{fmt(r.smsSent)}</td>
                  <td className="hidden px-2 py-2 text-right sm:table-cell">{fmt(r.smsFailed + r.emailFailed)}</td>
                  <td className="px-2 py-2 text-right">{fmt(r.emails)}</td>
                  <td className="py-2 pl-2 text-right font-semibold">{r.test ? 'None' : ghs(r.costGhs)}</td>
                </tr>
              ))}
              {!byBranch.length && (
                <tr>
                  <td colSpan={5} className="py-3 text-[#5C636B]">
                    Nothing sent this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SCard>
    </div>
  );
}
