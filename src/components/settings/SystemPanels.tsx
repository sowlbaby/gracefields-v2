import { ChangeEvent, ReactNode, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, KeyRound, Lock, LogOut, Plug, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { btnDark, btnGhost, controlBase, SCard, SoonChip, UsedInLine } from './settingsUi';
import { SETTING_MAP } from '../../settings/registry';
import { useSettings } from '../../context/SettingsContext';
import { useVisitors } from '../../context/VisitorsContext';
import { needsTwoFactor } from '../../settings/issues';
import { roleOf } from '../../settings/access';
import { getSetting } from '../../settings/resolver';
import { ValidationError } from '../../settings/store';
import { currentConsent, DataRequest, DataRequestStatus, Integration, keyProblem, passwordProblem, systemOf } from '../../settings/system';
import { useChurch } from '../../settings/useProcessRules';

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtWhen = (iso: string) => `${fmtDay(iso)}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
const errText = (e: unknown) => (e instanceof ValidationError ? e.problems.join(' ') : e instanceof Error ? e.message : String(e));
const label = 'block text-[12.5px] font-bold text-[#1B2A4E]';
const note = 'text-[12.5px] text-[#5C636B]';

function Feedback({ error, done }: { error?: string; done?: string }) {
  if (error) return <p role="alert" className="text-[12.5px] font-semibold text-[#A42E27]">{error}</p>;
  if (done) return <p role="status" className="text-[12.5px] font-semibold text-[#246E4C]">{done}</p>;
  return null;
}

/** Edits come from people with settings permission for the whole church. */
function useChurchEditor() {
  const { state, user, store, actor } = useSettings();
  const canEdit = user.assignments.some((a) => roleOf(state, a.roleId)?.permissions.settings?.includes('edit') && (a.scope === 'all' || a.scope === undefined));
  return { state, store, actor, canEdit };
}

/* ---------------- colour contrast ---------------- */

const channel = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
/** WCAG contrast ratio, or null when a colour is not a 6 digit hex. */
export function contrast(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/* ---------------- ST12 profile and branding ---------------- */

export function ProfilePanel() {
  const { state, store, actor, canEdit } = useChurchEditor();
  const church = useChurch();
  const [primary, setPrimary] = useState(church.primary);
  const [accent, setAccent] = useState(church.accent);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const whiteOnPrimary = contrast('#FFFFFF', primary);
  const primaryOnAccent = contrast(primary, accent);
  const passes = whiteOnPrimary !== null && whiteOnPrimary >= 4.5 && primaryOnAccent !== null && primaryOnAccent >= 3;
  const dirty = primary !== church.primary || accent !== church.accent;
  const pending = state.drafts.some((d) => d.key.startsWith('church.'));

  const save = (key: string, value: string, msg: string) => {
    try {
      store.stage(key, 'church', value, actor);
      setError('');
      setDone(msg);
    } catch (e) {
      setError(errText(e));
      setDone('');
    }
  };
  const onLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)) return setError('Use a PNG, JPG or SVG file.');
    if (file.size > 200 * 1024) return setError('The logo must be 200 KB or smaller.');
    const reader = new FileReader();
    reader.onload = () => save('church.logo', String(reader.result), 'Logo saved.');
    reader.readAsDataURL(file);
  };
  const saveColours = () => {
    if (!passes) return setError('Pick colours that pass the contrast check first.');
    if (primary !== church.primary) save('church.primary', primary.toUpperCase(), 'Colours saved.');
    if (accent !== church.accent) save('church.accent', accent.toUpperCase(), 'Colours saved.');
  };

  return (
    <SCard title="Branding">
      <div className="grid grid-cols-1 gap-6 @container xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-5">
          <div>
            <p className={label}>Logo</p>
            <div className="mt-2 flex items-center gap-4">
              <LogoBadge size={64} />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!canEdit} onClick={() => fileRef.current?.click()} className={btnGhost}>
                  <Upload className="h-4 w-4" />Upload logo
                </button>
                {church.logo && (
                  <button type="button" disabled={!canEdit} onClick={() => save('church.logo', 'none', 'Logo removed. The short name shows instead.')} className={btnGhost}>
                    Remove
                  </button>
                )}
                {!church.logoWide && (
                  <button type="button" disabled={!canEdit} onClick={() => save('church.logo', 'official', 'The official logo is back.')} className={btnGhost} data-logo-official>
                    Use the official logo
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={onLogo} className="hidden" aria-label="Logo file" />
            </div>
            <p className={`mt-2 ${note}`}>The official Gracefields logo shows by default. Upload a PNG, JPG or SVG up to 200 KB to replace it. Without a logo the short name shows in a badge.</p>
            <UsedInLine def={SETTING_MAP['church.logo']} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {([
              ['Main colour', primary, setPrimary, 'brand-primary'],
              ['Accent colour', accent, setAccent, 'brand-accent'],
            ] as const).map(([name, value, set, id]) => (
              <div key={id}>
                <label htmlFor={id} className={label}>{name}</label>
                <div className="mt-2 flex items-center gap-2">
                  <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => set(e.target.value)} disabled={!canEdit} aria-label={`${name} picker`} className="h-11 w-12 shrink-0 cursor-pointer rounded-[10px] border border-[#D3D8E0] bg-white p-1" />
                  <input id={id} value={value} onChange={(e) => set(e.target.value)} disabled={!canEdit} className={`${controlBase} min-w-0 flex-1 font-mono uppercase`} />
                </div>
              </div>
            ))}
          </div>
          <ul className="space-y-1.5 text-[12.5px]" aria-label="Contrast check">
            <ContrastLine ok={whiteOnPrimary !== null && whiteOnPrimary >= 4.5} text={`White text on the main colour: ${whiteOnPrimary?.toFixed(1) ?? '?'} to 1 (needs 4.5)`} />
            <ContrastLine ok={primaryOnAccent !== null && primaryOnAccent >= 3} text={`Main colour on the accent: ${primaryOnAccent?.toFixed(1) ?? '?'} to 1 (needs 3)`} />
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={saveColours} disabled={!canEdit || !dirty || !passes} className={btnDark}>Save colours</button>
            {dirty && <button type="button" onClick={() => { setPrimary(church.primary); setAccent(church.accent); }} className={btnGhost}>Undo edits</button>}
          </div>
          <Feedback error={error} done={pending ? 'Saved' : done} />
          <p className={note}>Colours apply to report headers, the visitor QR card and the check in screens. The app itself keeps the standard Gracefields theme so text stays readable.</p>
          <UsedInLine def={SETTING_MAP['church.primary']} />
        </div>
        <div>
          <p className={label}>Report header preview</p>
          <ReportHeader primary={primary} accent={accent} title="Weekly finance report" subtitle="Ahodwo (Main) · Week 51, 2026" className="mt-2" />
          <p className={`mt-2 ${note}`}>Printed and exported reports start with this header.</p>
        </div>
      </div>
    </SCard>
  );
}

function ContrastLine({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className={`flex items-center gap-2 font-semibold ${ok ? 'text-[#246E4C]' : 'text-[#A42E27]'}`}>
      {ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
      {ok ? 'Passes' : 'Too low'} · {text}
    </li>
  );
}

/** The church logo, or its short name on the accent colour. */
export function LogoBadge({ size = 40, className = '' }: { size?: number; className?: string }) {
  const church = useChurch();
  // The official logo is a wide wordmark: same height, wider, on a white chip so it reads on navy too.
  if (church.logoWide) return <img src={church.logo!} alt={`${church.name} logo`} height={size} className={`shrink-0 rounded-[12px] bg-white object-contain px-1.5 ${className}`} style={{ height: size, width: 'auto', maxWidth: size * 2.6 }} />;
  if (church.logo) return <img src={church.logo} alt={`${church.name} logo`} width={size} height={size} className={`shrink-0 rounded-[12px] bg-white object-contain ${className}`} style={{ width: size, height: size }} />;
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-[13px] font-extrabold tracking-tight ${className}`} style={{ width: size, height: size, backgroundColor: church.accent, color: church.primary, fontSize: Math.round(size / 3) }}>
      {church.shortName}
    </span>
  );
}

/** Header used at the top of printed and exported reports. */
export function ReportHeader({ title, subtitle, primary, accent, className = '' }: { title: string; subtitle: string; primary?: string; accent?: string; className?: string }) {
  const church = useChurch();
  const p = primary ?? church.primary;
  const a = accent ?? church.accent;
  return (
    <div className={`overflow-hidden rounded-[14px] border border-[#D3D8E0] ${className}`}>
      <div className="flex items-center gap-3 px-5 py-4 text-white" style={{ backgroundColor: p }}>
        {church.logo ? (
          <img src={church.logo} alt="" className={`h-11 rounded-[10px] bg-white object-contain ${church.logoWide ? 'w-auto px-1.5' : 'w-11'}`} />
        ) : (
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] text-[14px] font-extrabold" style={{ backgroundColor: a, color: p }}>{church.shortName}</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-[16px] font-bold">{church.name}</p>
          <p className="truncate text-[12px] opacity-80">{title}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 bg-white px-5 py-2.5 text-[12px] text-[#5C636B]" style={{ borderTop: `3px solid ${a}` }}>
        <span className="truncate">{subtitle}</span>
        <span className="shrink-0">Printed 24 Dec 2026</span>
      </div>
    </div>
  );
}

/* ---------------- ST13 integrations ---------------- */

export function IntegrationsPanel() {
  const { state } = useChurchEditor();
  const list = systemOf(state).integrations;
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {list.map((it) => <IntegrationCard key={it.id} it={it} />)}
    </div>
  );
}

function IntegrationCard({ it }: { it: Integration }) {
  const { store, actor, canEdit } = useChurchEditor();
  const [key, setKey] = useState('');
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState<'idle' | 'key' | 'disconnect'>('idle');
  const [error, setError] = useState('');
  const later = it.release !== 'now';
  const run = (f: () => void) => {
    try {
      f();
      setError('');
      setMode('idle');
      setKey('');
      setReason('');
    } catch (e) {
      setError(errText(e));
    }
  };
  return (
    <SCard
      title={
        <span className="flex items-center gap-2">
          <Plug className="h-4 w-4 text-[#2B4373]" />
          {it.name}
        </span>
      }
      action={later ? <SoonChip label="Later release" /> : <StatusChip ok={it.connected} />}
    >
      <p className={note}>{it.purpose}</p>
      {!later && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
          <div className="rounded-[12px] border border-[#D8DDE5] px-3 py-2.5">
            <dt className="text-[11.5px] font-bold text-[#8A919A]">Key</dt>
            <dd className="mt-0.5 font-mono font-semibold text-[#1B2A4E]">{it.keyHint ? `•••• •••• ${it.keyHint}` : 'None'}</dd>
          </div>
          <div className="rounded-[12px] border border-[#D8DDE5] px-3 py-2.5">
            <dt className="text-[11.5px] font-bold text-[#8A919A]">Last sync</dt>
            <dd className="mt-0.5 font-semibold text-[#1B2A4E]">{it.lastSync ? fmtWhen(it.lastSync) : 'Never'}</dd>
          </div>
        </dl>
      )}
      {it.lastTest && (
        <p role="status" className={`mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold ${it.lastTest.ok ? 'text-[#246E4C]' : 'text-[#A42E27]'}`}>
          {it.lastTest.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {it.lastTest.message}
        </p>
      )}
      {later ? (
        <p className={`mt-4 ${note}`}>Shown so you can plan for it. It cannot be connected in this release.</p>
      ) : mode === 'key' ? (
        <div className="mt-4 space-y-2">
          <label htmlFor={`key-${it.id}`} className={label}>{it.connected ? 'New key' : 'Key'}</label>
          <input id={`key-${it.id}`} type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} className={`${controlBase} w-full font-mono`} placeholder="Paste the key from the provider" />
          <p className={note}>The key is sent to the server once and never shown again. Only its last four characters are kept here.</p>
          {key && keyProblem(key) && <p className="text-[12.5px] font-semibold text-[#945B12]">{keyProblem(key)}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(() => store.connectIntegration(it.id, key, actor))} disabled={!key || !!keyProblem(key)} className={btnDark}>
              <KeyRound className="h-4 w-4" />Save key
            </button>
            <button type="button" onClick={() => setMode('idle')} className={btnGhost}>Cancel</button>
          </div>
        </div>
      ) : mode === 'disconnect' ? (
        <div className="mt-4 space-y-2">
          <label htmlFor={`why-${it.id}`} className={label}>Reason (required)</label>
          <input id={`why-${it.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} w-full`} />
          <p className={note}>{it.id === 'mnotify' ? 'No SMS will go out until a key is added again.' : 'Online services will have no meeting links until a key is added again.'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(() => store.disconnectIntegration(it.id, reason, actor))} disabled={!reason.trim()} className={btnDark}>Disconnect</button>
            <button type="button" onClick={() => setMode('idle')} className={btnGhost}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => run(() => store.testIntegration(it.id))} className={btnGhost}>
            <RefreshCw className="h-4 w-4" />Test connection
          </button>
          <button type="button" onClick={() => setMode('key')} disabled={!canEdit} className={btnGhost}>
            <KeyRound className="h-4 w-4" />{it.connected ? 'Replace key' : 'Add key'}
          </button>
          {it.connected && (
            <button type="button" onClick={() => setMode('disconnect')} disabled={!canEdit} className={btnGhost}>Disconnect</button>
          )}
        </div>
      )}
      <div className="mt-2"><Feedback error={error} /></div>
    </SCard>
  );
}

function StatusChip({ ok }: { ok: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${ok ? 'bg-[#3BA776]/12 text-[#246E4C]' : 'bg-[#E5534B]/12 text-[#A42E27]'}`}>
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
      {ok ? 'Connected' : 'Not connected'}
    </span>
  );
}

/* ---------------- ST13 security ---------------- */

export function SecurityPanel() {
  const { state, store, actor, canEdit } = useChurchEditor();
  const sys = systemOf(state);
  const users = state.access?.users ?? [];
  const twoFactorUsers = users.filter((u) => u.status === 'Active' && needsTwoFactor(u, state));
  return (
    <>
      <SCard title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#2B4373]" />Two factor sign in</span>} action={<span className="inline-flex items-center gap-1 rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11.5px] font-bold text-[#1B2A4E]"><Lock className="h-3.5 w-3.5" />Always on</span>}>
        <p className={note}>Super Admin, General Overseer, Head of Administration, Resident Pastors, Treasurers and anyone who can export enter a code sent to their phone after their password. {twoFactorUsers.length} active users sign in this way.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {twoFactorUsers.slice(0, 12).map((u) => (
            <li key={u.id} className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold ${u.twoFactor ? 'border-[#D3D8E0] bg-[#F7F8FB] text-[#1B2A4E]' : 'border-[#E5534B]/40 bg-[#FDF0EF] text-[#A42E27]'}`}>
              {u.name}
              {!u.twoFactor && <span>· not set up</span>}
            </li>
          ))}
        </ul>
      </SCard>

      <ChangePasswordCard />

      <SCard title="Active devices">
        <p className={note}>Devices signed in now. Signing a device out ends that session straight away.</p>
        <ul className="gf-list mt-3">
          {sys.devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{d.user}</span>
                <span className="block text-[12px] text-[#5C636B]">{d.device} · {d.place} · last active {fmtWhen(d.lastActive)}</span>
              </span>
              <button type="button" disabled={!canEdit} onClick={() => store.signOutDevice(d.id, actor)} className={btnGhost} aria-label={`Sign out ${d.user} on ${d.device}`}>
                <LogOut className="h-4 w-4" />Sign out
              </button>
            </li>
          ))}
          {!sys.devices.length && <li className={`py-3 ${note}`}>No other devices are signed in.</li>}
        </ul>
      </SCard>
    </>
  );
}

export function ChangePasswordCard() {
  return (
    <SCard title="Change my password">
      <ChangePasswordForm />
    </SCard>
  );
}

/** Uses the password rules from Settings > Security. Also opened from the account menu. */
export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const { state } = useSettings();
  const min = Number(getSetting(state, 'security.passwordMin', 'church').value);
  const mix = Boolean(getSetting(state, 'security.passwordMix', 'church').value);
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [done, setDone] = useState('');
  const problem = pw ? passwordProblem(pw, min, mix) : null;
  const mismatch = again && pw !== again ? 'The two passwords are different.' : null;
  return (
    <div>
      <p className={note}>At least {min} characters{mix ? ', with letters and numbers' : ''}.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="pw-new" className={label}>New password</label>
          <input id="pw-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setDone(''); }} className={`${controlBase} mt-1.5 w-full`} />
        </div>
        <div>
          <label htmlFor="pw-again" className={label}>Type it again</label>
          <input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={(e) => { setAgain(e.target.value); setDone(''); }} className={`${controlBase} mt-1.5 w-full`} />
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <Feedback error={problem ?? mismatch ?? undefined} done={done} />
        <button
          type="button"
          disabled={!pw || !!problem || pw !== again}
          onClick={() => {
            setDone('Password changed. Other devices are signed out.');
            setPw('');
            setAgain('');
            onDone?.();
          }}
          className={btnDark}
        >
          Change password
        </button>
      </div>
    </div>
  );
}

/* ---------------- ST13 privacy and data ---------------- */

export function PrivacyPanel() {
  const { state, store, actor, canEdit } = useChurchEditor();
  const sys = systemOf(state);
  const [text, setText] = useState(sys.consent[0].text);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const { tasks } = useVisitors();
  const years = Number(getSetting(state, 'privacy.retentionVisitors', 'church').value);
  const cutoff = useMemo(() => {
    const d = new Date('2026-12-24T12:00:00Z');
    d.setUTCFullYear(d.getUTCFullYear() - years);
    return d.toISOString();
  }, [years]);
  const due = tasks.filter((t) => t.openedAt && t.openedAt < cutoff);
  const oldest = tasks.map((t) => t.openedAt).filter(Boolean).sort()[0];

  const publish = () => {
    try {
      store.publishConsent(text, reason, actor);
      setError('');
      setReason('');
      setDone('Published. New visitor cards and forms show this version.');
    } catch (e) {
      setError(errText(e));
      setDone('');
    }
  };

  return (
    <>
      <SCard title="Consent text" action={<span className="rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11.5px] font-bold text-[#1B2A4E]">Version {sys.consent[0].n}</span>}>
        <p className={note}>Shown next to the consent switch on visitor cards and the person form. Each record keeps the version the person agreed to.</p>
        <label htmlFor="consent-text" className={`mt-3 ${label}`}>Text</label>
        <textarea id="consent-text" value={text} onChange={(e) => setText(e.target.value)} disabled={!canEdit} rows={3} className="mt-1.5 w-full rounded-[12px] border border-[#D3D8E0] px-3 py-2 text-[14px] text-[#1B2A4E] focus:border-[#1B2A4E] focus:outline-none" />
        <label htmlFor="consent-reason" className={`mt-3 ${label}`}>Reason (required)</label>
        <input id="consent-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={!canEdit} className={`${controlBase} mt-1.5 w-full`} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={publish} disabled={!canEdit || text.trim() === sys.consent[0].text} className={btnDark}>Publish new version</button>
          <Feedback error={error} done={done} />
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-[13px] font-bold text-[#2B4373]">Earlier versions ({sys.consent.length - 1})</summary>
          <ol className="gf-list mt-2">
            {sys.consent.slice(1).map((c) => (
              <li key={c.n} className="py-2.5 text-[12.5px]">
                <span className="font-bold text-[#1B2A4E]">Version {c.n}</span> · {fmtDay(c.at)} · {c.by}
                <span className="mt-1 block text-[#5C636B]">{c.text}</span>
              </li>
            ))}
          </ol>
        </details>
      </SCard>

      <SCard title="Retention check">
        <p className={note}>
          Visitor records are kept {years} years. {due.length === 0 ? 'No visitor record is older than that' : `${due.length} visitor records are older than that and are due for removal`}
          {oldest ? `; the oldest open record is from ${fmtDay(oldest)}.` : '.'} The server removes due records each night and logs it.
        </p>
      </SCard>

      <DataRequestsCard requests={sys.requests} />

      <SCard title="Sensitive view log">
        <p className={note}>Every time someone opens a prayer request, a care case, a safeguarding record or named giving. Only the kind, reference and device are kept, never what it says. Nobody can edit this log.</p>
        <ul className="gf-list mt-3">
          {sys.views.slice(0, 12).map((v) => (
            <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[13px]">
              <span><span className="font-bold text-[#1B2A4E]">{v.by}</span> opened {v.what.toLowerCase()} · <span className="text-[#5C636B]">{v.record}</span></span>
              <span className="text-[12px] text-[#8A919A]">{fmtWhen(v.at)}</span>
            </li>
          ))}
        </ul>
      </SCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SCard title="Backups">
          <ReadOnlyFacts rows={[['Last backup', '24 Dec 2026, 02:00'], ['Copies kept', '35 days'], ['Last restore test', '1 Dec 2026, passed']]} />
          <p className={`mt-2 ${note}`}>Run by the hosting team. Read only.</p>
        </SCard>
        <SCard title="Data protection registration">
          <ReadOnlyFacts rows={[['Regulator', 'Data Protection Commission, Ghana'], ['Status', 'Registered'], ['Renewal due', '31 Mar 2027']]} />
          <p className={`mt-2 ${note}`}>Under the Data Protection Act, 2012 (Act 843). Read only.</p>
        </SCard>
      </div>
    </>
  );
}

function ReadOnlyFacts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="gf-list">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
          <dt className="text-[#5C636B]">{k}</dt>
          <dd className="font-semibold text-[#1B2A4E]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function DataRequestsCard({ requests }: { requests: DataRequest[] }) {
  const { store, actor, canEdit } = useChurchEditor();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const today = '2026-12-24';
  const act = (id: string, status: DataRequestStatus) => {
    try {
      store.setDataRequest(id, status, notes[id] ?? '', actor);
      setError('');
    } catch (e) {
      setError(errText(e));
    }
  };
  return (
    <SCard title="Member data requests">
      <p className={note}>Requests to see, correct or delete personal data. The law gives 21 days to answer.</p>
      <ul className="gf-list mt-3">
        {requests.map((r) => {
          const late = r.status === 'Open' && r.due < today;
          return (
            <li key={r.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-bold text-[#1B2A4E]">{r.person} · {r.kind}</span>
                  <span className="block text-[12px] text-[#5C636B]">{r.branch} · received {fmtDay(r.received)} · due {fmtDay(r.due)}{r.note ? ` · ${r.note}` : ''}</span>
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold ${r.status === 'Done' ? 'bg-[#3BA776]/12 text-[#246E4C]' : r.status === 'Refused' ? 'bg-[#E8ECF5] text-[#1B2A4E]' : late ? 'bg-[#E5534B]/12 text-[#A42E27]' : 'bg-[#F0A23B]/15 text-[#945B12]'}`}>
                  {late ? 'Late' : r.status}
                </span>
              </div>
              {r.status === 'Open' && canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <input value={notes[r.id] ?? ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} placeholder="Note (needed to refuse)" aria-label={`Note for ${r.person}`} className={`${controlBase} h-10 min-w-0 flex-1`} />
                  <button type="button" onClick={() => act(r.id, 'Done')} className={btnGhost}>Mark done</button>
                  <button type="button" onClick={() => act(r.id, 'Refused')} className={btnGhost}>Refuse</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Feedback error={error} />
    </SCard>
  );
}

/** The current consent text from Settings > Privacy and data, shown under consent switches. */
export function ConsentNote({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  const { state } = useSettings();
  const c = currentConsent(state);
  return (
    <p className={`text-[11.5px] leading-relaxed ${tone === 'dark' ? 'text-white/70' : 'text-[#5C636B]'} ${className}`}>
      {c.text} <span className="font-semibold">Consent version {c.n}.</span>
    </p>
  );
}

/** Version number saved with a new record, so it shows what the person agreed to. */
export const useConsentVersion = () => currentConsent(useSettings().state).n;

/* ---------------- ST13 import and export ---------------- */

export function ImportExportPanel() {
  const { state, store, actor, canEdit } = useChurchEditor();
  const sys = systemOf(state);
  const [file, setFile] = useState<{ name: string; data: unknown } | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const exporters = (state.access?.roles ?? []).filter((r) => Object.values(r.permissions).some((a) => a?.includes('export')));

  const download = () => {
    const cfg = store.exportConfig();
    const url = URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `gracefields-settings-${cfg.exportedAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    store.logExport('Settings configuration file', Object.keys(cfg.church).length + Object.values(cfg.branch).reduce((n, b) => n + Object.keys(b).length, 0), actor);
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setDone('');
    f.text().then((t) => {
      try {
        setFile({ name: f.name, data: JSON.parse(t) });
        setError('');
      } catch {
        setFile(null);
        setError('This file is not readable. Choose a settings file downloaded from this page.');
      }
    });
  };
  const restore = () => {
    try {
      const v = store.restoreConfig(file?.data, reason, actor);
      setDone(`Restored as version ${v.n} with ${v.changes.length} changed ${v.changes.length === 1 ? 'value' : 'values'}. It can be undone from Change history.`);
      setError('');
      setFile(null);
      setReason('');
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <>
      <SCard title="Settings configuration">
        <p className={note}>Download every setting, branch value and branch lock as one file, or restore from a file. A restore is checked first and becomes a new version.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={download} className={btnGhost}><Download className="h-4 w-4" />Download settings file</button>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={!canEdit} className={btnGhost}><Upload className="h-4 w-4" />Choose a file to restore</button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={pick} className="hidden" aria-label="Settings file" />
        </div>
        {file && (
          <div className="mt-4 space-y-2 rounded-[14px] border border-[#D3D8E0] p-4">
            <p className="text-[13px] font-bold text-[#1B2A4E]">{file.name}</p>
            <label htmlFor="cfg-reason" className={label}>Reason (required)</label>
            <input id="cfg-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} w-full`} />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={restore} disabled={!reason.trim()} className={btnDark}>Restore this file</button>
              <button type="button" onClick={() => setFile(null)} className={btnGhost}>Cancel</button>
            </div>
          </div>
        )}
        <div className="mt-3"><Feedback error={error} done={done} /></div>
      </SCard>

      <SCard title="Import people">
        <p className={note}>The import wizard checks every row, finds duplicates and shows a preview before anything is saved.</p>
        <Link to="/people/import" className={`mt-3 ${btnGhost}`}>Open the import wizard</Link>
      </SCard>

      <SCard title="Who can export">
        <p className={note}>Roles with the export permission. Change it on Roles and access. Everyone here signs in with two factor.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {exporters.map((r) => (
            <li key={r.id}><Link to={`/settings/roles?role=${r.id}`} className="inline-flex h-8 items-center rounded-full border border-[#D3D8E0] bg-[#F7F8FB] px-3 text-[12.5px] font-semibold text-[#1B2A4E] hover:bg-[#EEF1F6]">{r.name}</Link></li>
          ))}
        </ul>
      </SCard>

      <SCard title="Export log">
        <ul className="gf-list">
          {sys.exports.slice(0, 15).map((x) => (
            <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[13px]">
              <span><span className="font-bold text-[#1B2A4E]">{x.by}</span> exported {x.what} · <span className="text-[#5C636B]">{x.rows} rows</span></span>
              <span className="text-[12px] text-[#8A919A]">{fmtWhen(x.at)}</span>
            </li>
          ))}
        </ul>
      </SCard>
    </>
  );
}
