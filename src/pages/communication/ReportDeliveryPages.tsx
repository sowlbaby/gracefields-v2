import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, FileText, Link2, Lock, Mail, Paperclip } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { buildViewer } from '../../analytics/access';
import { PERIOD_OPTIONS, PeriodId } from '../../analytics/filters';
import { REPORT_MAP, REPORTS } from '../../analytics/reports';
import { useSettings } from '../../context/SettingsContext';
import { isLive } from '../../settings/access';
import { BRANCH_IDS, scopeName } from '../../settings/branches';
import { BranchId, DemoUser } from '../../settings/types';
import { fromNameFor } from '../../comms/email';
import {
  canApproveOutside,
  canAttach,
  decideExternal,
  footerOf,
  Format,
  LEVEL_HOW,
  levelOf,
  markDownloaded,
  METHOD_LABEL,
  openLink,
  plan,
  RecipientInput,
  requestExternal,
  revokeLink,
  runDue,
  runSchedule,
  scheduleOnce,
  sendCorrection,
  sendReport,
  SendInput,
  sweepEnded,
} from '../../comms/reportDelivery';
import { useDelivery } from '../../comms/useDelivery';

const field = 'h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] disabled:opacity-50';
const ghost = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#D3D8E0] bg-white px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50';
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
const PERIODS = PERIOD_OPTIONS.filter((p) => p.id !== 'custom' && p.id !== 'all-history');
const LEVEL_TONE = { Internal: 'bg-[#E6F4EA] text-[#2F7D4F]', Confidential: 'bg-[#FFF6E5] text-[#8A5A00]', Restricted: 'bg-[#FDECEA] text-[#A23B2C]' } as const;

const Label = ({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-bold text-[#363F48]">
    {children}
  </label>
);

function Warn({ children, tone = 'amber' }: { children: React.ReactNode; tone?: 'amber' | 'red' }) {
  return (
    <div role={tone === 'red' ? 'alert' : undefined} className={`flex items-start gap-2 rounded-[12px] px-3 py-2 text-[13px] font-semibold ${tone === 'red' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#FFF6E5] text-[#8A5A00]'}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">
    {children}
  </p>
);

function Loading({ error }: { error: string | null }) {
  return (
    <SCard>
      <p className="text-[14px] text-[#5C636B]">{error ? `The report figures could not load: ${error}` : 'Loading the report figures…'}</p>
    </SCard>
  );
}

/** Staff who could receive a report: anyone with a live church role. */
const staffOf = (users: Record<string, DemoUser>) => Object.values(users).filter((u) => u.status === 'Active' && u.assignments.some((a) => isLive(a) && a.roleId !== 'member')).sort((a, b) => a.name.localeCompare(b.name));

/** R1 to R3: choose, preview the exact email and document each person gets, then send. */
export function SendReportPage() {
  const { env, ready, error, delivery, save, user, users } = useDelivery();
  const { state } = useSettings();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const viewer = useMemo(() => buildViewer(state, user), [state, user]);
  const choices = useMemo(() => REPORTS.filter((d) => d.built && viewer.tabs[d.tab]), [viewer]);
  const [reportId, setReportId] = useState(() => (params.get('report') && REPORT_MAP[params.get('report')!] ? params.get('report')! : choices[0]?.id ?? ''));
  const [branch, setBranch] = useState<'all' | BranchId>(() => (params.get('branch') as BranchId) || 'all');
  const [period, setPeriod] = useState<PeriodId>(() => {
    const p = params.get('period') as PeriodId;
    return PERIODS.some((x) => x.id === p) ? p : REPORT_MAP[params.get('report') ?? '']?.period === 'last-month' ? 'last-month' : 'last-week';
  });
  const [format, setFormat] = useState<Format>('pdf');
  const [picked, setPicked] = useState<string[]>([]);
  const [outside, setOutside] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const [attach, setAttach] = useState(false);
  const [reason, setReason] = useState('');
  const [later, setLater] = useState('');
  const [previewKey, setPreviewKey] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const staff = useMemo(() => staffOf(users), [users]);
  const def = REPORT_MAP[reportId];
  const level = def ? levelOf(def) : 'Internal';
  const recipients: RecipientInput[] = [...picked.map((userId) => ({ kind: 'user' as const, userId })), ...outside.map((email) => ({ kind: 'email' as const, email }))];
  const input: SendInput = { reportId, branch, period, format, recipients, message, senderId: user.id, attach: attach ? { reason } : undefined };
  const e = env();
  const p = useMemo(() => (e && recipients.length ? plan(input, e, delivery) : null), [e && reportId, branch, period, format, picked.join(), outside.join(), message, attach, reason, delivery]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = p?.items.find((i) => i.key === previewKey && !i.excluded) ?? p?.items.find((i) => !i.excluded);
  const branches = viewer.churchWide ? BRANCH_IDS : viewer.branches;
  const attachable = level === 'Confidential' && canAttach(user) && recipients.length === 1 && e?.allowAttach;

  if (!ready || !e) return <Loading error={error} />;
  if (!choices.length) {
    return (
      <SCard title="Send a report">
        <p className="text-[14px] text-[#5C636B]">Your role does not open any reports.</p>
      </SCard>
    );
  }

  const addOutside = () => {
    const v = typed.trim();
    if (v && !outside.includes(v)) setOutside([...outside, v]);
    setTyped('');
  };

  const go = (sendAnyway = false) => {
    const now = env()!;
    if (later) {
      const out = scheduleOnce(delivery, { ...input, sendAnyway }, new Date(`${later}:00Z`).toISOString(), def.title, now);
      if (!out.ok) return setResult({ ok: false, text: out.error });
      save(out.store);
      return navigate('/communication/reports/schedules');
    }
    const out = sendReport({ ...input, sendAnyway }, now, delivery);
    if (!out.ok) return setResult({ ok: false, text: out.error });
    save(out.store);
    navigate('/communication/reports/log');
  };

  return (
    <div className="space-y-6">
      <SCard title="Send a report">
        <div className="space-y-4" data-send-report>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="sr-report">Report</Label>
              <select id="sr-report" value={reportId} onChange={(ev) => setReportId(ev.target.value)} className={field}>
                {choices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                    {levelOf(d) === 'Restricted' ? ' (app only)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="sr-branch">Branch</Label>
              <select id="sr-branch" value={branch} onChange={(ev) => setBranch(ev.target.value as 'all' | BranchId)} className={field}>
                <option value="all">{viewer.churchWide ? 'All branches' : 'My branches'}</option>
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {scopeName(b)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="sr-period">Period</Label>
              <select id="sr-period" value={period} onChange={(ev) => setPeriod(ev.target.value as PeriodId)} className={field}>
                {PERIODS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className={`flex flex-wrap items-center gap-3 rounded-[14px] p-3 ${level === 'Restricted' ? 'bg-[#FDECEA]' : 'bg-[#F4F6FA]'}`} data-level>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${LEVEL_TONE[level]}`}>
              <Lock className="h-3 w-3" aria-hidden="true" /> {level}
            </span>
            <span className="text-[13px] text-[#363F48]">{LEVEL_HOW[level]}</span>
          </div>
          {level !== 'Restricted' && (
            <>
              <fieldset>
                <legend className="mb-1.5 text-[13px] font-bold text-[#363F48]">Format</legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['pdf', 'PDF'],
                      ['xlsx', 'Excel'],
                      ['both', 'Both'],
                    ] as [Format, string][]
                  ).map(([f, l]) => (
                    <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${format === f ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[13px] font-bold text-[#363F48]">People with an account</p>
                  <ul className="max-h-[260px] space-y-1 overflow-y-auto rounded-[12px] border border-[#D3D8E0] p-2" data-staff-list>
                    {staff.map((u) => (
                      <li key={u.id}>
                        <label className="flex min-h-[44px] items-center gap-2 rounded-[10px] px-2 text-[13.5px] hover:bg-[#F4F6FA]">
                          <input type="checkbox" checked={picked.includes(u.id)} onChange={(ev) => setPicked(ev.target.checked ? [...picked, u.id] : picked.filter((x) => x !== u.id))} className="h-5 w-5 accent-[#2B4373]" />
                          <span className="font-semibold text-[#1B2A4E]">{u.name}</span>
                          <span className="truncate text-[12px] text-[#5C636B]">{u.title}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="sr-outside">Outside email address</Label>
                    <div className="flex gap-2">
                      <input id="sr-outside" value={typed} onChange={(ev) => setTyped(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && (ev.preventDefault(), addOutside())} placeholder="name@example.org" className={field} />
                      <button type="button" onClick={addOutside} disabled={!typed.trim()} className={ghost}>
                        Add
                      </button>
                    </div>
                    {outside.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {outside.map((x) => (
                          <li key={x} className="inline-flex h-9 items-center gap-1 rounded-full bg-[#E8ECF5] pl-3 pr-1 text-[13px] font-semibold text-[#1B2A4E]">
                            {x}
                            <button type="button" aria-label={`Remove ${x}`} onClick={() => setOutside(outside.filter((y) => y !== x))} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white">
                              ×
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-1 text-[12px] text-[#5C636B]">Outside addresses need approval, a purpose and an end date. Ask under Outside addresses.</p>
                  </div>
                  <div>
                    <Label htmlFor="sr-msg">Short message</Label>
                    <textarea id="sr-msg" rows={3} maxLength={300} value={message} onChange={(ev) => setMessage(ev.target.value)} className="w-full rounded-[12px] border border-[#D3D8E0] bg-white p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
                  </div>
                  <div>
                    <Label htmlFor="sr-later">Send later (Accra time)</Label>
                    <input id="sr-later" type="datetime-local" value={later} onChange={(ev) => setLater(ev.target.value)} className={field} />
                    <p className="mt-1 text-[12px] text-[#5C636B]">Leave empty to send now.</p>
                  </div>
                </div>
              </div>
              {attachable && (
                <div className="rounded-[14px] border border-[#F2D9A6] bg-[#FFFBF2] p-3">
                  <label className="flex min-h-[44px] items-center gap-2 text-[13.5px] font-semibold text-[#363F48]">
                    <input type="checkbox" checked={attach} onChange={(ev) => setAttach(ev.target.checked)} className="h-5 w-5 accent-[#2B4373]" />
                    Attach the file for this person instead of a link
                  </label>
                  {attach && (
                    <div className="mt-2 max-w-[480px]">
                      <Label htmlFor="sr-reason">Reason</Label>
                      <input id="sr-reason" value={reason} onChange={(ev) => setReason(ev.target.value)} className={field} />
                      <p className="mt-1 text-[12px] text-[#5C636B]">The code to open the file goes separately by SMS. An attached file cannot be taken back.</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </SCard>

      {p && (
        <SCard title="Who gets what">
          <ul className="divide-y divide-[#E3E7EE]" data-plan>
            {p.items.map((i) => (
              <li key={i.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                <span className="min-w-0">
                  <span className="font-semibold text-[#1B2A4E]">{i.name}</span>
                  {i.doc && !i.excluded && <span className="text-[#5C636B]"> · {i.doc.branchLabel}</span>}
                </span>
                {i.excluded ? (
                  <span className="text-[12.5px] font-semibold text-[#A23B2C]">
                    Not sent: {i.excluded}
                    {i.warning ? ` ${i.warning}` : ''}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="text-[12.5px] text-[#363F48]">{METHOD_LABEL[i.method]}</span>
                    <button type="button" onClick={() => setPreviewKey(i.key)} className="text-[12.5px] font-bold text-[#2B4373] underline">
                      Preview
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-2">
            {p.warnings.map((w) => (
              <Warn key={w}>{w}</Warn>
            ))}
            {!p.ok && p.error && <Warn tone="red">{p.error}</Warn>}
          </div>
        </SCard>
      )}

      {p?.ok && shown?.doc && (
        <div className="grid gap-6 lg:grid-cols-2">
          <SCard title="Email preview">
            <div className="rounded-[14px] border border-[#D3D8E0] bg-white text-[13px]" data-report-email>
              <div className="space-y-0.5 border-b border-[#E3E7EE] px-3 py-2 text-[12px] text-[#5C636B]">
                <p>
                  <strong>From:</strong> {fromNameFor('Gracefields Chapel', branch !== 'all' && branch !== 'ahodwo' ? scopeName(branch) : null)}
                </p>
                <p>
                  <strong>To:</strong> {shown.name} &lt;{shown.email}&gt;
                </p>
                <p className="flex items-center gap-1 text-[#1B2A4E]">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" /> <strong>{shown.subject}</strong>
                </p>
              </div>
              <div className="space-y-2 p-3 text-[#363F48]">
                {shown.body.map((line, k) =>
                  line.startsWith('[') ? (
                    <p key={k}>
                      <span className="inline-flex h-9 items-center rounded-full bg-[#A6CE39] px-4 text-[12px] font-bold text-[#1B2A4E]">{line.slice(1, line.indexOf(']'))}</span>
                      <span className="ml-2 text-[12px] text-[#5C636B]">{line.slice(line.indexOf(']') + 1)}</span>
                    </p>
                  ) : (
                    <p key={k}>{line}</p>
                  ),
                )}
                {shown.fileNames.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {shown.fileNames.map((f) => (
                      <li key={f} className="flex min-w-0 items-start gap-1.5 break-all text-[12px] font-semibold text-[#2B4373]">
                        <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {f}
                      </li>
                    ))}
                  </ul>
                )}
                {shown.method === 'link' && (
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#2B4373]">
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Secure link, opens after sign in
                  </p>
                )}
              </div>
            </div>
          </SCard>
          <SCard title="Document preview">
            <div className="rounded-[14px] border border-[#D3D8E0] bg-white p-4 text-[13px]" data-report-preview>
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#8A919A]">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Gracefields Chapel
              </p>
              <p className="mt-1 text-[15px] font-bold text-[#1B2A4E]">{shown.doc.def.title}</p>
              <p className="text-[12px] text-[#5C636B]">
                {shown.doc.branchLabel} · {shown.doc.period.label}
              </p>
              {shown.method !== 'link' && (
                <ul className="mt-3 grid grid-cols-2 gap-2">
                  {shown.doc.figures.slice(0, 4).map((f) => (
                    <li key={f.def.key} className="rounded-[10px] bg-[#F4F6FA] p-2">
                      <p className="text-[11px] font-bold text-[#5C636B]">{f.def.name}</p>
                      <p className="text-[16px] font-extrabold text-[#1B2A4E]">{f.display}</p>
                    </li>
                  ))}
                </ul>
              )}
              {shown.method === 'link' && <p className="mt-3 text-[12.5px] text-[#5C636B]">Opens in the app after sign in, with their own access.</p>}
              <p className="mt-3 border-t border-[#E3E7EE] pt-2 text-[11px] text-[#5C636B]" data-doc-footer>
                {footerOf(shown.doc, shown.name, e.now, level)}
              </p>
            </div>
          </SCard>
        </div>
      )}

      {p?.ok && p.incomplete && (
        <Warn>
          <p>{p.incomplete}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => go(true)} className={ghost}>
              Send anyway
            </button>
            <button type="button" onClick={() => setResult({ ok: true, text: 'Waiting. Send it when the attendance is in.' })} className={ghost}>
              Wait
            </button>
          </div>
        </Warn>
      )}
      {result && (result.ok ? <Note>{result.text}</Note> : <Warn tone="red">{result.text}</Warn>)}
      <div className="flex justify-end">
        <button type="button" disabled={!p?.ok || !!p.incomplete} onClick={() => go()} className={primary} data-send-report-go>
          {later ? 'Schedule' : 'Send'}
        </button>
      </div>
    </div>
  );
}

const CAN_RUN = ['general-overseer', 'head-admin'];

/** R4: suggested schedules, editable, held when data is missing. */
export function SchedulesPage() {
  const { env, ready, error, delivery, save, user } = useDelivery();
  const [msg, setMsg] = useState<string | null>(null);
  const manage = user.assignments.some((a) => isLive(a) && CAN_RUN.includes(a.roleId));
  useEffect(() => {
    const e = env();
    if (!e) return;
    const next = runDue(e, delivery);
    if (next !== delivery) save(next);
  }, [env, delivery, save]);
  if (!ready) return <Loading error={error} />;
  const list = delivery.schedules.filter((s) => manage || s.ownerId === user.id);
  const run = (id: string, sendAnyway = false) => {
    const out = runSchedule(id, env()!, delivery, { sendAnyway });
    save(out.store);
    setMsg(out.result);
  };
  const patch = (id: string, on: boolean) => save({ ...delivery, schedules: delivery.schedules.map((s) => (s.id === id ? { ...s, on, stopped: undefined } : s)) });
  return (
    <div className="space-y-6" data-schedules>
      {msg && <Note>{msg}</Note>}
      {!list.length && (
        <SCard title="Schedules">
          <p className="text-[14px] text-[#5C636B]">No schedules.</p>
        </SCard>
      )}
      {list.map((s) => (
        <SCard key={s.id}>
          <div data-schedule={s.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-bold text-[#1B2A4E]">{s.name}</h2>
                <p className="text-[12.5px] text-[#5C636B]">
                  {s.when} · {s.to}
                  {s.linkOnly ? ' · notice with a link, never the list' : ''}
                </p>
              </div>
              {manage && !s.once && (
                <button type="button" role="switch" aria-checked={s.on} aria-label={`${s.name} on`} onClick={() => patch(s.id, !s.on)} className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${s.on ? 'bg-[#A6CE39]' : 'bg-[#D3D8E0]'}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${s.on ? 'left-7' : 'left-1'}`} />
                </button>
              )}
            </div>
            <p className="mt-2 text-[13px] text-[#363F48]">
              {REPORT_MAP[s.reportId]?.title} · {levelOf(REPORT_MAP[s.reportId])} · last run: {s.lastRun ? when(s.lastRun) : 'not yet'}
            </p>
            {s.stopped && <p className="mt-2 text-[13px] font-semibold text-[#5C636B]">{s.stopped}</p>}
            {s.waiting && (
              <div className="mt-3">
                <Warn>
                  <p>{s.waiting}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => run(s.id, true)} className={ghost}>
                      Send anyway
                    </button>
                    <button type="button" onClick={() => setMsg('Waiting. It goes once the attendance is in.')} className={ghost}>
                      Wait
                    </button>
                  </div>
                </Warn>
              </div>
            )}
            {s.on && !s.waiting && (
              <button type="button" onClick={() => run(s.id)} className={`${ghost} mt-3`}>
                Run now
              </button>
            )}
          </div>
        </SCard>
      ))}
      <p className="text-[12.5px] text-[#5C636B]">Finance reports go only after approval. Drafts are never emailed. When a person’s role ends, their schedules stop and their links are cancelled.</p>
    </div>
  );
}

/** R6: what went to whom, how, and whether it was opened. Links can be cancelled. */
export function DeliveryLogPage() {
  const { env, ready, error, delivery, save, user, users } = useDelivery();
  const { state } = useSettings();
  const navigate = useNavigate();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const manage = user.assignments.some((a) => isLive(a) && CAN_RUN.includes(a.roleId));
  useEffect(() => {
    const next = sweepEnded(delivery, users, new Date().toISOString());
    if (next !== delivery) save(next);
  }, [delivery, users, save]);
  if (!ready) return <Loading error={error} />;
  const linkOf = (id?: string) => delivery.links.find((l) => l.id === id);
  const mine = delivery.deliveries.filter((d) => d.userId === user.id);
  const sent = delivery.deliveries.filter((d) => d.senderId === user.id || manage);
  const alerts = delivery.alerts.filter((a) => a.toUserId === user.id).slice(0, 5);
  const batches = [...new Set(sent.map((d) => d.batchId))];

  const open = (linkId: string, deliveryId: string) => {
    const link = linkOf(linkId);
    if (!link) return;
    const out = openLink(delivery, link.token, user, { now: new Date().toISOString(), users, canOpen: (rid, u) => !!env()?.build(rid, u, 'all', 'last-week') });
    if (!out.ok) return setMsg({ ok: false, text: out.error });
    save(out.store);
    const d = delivery.deliveries.find((x) => x.id === deliveryId)!;
    navigate(`/analytics/reports/open/${link.reportId}?period=${REPORT_MAP[link.reportId]?.period === 'last-month' ? 'last-month' : 'last-week'}${d.branchLabel && BRANCH_IDS.find((b) => scopeName(b) === d.branchLabel) ? `&branch=${BRANCH_IDS.find((b) => scopeName(b) === d.branchLabel)}` : ''}`);
  };

  return (
    <div className="space-y-6">
      {msg && (msg.ok ? <Note>{msg.text}</Note> : <Warn tone="red">{msg.text}</Warn>)}
      {alerts.length > 0 && (
        <SCard title="Needs your attention">
          <ul className="space-y-2" data-delivery-alerts>
            {alerts.map((a) => (
              <li key={a.id}>
                <Warn>{a.text}</Warn>
              </li>
            ))}
          </ul>
        </SCard>
      )}
      {mine.length > 0 && (
        <SCard title="Sent to me">
          <ul className="divide-y divide-[#E3E7EE]" data-sent-to-me>
            {mine.map((d) => {
              const l = linkOf(d.linkId);
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                  <span>
                    <span className="font-semibold text-[#1B2A4E]">{d.subject}</span>
                    <span className="block text-[12px] text-[#5C636B]">
                      From {d.senderName} · {when(d.at)} · {METHOD_LABEL[d.method]}
                    </span>
                  </span>
                  {l ? (
                    <button type="button" onClick={() => open(l.id, d.id)} className={ghost}>
                      Open report
                    </button>
                  ) : d.fileNames.length ? (
                    <button
                      type="button"
                      onClick={() => {
                        save(markDownloaded(delivery, d.id, new Date().toISOString()));
                        setMsg({ ok: true, text: `${d.fileNames.join(' and ')} downloaded.` });
                      }}
                      className={ghost}
                    >
                      Download
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </SCard>
      )}
      <SCard title="Delivery log">
        {!sent.length ? (
          <p className="text-[14px] text-[#5C636B]">No reports sent yet.</p>
        ) : (
          <div className="space-y-5">
            {batches.map((b) => {
              const ds = sent.filter((d) => d.batchId === b);
              const first = ds[0];
              const corrected = sent.some((d) => d.correctionOf === b);
              return (
                <div key={b} className="rounded-[14px] border border-[#E3E7EE]" data-batch={b}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E7EE] px-3 py-2">
                    <p className="text-[13.5px] font-bold text-[#1B2A4E]">
                      {first.correctionOf ? 'Corrected: ' : ''}
                      {first.title} · version {first.version} · {first.periodLabel}
                    </p>
                    {first.senderId === user.id && !first.correctionOf && (
                      <button
                        type="button"
                        disabled={corrected}
                        onClick={() => {
                          const out = sendCorrection(b, env()!, delivery, user.id, { branch: 'all', period: REPORT_MAP[first.reportId]?.period === 'last-month' ? 'last-month' : 'last-week', format: first.format });
                          if (!out.ok) return setMsg({ ok: false, text: out.error });
                          save(out.store);
                          setMsg({ ok: true, text: `Corrected version sent to the same ${out.sent} people.` });
                        }}
                        className={ghost}
                      >
                        {corrected ? 'Correction sent' : 'Send corrected version'}
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-[13px]">
                      <thead className="text-[12px] text-[#5C636B]">
                        <tr>
                          <th className="px-3 py-2 font-bold">Recipient</th>
                          <th className="px-3 py-2 font-bold">Method</th>
                          <th className="px-3 py-2 font-bold">Sent</th>
                          <th className="px-3 py-2 font-bold">Delivered</th>
                          <th className="px-3 py-2 font-bold">Opened link</th>
                          <th className="px-3 py-2 font-bold">Downloaded</th>
                          <th className="px-3 py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {ds.map((d) => {
                          const l = linkOf(d.linkId);
                          return (
                            <tr key={d.id} className="border-t border-[#EEF0F4]">
                              <td className="px-3 py-2 font-semibold text-[#1B2A4E]">{d.recipientName}</td>
                              <td className="px-3 py-2">{METHOD_LABEL[d.method]}</td>
                              <td className="px-3 py-2">{when(d.at)}</td>
                              <td className="px-3 py-2">{d.status === 'Delivered' ? 'Yes' : `Failed after ${d.attempts} tries`}</td>
                              <td className="px-3 py-2">{d.openedAt ? when(d.openedAt) : l ? (l.revokedAt ? 'Cancelled' : 'Not yet') : '—'}</td>
                              <td className="px-3 py-2">{d.downloadedAt ? when(d.downloadedAt) : '—'}</td>
                              <td className="px-3 py-2 text-right">
                                {l && !l.revokedAt && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const out = revokeLink(delivery, l.id, user, new Date().toISOString());
                                      if (!out.ok) return setMsg({ ok: false, text: out.error });
                                      save(out.store);
                                      setMsg({ ok: true, text: `Link for ${d.recipientName} cancelled. It no longer opens.` });
                                    }}
                                    className="inline-flex h-11 items-center px-2 text-[12.5px] font-bold text-[#A23B2C] underline"
                                  >
                                    Cancel link
                                  </button>
                                )}
                                {d.method !== 'link' && <span className="text-[12px] text-[#8A919A]">An attached file cannot be taken back</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SCard>
      <p className="text-[12.5px] text-[#5C636B]">{state && 'Failed emails are retried 3 times, then the sender is told.'}</p>
    </div>
  );
}

/** R3: outside addresses need approval, a named purpose and an end date. */
export function OutsidePage() {
  const { delivery, save, user } = useDelivery();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [purpose, setPurpose] = useState('');
  const [until, setUntil] = useState('');
  const [reportId, setReportId] = useState('branch-finance');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const approver = canApproveOutside(user);
  const sendable = REPORTS.filter((d) => d.built && levelOf(d) !== 'Restricted');
  return (
    <div className="space-y-6">
      {msg && (msg.ok ? <Note>{msg.text}</Note> : <Warn tone="red">{msg.text}</Warn>)}
      <SCard title="Outside addresses">
        <ul className="divide-y divide-[#E3E7EE]" data-outside>
          {delivery.external.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13.5px]">
              <span>
                <span className="font-semibold text-[#1B2A4E]">{x.name}</span> · {x.email}
                <span className="block text-[12px] text-[#5C636B]">
                  {x.purpose} · until {x.until} · {x.reports.map((r) => REPORT_MAP[r]?.title).join(', ')} · asked by {x.requestedBy}
                  {x.approvedBy ? ` · ${x.status.toLowerCase()} by ${x.approvedBy}` : ''}
                </span>
              </span>
              {x.status === 'Needs approval' && approver && x.requestedBy !== user.name ? (
                <span className="flex gap-2">
                  <button type="button" onClick={() => { const out = decideExternal(delivery, x.id, user, 'Rejected'); if (out.ok) save(out.store); setMsg(out.ok ? { ok: true, text: 'Rejected.' } : { ok: false, text: out.error }); }} className={ghost}>
                    Reject
                  </button>
                  <button type="button" onClick={() => { const out = decideExternal(delivery, x.id, user, 'Approved'); if (out.ok) save(out.store); setMsg(out.ok ? { ok: true, text: `${x.email} approved until ${x.until}.` } : { ok: false, text: out.error }); }} className={primary}>
                    Approve
                  </button>
                </span>
              ) : (
                <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${x.status === 'Approved' ? 'bg-[#E6F4EA] text-[#2F7D4F]' : x.status === 'Rejected' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#FFF6E5] text-[#8A5A00]'}`}>{x.status}</span>
              )}
            </li>
          ))}
        </ul>
      </SCard>
      <SCard title="Ask for an outside address">
        <div className="grid gap-4 md:grid-cols-2" data-outside-form>
          <div>
            <Label htmlFor="ox-name">Name or organisation</Label>
            <input id="ox-name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <Label htmlFor="ox-email">Email</Label>
            <input id="ox-email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <div>
            <Label htmlFor="ox-purpose">Purpose</Label>
            <input id="ox-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={field} />
          </div>
          <div>
            <Label htmlFor="ox-until">Until</Label>
            <input id="ox-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={field} />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="ox-report">Report</Label>
            <select id="ox-report" value={reportId} onChange={(e) => setReportId(e.target.value)} className={field}>
              {sendable.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end md:col-span-2">
            <button
              type="button"
              onClick={() => {
                const out = requestExternal(delivery, { name, email, purpose, until, reports: [reportId] }, user, new Date().toISOString());
                if (!out.ok) return setMsg({ ok: false, text: out.error });
                save(out.store);
                setMsg({ ok: true, text: 'Sent for approval. Someone else approves it.' });
                setName('');
                setEmail('');
                setPurpose('');
                setUntil('');
              }}
              className={primary}
            >
              Send for approval
            </button>
          </div>
        </div>
      </SCard>
    </div>
  );
}
