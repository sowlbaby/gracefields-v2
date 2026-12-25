import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Smartphone, X } from 'lucide-react';
import { SCard } from '../../components/settings/settingsUi';
import { blockProblems, blocksToText, EmailBlock } from '../../comms/email';
import { EmailEditor, EmailPreview, newBlock } from './EmailParts';
import { useSettings } from '../../context/SettingsContext';
import { accessOf, isLive } from '../../settings/access';
import { BRANCH_IDS, scopeName } from '../../settings/branches';
import { BranchId, DemoUser } from '../../settings/types';
import { STAGES } from '../../analytics/types';
import { getDirectory } from '../../comms/directory';
import { audienceOptions, filterLabel, reachable } from '../../comms/audience';
import { TEMPLATES, wordingOf } from '../../comms/automations';
import { cancel, canDecide, decide, messageFor, preview, record, send } from '../../comms/service';
import { fillFields, smsParts } from '../../comms/rules';
import { creditLeft, readComms, useComms } from '../../comms/store';
import { Audience, AudienceFilter, Campaign, CHANNEL_LABEL, EXCLUSION_LABEL, Exclusion, Recipient } from '../../comms/types';

const fmt = (n: number) => n.toLocaleString('en-GH');
const ghs = (n: number) => `GHS ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
const selectClass = 'h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#A6CE39] px-6 text-[14px] font-bold text-[#1B2A4E] disabled:opacity-50';
const ghost = 'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#D3D8E0] bg-white px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA]';
const FIELDS = ['first_name', 'branch', 'service', 'date'];
const UNDO_SECONDS = 30;

function useUsers() {
  const { state } = useSettings();
  return useMemo(() => Object.fromEntries(accessOf(state).users.map((u) => [u.id, u])) as Record<string, DemoUser>, [state]);
}

const Label = ({ htmlFor, children }: { htmlFor?: string; children: string }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-bold text-[#363F48]">
    {children}
  </label>
);

function Warn({ children, tone = 'amber' }: { children: React.ReactNode; tone?: 'amber' | 'red' }) {
  return (
    <p role={tone === 'red' ? 'alert' : undefined} className={`flex items-start gap-2 rounded-[12px] px-3 py-2 text-[13px] font-semibold ${tone === 'red' ? 'bg-[#FDECEA] text-[#A23B2C]' : 'bg-[#FFF6E5] text-[#8A5A00]'}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

type WhoMode = 'list' | 'build' | 'people';
const STEPS = ['Who', 'Message', 'Check', 'Send'];

/** M1: Who > Message > Check > Send. */
export function NewMessagePage() {
  const { user, env, store, write, settings } = useComms();
  const users = useUsers();
  const navigate = useNavigate();
  const dir = getDirectory();
  const allowed = useMemo(() => reachable(user, dir, users), [user, dir, users]);
  const options = useMemo(() => audienceOptions(user, dir), [user, dir]);
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<WhoMode>('list');
  const [pick, setPick] = useState('0');
  const [filter, setFilter] = useState<AudienceFilter>({});
  const [chosen, setChosen] = useState<Recipient[]>([]);
  const [q, setQ] = useState('');
  const [saveName, setSaveName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [body, setBody] = useState('');
  const [channel, setChannel] = useState<'sms' | 'email'>('sms');
  const [subject, setSubject] = useState('');
  const [blocks, setBlocks] = useState<EmailBlock[]>(() => [newBlock('heading'), newBlock('text')]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [fallback, setFallback] = useState<Record<string, string>>({});
  const [later, setLater] = useState(false);
  const [sendAt, setSendAt] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState<{ left: number } | null>(null);
  const timer = useRef<number | null>(null);
  const flush = useRef<(() => void) | null>(null);

  const saved = store.saved.filter((s) => s.ownerId === user.id);
  const audience: Audience | null = useMemo(() => {
    if (mode === 'people') return chosen.length ? { kind: 'people', keys: chosen.map((r) => r.key) } : null;
    if (mode === 'build') return { kind: 'filter', filter };
    if (pick.startsWith('saved:')) {
      const s = saved.find((x) => x.id === pick.slice(6));
      return s ? { kind: 'saved', id: s.id, name: s.name, filter: s.filter } : null;
    }
    return options[Number(pick)]?.audience ?? null;
  }, [mode, chosen, filter, pick, options, saved]);

  const text = channel === 'email' ? blocksToText(blocks) : body;
  const used = useMemo(() => [...new Set([...`${channel === 'email' ? subject : ''} ${text}`.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))], [text, subject, channel]);
  const sendAtIso = later && sendAt ? new Date(`${sendAt}:00Z`).toISOString() : undefined;
  const request = useMemo(
    () => (audience ? { senderId: user.id, kind: 'general' as const, purpose: TEMPLATES.find((t) => t.id === templateId)?.purpose ?? ('service' as const), channels: [channel], audience, body: text || 'Preview', subject: channel === 'email' ? subject || 'Preview' : undefined, blocks: channel === 'email' ? blocks : undefined, fields, fallback, sendAt: sendAtIso, templateId: channel === 'sms' ? templateId || undefined : undefined } : null),
    [audience, user.id, templateId, text, subject, blocks, channel, fields, fallback, sendAtIso],
  );
  const result = useMemo(() => (request ? preview(request, env()) : null), [request, env]);
  const excluded = Object.entries(result?.excluded ?? {}).filter(([, v]) => v) as [Exclusion, number][];
  const parts = smsParts(body);
  const sample = useMemo(() => dir.all.find((r) => allowed.has(r.key) && (r.age ?? 0) >= 18 && (channel === 'email' ? r.email : r.phone) && (audience?.kind !== 'people' || chosen.some((c) => c.key === r.key))), [dir, allowed, audience, chosen, channel]);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t.length < 2 ? [] : dir.all.filter((r) => allowed.has(r.key) && (r.age === null || r.age >= 13) && r.name.toLowerCase().includes(t) && !chosen.some((c) => c.key === r.key)).slice(0, 8);
  }, [q, dir, allowed, chosen]);
  const groupsInReach = useMemo(() => dir.groups.filter((g) => [...g.members, ...g.leaders].some((k) => allowed.has(k))), [dir, allowed]);
  const branchesInReach = useMemo(() => BRANCH_IDS.filter((b) => dir.all.some((r) => r.branchId === b && allowed.has(r.key))), [dir, allowed]);

  useEffect(
    () => () => {
      // Leaving the page during the undo window sends the message rather than losing it.
      if (timer.current) window.clearInterval(timer.current);
      flush.current?.();
    },
    [],
  );

  const reallySend = () => {
    flush.current = null;
    if (!request) return;
    const res = send({ ...request, id: `${user.id}-${Date.now()}`, subject: channel === 'email' ? subject : undefined }, env());
    if (!res.ok) {
      setNote(res.error ?? 'Not sent.');
      setPending(null);
      return;
    }
    const s = readComms();
    write({ ...s, log: record(s.log, res) });
    navigate(res.campaign!.status === 'Needs approval' ? '/communication/messages/approval' : res.campaign!.status === 'Scheduled' ? '/communication/messages/scheduled' : '/communication/messages/sent');
  };

  const startSend = () => {
    flush.current = reallySend;
    setPending({ left: UNDO_SECONDS });
    timer.current = window.setInterval(() => {
      setPending((p) => {
        if (!p) return p;
        if (p.left <= 1) {
          window.clearInterval(timer.current!);
          timer.current = null;
          window.setTimeout(() => flush.current?.(), 0);
          return { left: 0 };
        }
        return { left: p.left - 1 };
      });
    }, 1000);
  };
  const undo = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    flush.current = null;
    setPending(null);
    setNote('Undone. Nothing was sent.');
  };

  const testToMe = () => {
    const me = dir.all.find((r) => r.userId === user.id);
    if (!me || !request) return;
    const res = send({ ...request, id: `test-${user.id}-${Date.now()}`, senderId: 'system', kind: 'essential', essential: 'requested', audience: { kind: 'people', keys: [me.key] }, subject: channel === 'email' ? `Test: ${subject}` : undefined, body: messageFor({ body: text, kind: 'general', fields, fallback }, me, channel) }, env());
    if (res.ok) {
      const s = readComms();
      write({ ...s, log: record(s.log, res) });
    }
    setNote(res.ok ? `Test sent to ${channel === 'email' ? me.email : me.phone}${settings.testMode ? ' (test mode: recorded only)' : ''}.` : res.error ?? 'Test not sent.');
  };

  const saveList = () => {
    if (!saveName.trim()) return;
    const s = readComms();
    write({ ...s, saved: [{ id: `sa-${Date.now()}`, name: saveName.trim(), filter, ownerId: user.id }, ...s.saved] });
    setNote(`Saved “${saveName.trim()}”. It updates by itself.`);
    setSaveName('');
  };

  const emptyFields = used.filter((f) => !['first_name', 'branch'].includes(f) && !fields[f]?.trim() && !fallback[f]?.trim());
  const emailReady = channel === 'sms' || (subject.trim().length > 0 && blockProblems(blocks).length === 0);
  const canNext = [!!audience && (result?.ok ?? false) && (result?.reached ?? 0) > 0, text.trim().length > 0 && emptyFields.length === 0 && emailReady, !later || !!sendAt, true][step];
  const status = result?.ok ? (result.warnings.some((w) => /approval/.test(w)) ? 'approval' : later ? 'later' : 'now') : 'blocked';

  return (
    <>
      <ol className="flex flex-wrap gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined} className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-[13px] font-bold ${i === step ? 'bg-[#1B2A4E] text-white' : i < step ? 'border border-[#A6CE39] bg-[#F1F8E0] text-[#1B2A4E]' : 'border border-[#D8DDE5] bg-white text-[#8A919A]'}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] ${i === step ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-white/60'}`}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <SCard title="Who">
          <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label="How to choose people">
            {(
              [
                ['list', 'A list'],
                ['build', 'Build a list'],
                ['people', 'Choose people'],
              ] as [WhoMode, string][]
            ).map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${mode === m ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
                {l}
              </button>
            ))}
          </div>
          {mode === 'list' && (
            <div className="max-w-[520px]">
              <Label htmlFor="nm-list">List</Label>
              <select id="nm-list" value={pick} onChange={(e) => setPick(e.target.value)} className={selectClass} data-who-list>
                {options.map((o, i) => (
                  <option key={i} value={String(i)}>
                    {o.label}
                  </option>
                ))}
                {saved.length > 0 && (
                  <optgroup label="Saved lists">
                    {saved.map((s) => (
                      <option key={s.id} value={`saved:${s.id}`}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          )}
          {mode === 'build' && (
            <div className="grid gap-4 md:grid-cols-3" data-who-build>
              <div>
                <Label htmlFor="f-branch">Branch</Label>
                <select id="f-branch" value={filter.branch ?? ''} onChange={(e) => setFilter({ ...filter, branch: (e.target.value || undefined) as BranchId | undefined })} className={selectClass}>
                  <option value="">Any branch you can reach</option>
                  {branchesInReach.map((b) => (
                    <option key={b} value={b}>
                      {scopeName(b)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="f-group">Group</Label>
                <select id="f-group" value={filter.groupId ?? ''} onChange={(e) => setFilter({ ...filter, groupId: e.target.value || undefined })} className={selectClass}>
                  <option value="">Any group</option>
                  {groupsInReach.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} · {scopeName(g.branchId)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="f-cat">Category</Label>
                <select id="f-cat" value={filter.category ?? ''} onChange={(e) => setFilter({ ...filter, category: (e.target.value || undefined) as AudienceFilter['category'] })} className={selectClass}>
                  <option value="">Members and visitors</option>
                  <option value="member">Members</option>
                  <option value="visitor">Visitors</option>
                </select>
              </div>
              <div>
                <Label htmlFor="f-stage">Pathway stage</Label>
                <select id="f-stage" value={filter.stage ?? ''} onChange={(e) => setFilter({ ...filter, stage: e.target.value || undefined })} className={selectClass}>
                  <option value="">Any stage</option>
                  {['First time visitor', ...STAGES.map((s) => s.label)].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="f-status">Activity status</Label>
                <select id="f-status" value={filter.status ?? ''} onChange={(e) => setFilter({ ...filter, status: (e.target.value || undefined) as AudienceFilter['status'] })} className={selectClass}>
                  <option value="">Any status</option>
                  <option>Active</option>
                  <option>At risk</option>
                  <option>Inactive</option>
                </select>
              </div>
              <div>
                <Label htmlFor="f-bday">Birthday</Label>
                <select id="f-bday" value={filter.birthday ?? ''} onChange={(e) => setFilter({ ...filter, birthday: (e.target.value || undefined) as AudienceFilter['birthday'] })} className={selectClass}>
                  <option value="">Any day</option>
                  <option value="today">Today</option>
                  <option value="week">This week</option>
                </select>
              </div>
              <div className="flex flex-wrap items-end gap-2 md:col-span-3">
                <div className="min-w-[220px] flex-1">
                  <Label htmlFor="f-save">Save this list as</Label>
                  <input id="f-save" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder={filterLabel(filter, dir)} className={selectClass} />
                </div>
                <button type="button" disabled={!saveName.trim()} onClick={saveList} className={ghost}>
                  Save list
                </button>
              </div>
            </div>
          )}
          {mode === 'people' && (
            <div className="max-w-[560px]">
              <Label htmlFor="nm-q">Add people</Label>
              <div className="relative">
                <input id="nm-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name" autoComplete="off" className={selectClass} />
                {matches.length > 0 && (
                  <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-[12px] border border-[#D3D8E0] bg-white shadow-lg">
                    {matches.map((r) => (
                      <li key={r.key}>
                        <button
                          type="button"
                          onClick={() => {
                            setChosen([...chosen, r]);
                            setQ('');
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between px-3 text-left text-[13.5px] hover:bg-[#F4F6FA]"
                        >
                          <span className="font-semibold text-[#1B2A4E]">{r.name}</span>
                          <span className="text-[12px] text-[#5C636B]">{r.branchId === 'hq' ? 'HQ Central' : scopeName(r.branchId)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {chosen.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {chosen.map((r) => (
                    <li key={r.key} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E8ECF5] pl-3 pr-1 text-[13px] font-semibold text-[#1B2A4E]">
                      {r.name}
                      <button type="button" aria-label={`Remove ${r.name}`} onClick={() => setChosen(chosen.filter((c) => c.key !== r.key))} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-[14px] bg-[#F4F6FA] p-4">
              <p className="text-[13px] font-bold text-[#5C636B]">Will get the {channel === 'email' ? 'email' : 'SMS'}</p>
              <p className="text-[28px] font-extrabold text-[#1B2A4E]" data-who-count>
                {fmt(result?.reached ?? 0)} people
              </p>
              {audience && <p className="text-[12.5px] text-[#5C636B]">{audience.kind === 'filter' ? filterLabel(audience.filter, dir) : ''}</p>}
            </div>
            <div className="rounded-[14px] bg-[#F4F6FA] p-4">
              <p className="mb-1 text-[13px] font-bold text-[#5C636B]">Left out</p>
              {excluded.length === 0 ? (
                <p className="text-[13px] text-[#5C636B]">Nobody.</p>
              ) : (
                <ul className="space-y-1 text-[13px]" data-who-excluded>
                  {excluded.map(([k, v]) => (
                    <li key={k} className="flex justify-between gap-3">
                      <span>{EXCLUSION_LABEL[k]}</span>
                      <span className="font-bold tabular-nums">{fmt(v)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {result && !result.ok && <div className="mt-4"><Warn tone="red">{result.error}</Warn></div>}
        </SCard>
      )}

      {step === 1 && (
        <SCard title="Message">
          <div className="mb-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Channel">
            {(['sms', 'email'] as const).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={channel === c} onClick={() => setChannel(c)} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${channel === c ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
                {c === 'sms' ? 'SMS' : 'Email'}
              </button>
            ))}
          </div>
          {channel === 'email' && (
            <div className="space-y-4">
              <div className="max-w-[560px]">
                <Label htmlFor="nm-subject">Subject</Label>
                <input id="nm-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={selectClass} />
              </div>
              <EmailEditor blocks={blocks} onChange={setBlocks} />
              <div className="flex flex-wrap gap-1.5">
                {FIELDS.map((f) => (
                  <button key={f} type="button" onClick={() => setBlocks((bs) => { const k = [...bs].reverse().findIndex((b) => b.kind === 'text'); if (k < 0) return [...bs, { ...newBlock('text'), text: `{${f}}` }]; const i = bs.length - 1 - k; return bs.map((b, j) => (j === i ? { ...b, text: `${b.text}${b.text.endsWith(' ') || !b.text ? '' : ' '}{${f}}` } : b)); })} className="inline-flex h-9 items-center rounded-full border border-[#D8DDE5] bg-white px-3 text-[12px] font-bold text-[#2B4373]">
                    {`{${f}}`}
                  </button>
                ))}
              </div>
            </div>
          )}
          {channel === 'sms' && (<>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="nm-tpl">Start from</Label>
              <select
                id="nm-tpl"
                value={templateId}
                onChange={(e) => {
                  setTemplateId(e.target.value);
                  const t = TEMPLATES.find((x) => x.id === e.target.value);
                  if (t) setBody(wordingOf(t, store.automations).body);
                }}
                className={selectClass}
              >
                <option value="">A new message</option>
                {TEMPLATES.filter((t) => t.channel === 'sms').map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4">
            <Label htmlFor="nm-body">Message</Label>
            <textarea id="nm-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-[12px] border border-[#D3D8E0] bg-white p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {FIELDS.map((f) => (
                  <button key={f} type="button" onClick={() => setBody(`${body}${body.endsWith(' ') || !body ? '' : ' '}{${f}}`)} className="inline-flex h-9 items-center rounded-full border border-[#D8DDE5] bg-white px-3 text-[12px] font-bold text-[#2B4373]">
                    {`{${f}}`}
                  </button>
                ))}
              </div>
              <p className="text-[12.5px] text-[#5C636B]" data-sms-parts>
                {fmt(parts.chars)} characters · {parts.parts} SMS {parts.parts === 1 ? 'part' : 'parts'} each
              </p>
            </div>
          </div>
          {parts.unicode && <div className="mt-3"><Warn>A special character or emoji makes each part 70 characters, so the message costs more.</Warn></div>}
          </>)}
          {used.filter((f) => !['first_name', 'branch'].includes(f)).length > 0 && (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {used
                .filter((f) => !['first_name', 'branch'].includes(f))
                .map((f) => (
                  <div key={f} className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor={`fv-${f}`}>{`{${f}}`}</Label>
                      <input id={`fv-${f}`} value={fields[f] ?? ''} onChange={(e) => setFields({ ...fields, [f]: e.target.value })} className={selectClass} />
                    </div>
                    <div>
                      <Label htmlFor={`fb-${f}`}>If empty</Label>
                      <input id={`fb-${f}`} value={fallback[f] ?? ''} onChange={(e) => setFallback({ ...fallback, [f]: e.target.value })} className={selectClass} />
                    </div>
                  </div>
                ))}
            </div>
          )}
          {emptyFields.length > 0 && <div className="mt-3"><Warn>Fill in {emptyFields.map((f) => `{${f}}`).join(', ')} or give a fallback.</Warn></div>}
          <p className="mt-3 text-[12.5px] text-[#5C636B]">{channel === 'email' ? 'General emails end with a visible unsubscribe link that works at once. A plain text version is sent too.' : 'General SMS end with a short opt out link.'} Never include prayer, health or giving details.</p>
        </SCard>
      )}

      {step === 2 && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
          <SCard title="Preview">
            {channel === 'email' ? (
              <EmailPreview subject={subject} blocks={blocks} from={settings.fromName?.(audience?.kind === 'branch' ? audience.branchId : undefined) ?? 'Gracefields Chapel'} replyTo={settings.replyTo ?? ''} person={sample} fields={fields} fallback={fallback} general />
            ) : (
            <div className="rounded-[24px] border-4 border-[#1B2A4E] bg-[#F4F6FA] p-4">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#5C636B]">
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" /> {settings.senderId?.() ?? 'Gracefields'}
              </p>
              <p className="mt-2 whitespace-pre-wrap rounded-[16px] rounded-tl-none bg-white p-3 text-[13.5px] text-[#1B2A4E]" data-sms-preview>
                {sample ? messageFor({ body, kind: 'general', fields, fallback }, sample, 'sms') : body}
              </p>
            </div>
            )}
            <p className="mt-2 text-[12.5px] text-[#5C636B]">As {sample?.firstName ?? 'a sample person'} will see it.</p>
            <button type="button" onClick={testToMe} className={`${ghost} mt-3 w-full`}>
              Send a test to myself
            </button>
          </SCard>
          <SCard title="Check">
            <dl className="grid gap-3 text-[14px] sm:grid-cols-2" data-check>
              <div>
                <dt className="text-[12.5px] font-bold text-[#5C636B]">People</dt>
                <dd className="font-bold text-[#1B2A4E]">{fmt(result?.reached ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-bold text-[#5C636B]">SMS credits</dt>
                <dd className="font-bold text-[#1B2A4E]">{fmt(result?.campaign?.credits ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-bold text-[#5C636B]">Cost</dt>
                <dd className="font-bold text-[#1B2A4E]">{ghs(result?.campaign?.costGhs ?? 0)}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-bold text-[#5C636B]">Credit left</dt>
                <dd className="font-bold text-[#1B2A4E]">{fmt(creditLeft(store))}</dd>
              </div>
            </dl>
            <fieldset className="mt-5">
              <legend className="mb-1.5 text-[13px] font-bold text-[#363F48]">When</legend>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" aria-pressed={!later} onClick={() => setLater(false)} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${!later ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
                  Now
                </button>
                <button type="button" aria-pressed={later} onClick={() => setLater(true)} className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-bold ${later ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
                  Later
                </button>
                {later && <input type="datetime-local" aria-label="Send at (Accra time)" value={sendAt} onChange={(e) => setSendAt(e.target.value)} className={`${selectClass} w-auto`} />}
              </div>
            </fieldset>
            <div className="mt-4 space-y-2">
              {result && !result.ok && <Warn tone="red">{result.error}</Warn>}
              {result?.warnings.map((w) => <Warn key={w}>{w}</Warn>)}
              {settings.testMode && <p className="text-[12.5px] font-semibold text-[#3E5A0E]">Test mode: nothing really goes out and no credit is used.</p>}
            </div>
          </SCard>
        </div>
      )}

      {step === 3 && (
        <SCard title="Send">
          <p className="text-[15px] text-[#1B2A4E]">
            {channel === 'email' ? 'Email' : 'SMS'} to <strong>{fmt(result?.reached ?? 0)} people</strong>
            {channel === 'sms' ? ` · ${fmt(result?.campaign?.credits ?? 0)} credits · ${ghs(result?.campaign?.costGhs ?? 0)}` : ''}
            {later && sendAtIso ? ` · ${when(sendAtIso)}` : ''}
          </p>
          {status === 'approval' && <p className="mt-2 text-[13.5px] text-[#5C636B]">It goes to {result?.campaign?.approval?.steps.filter((s) => !s.skipped).map((s) => `${s.position}${s.people.length ? ` (${s.people.join(', ')})` : ''}`).join(', then ')} for approval first.</p>}
          {result && !result.ok && <div className="mt-3"><Warn tone="red">{result.error}</Warn></div>}
          {pending && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-[#1B2A4E] px-4 py-3 text-white" role="status" data-undo>
              <span className="text-[14px] font-semibold">Sending in {pending.left} seconds</span>
              <button type="button" onClick={undo} className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[13.5px] font-bold text-[#1B2A4E]">
                Undo
              </button>
            </div>
          )}
        </SCard>
      )}

      {note && (
        <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">
          {note}
        </p>
      )}

      {!pending && (
        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" onClick={() => setStep(Math.max(0, step - 1))} className={ghost} style={{ visibility: step ? 'visible' : 'hidden' }}>
            Back
          </button>
          {step < 3 ? (
            <button type="button" disabled={!canNext} onClick={() => setStep(step + 1)} className={primary}>
              Next
            </button>
          ) : (
            <button type="button" disabled={status === 'blocked'} onClick={startSend} className={primary} data-send>
              {status === 'approval' ? 'Send for approval' : status === 'later' ? 'Schedule' : 'Send'}
            </button>
          )}
        </div>
      )}
    </>
  );
}

const STATUS_TONE: Record<string, string> = { Sent: 'bg-[#E6F4EA] text-[#2F7D4F]', Waiting: 'bg-[#E8ECF5] text-[#2B4373]', Scheduled: 'bg-[#E8ECF5] text-[#2B4373]', 'Needs approval': 'bg-[#FFF6E5] text-[#8A5A00]', Rejected: 'bg-[#FDECEA] text-[#A23B2C]', Cancelled: 'bg-[#ECEEF2] text-[#363F48]' };
const Pill = ({ s }: { s: string }) => <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold ${STATUS_TONE[s] ?? 'bg-[#ECEEF2] text-[#363F48]'}`}>{s}</span>;

function CampaignCard({ c, children }: { c: Campaign; children?: React.ReactNode }) {
  const { store } = useComms();
  const ds = store.log.deliveries.filter((d) => d.campaignId === c.id);
  const count = (s: string) => ds.filter((d) => d.status === s).length;
  return (
    <SCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold text-[#1B2A4E]">{c.audienceLabel}</p>
          <p className="text-[12.5px] text-[#5C636B]">
            {c.senderName} · {when(c.createdAt)} · {c.channels.map((x) => CHANNEL_LABEL[x]).join(', ')}
          </p>
        </div>
        <span className="flex flex-wrap gap-1">
          <Pill s={c.status} />
          {c.test && <span className="inline-flex rounded-full bg-[#F1F8E0] px-2.5 py-0.5 text-[12px] font-bold text-[#3E5A0E]">Test</span>}
        </span>
      </div>
      <p className="mt-3 whitespace-pre-wrap rounded-[12px] bg-[#F4F6FA] p-3 text-[13.5px] text-[#363F48]">{fillFields(c.body, c.fields ?? {}, c.fallback)}</p>
      <p className="mt-3 text-[13px] text-[#363F48]">
        {fmt(c.recipients)} people · {count('Sent')} sent · {count('Failed')} failed{count('Waiting') ? ` · ${count('Waiting')} waiting for quiet hours to end` : ''}
        {c.sendAt ? ` · goes ${when(c.sendAt)}` : ''}
        {c.channels.includes('sms') ? ` · ${fmt(c.credits)} credits · ${ghs(c.costGhs)}` : ''}
      </p>
      {c.channels.includes('email') && <EmailResults c={c} />}
      {children}
    </SCard>
  );
}

/** M5: email results. Opens are an estimate: many mail apps block the tracking image. */
function EmailResults({ c }: { c: Campaign }) {
  const { store } = useComms();
  const ds = store.log.deliveries.filter((d) => d.campaignId === c.id && d.channel === 'email');
  const sent = ds.filter((d) => d.status === 'Sent');
  const h = (k: string) => [...k].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) / 4294967296;
  const opened = sent.filter((d) => h(d.key) < 0.46).length;
  const clicked = c.blocks?.some((b) => b.kind === 'button') ? sent.filter((d) => h(d.key) < 0.14).length : 0;
  const keys = new Set(ds.map((d) => d.recipientKey));
  const unsub = store.optOuts.filter((o) => o.channel === 'email' && o.how === 'Email unsubscribe' && o.at >= c.createdAt && keys.has(o.key)).length;
  const failed = ds.filter((d) => d.status === 'Failed');
  const reasons = [...new Set(failed.map((d) => d.error).filter(Boolean))];
  return (
    <dl className="mt-3 grid grid-cols-3 gap-2 rounded-[12px] bg-[#F4F6FA] p-3 text-[12.5px] sm:grid-cols-6" data-email-results>
      {([
        ['Sent', ds.length],
        ['Delivered', sent.length],
        ['Failed', failed.length],
        ['Opened (Estimate)', opened],
        ['Clicked', clicked],
        ['Unsubscribed', unsub],
      ] as [string, number][]).map(([l, v]) => (
        <div key={l}>
          <dt className="font-bold text-[#5C636B]">{l}</dt>
          <dd className="text-[16px] font-extrabold text-[#1B2A4E]">{fmt(v)}</dd>
        </div>
      ))}
      {reasons.length > 0 && <p className="col-span-full text-[12px] text-[#A23B2C]">Failed: {reasons.join(', ')}. Fix them in History, Failed.</p>}
    </dl>
  );
}

const mineOrWide = (c: Campaign, user: DemoUser) => c.senderId === user.id || user.assignments.some((a) => isLive(a) && (a.roleId === 'general-overseer' || a.roleId === 'head-admin'));

export function SentPage() {
  const { store, user } = useComms();
  const list = store.log.campaigns.filter((c) => mineOrWide(c, user) && ['Sent', 'Waiting', 'Rejected', 'Cancelled'].includes(c.status));
  if (!list.length) return <SCard title="Sent"><p className="text-[14px] text-[#5C636B]">Nothing sent yet.</p></SCard>;
  return (
    <div className="space-y-6" data-sent>
      {list.map((c) => (
        <CampaignCard key={c.id} c={c} />
      ))}
    </div>
  );
}

export function ScheduledPage() {
  const { store, user, write } = useComms();
  const [msg, setMsg] = useState<string | null>(null);
  const list = store.log.campaigns.filter((c) => mineOrWide(c, user) && c.status === 'Scheduled');
  return (
    <div className="space-y-6" data-scheduled>
      {msg && <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">{msg}</p>}
      {!list.length && <SCard title="Scheduled"><p className="text-[14px] text-[#5C636B]">Nothing scheduled.</p></SCard>}
      {list.map((c) => (
        <CampaignCard key={c.id} c={c}>
          {c.senderId === user.id && (
            <button
              type="button"
              onClick={() => {
                const out = cancel(readComms().log, c.id, user);
                if (out.ok) write({ ...readComms(), log: out.log });
                setMsg(out.ok ? 'Cancelled. Nothing was sent.' : out.error);
              }}
              className={`${ghost} mt-3`}
            >
              Cancel
            </button>
          )}
        </CampaignCard>
      ))}
    </div>
  );
}

export function ApprovalPage() {
  const { store, user, write, env } = useComms();
  const [reason, setReason] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const list = store.log.campaigns.filter((c) => c.status === 'Needs approval' && (c.senderId === user.id || canDecide(c, user) || mineOrWide(c, user)));
  const act = (c: Campaign, d: 'Approved' | 'Rejected') => {
    const out = decide(readComms().log, c.id, user, d, env(), reason[c.id]);
    if (out.ok) write({ ...readComms(), log: out.log });
    setMsg(out.ok ? (d === 'Approved' ? 'Approved.' : 'Rejected. The sender is told why.') : out.error);
  };
  return (
    <div className="space-y-6" data-approvals>
      {msg && <p role="status" className="text-[13.5px] font-semibold text-[#2B4373]">{msg}</p>}
      {!list.length && <SCard title="Needs approval"><p className="text-[14px] text-[#5C636B]">Nothing is waiting.</p></SCard>}
      {list.map((c) => (
        <CampaignCard key={c.id} c={c}>
          <ol className="mt-3 space-y-1 text-[13px]">
            {c.approval?.steps.map((s, i) => (
              <li key={i} className={s.skipped ? 'text-[#8A919A]' : i === c.approval!.at ? 'font-bold text-[#1B2A4E]' : 'text-[#363F48]'}>
                {i + 1}. {s.position}
                {s.people.length ? `: ${s.people.join(', ')}` : ''}
                {s.skipped ? ` · ${s.skipped}` : i < c.approval!.at ? ' · approved' : i === c.approval!.at ? ' · waiting' : ''}
              </li>
            ))}
          </ol>
          {canDecide(c, user) && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="min-w-[220px] flex-1">
                <Label htmlFor={`why-${c.id}`}>Reason, if rejecting</Label>
                <input id={`why-${c.id}`} value={reason[c.id] ?? ''} onChange={(e) => setReason({ ...reason, [c.id]: e.target.value })} className={selectClass} />
              </div>
              <button type="button" onClick={() => act(c, 'Rejected')} className={ghost}>
                Reject
              </button>
              <button type="button" onClick={() => act(c, 'Approved')} className={primary}>
                Approve
              </button>
            </div>
          )}
          {c.senderId === user.id && <p className="mt-3 text-[12.5px] text-[#5C636B]">You sent this. Someone else approves it.</p>}
        </CampaignCard>
      ))}
    </div>
  );
}
