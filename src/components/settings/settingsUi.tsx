import { ComponentType, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  AlertTriangle,
  ArrowDownUp,
  Baby,
  Building2,
  CalendarCheck,
  CalendarClock,
  Check,
  Copy,
  FileLock2,
  GitMerge,
  GitPullRequestArrow,
  HeartHandshake,
  History,
  Languages,
  Layers,
  LayoutGrid,
  Lock,
  MessageSquare,
  Network,
  Palette,
  PhoneCall,
  Plug,
  RotateCcw,
  Server,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Target,
  Ticket,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  Plus,
  X,
  QrCode,
  FileText,
  Home,
  GraduationCap,
  Flame,
  Award,
  Sprout,
  ClipboardCheck,
  ScanLine,
  Hash,
  MapPin,
  HandHeart,
  Briefcase,
  ListOrdered,
  CalendarRange,
  Columns3,
  BookOpen,
  ClipboardList,
  Banknote,
  ListPlus,
  BedDouble,
  Flag,
  Megaphone,
  UserCheck,
  EyeOff,
  Sheet,
  Coins,
  Receipt,
  FileCheck,
  HandCoins,
  ClipboardPen,
  Scale,
  ArrowLeftRight,
  Send,
  Cake,
  BellRing,
} from 'lucide-react';
import { Modal } from '../ui';
import { ActivitySimulation } from './ActivitySimulation';
import { activityRule, draftedActivityRule } from '../../settings/processes';
import { useUnsaved } from './unsaved';
import { useSettings } from '../../context/SettingsContext';
import { BRANCH_IDS, getBranch, scopeName } from '../../settings/branches';
import { BUILD_PHASE, SETTING_MAP } from '../../settings/registry';
import { can, getSetting, isOpenToBranches, scopeAllowed } from '../../settings/resolver';
import { ConflictError, formatValue, inheritanceSplit, rawAt, ValidationError } from '../../settings/store';
import { BranchId, Draft, ScopeId, SettingDef, SettingValue } from '../../settings/types';
import { bandProblems, formatMemberNo, memberNoProblems } from '../../settings/modules';

/* ---------------- icons ---------------- */

export const SETTINGS_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  LayoutGrid, Building2, Copy, ShieldCheck, UserCog, Network, GitPullRequestArrow, GitMerge, PhoneCall, Activity, Users, CalendarCheck, Layers,
  CalendarClock, HeartHandshake, Wallet, MessageSquare, Smartphone, Palette, Languages, Target, Plug, Lock, FileLock2, ArrowDownUp, History,
  UserPlus, Baby, Ticket, Stethoscope, Server,
  QrCode, FileText, Home, GraduationCap, Flame, Award, Sprout, ClipboardCheck, ScanLine, Hash, MapPin, HandHeart, Briefcase, ListOrdered, CalendarRange, Columns3, BookOpen, ClipboardList, Banknote, ListPlus, BedDouble, Flag, Megaphone, UserCheck, EyeOff, Sheet, Coins, Receipt, FileCheck, HandCoins, ClipboardPen, Scale, ArrowLeftRight, Send, Cake, BellRing,
};

export function SettingsIcon({ name, className = 'h-4 w-4' }: { name: string; className?: string }) {
  const Icon = SETTINGS_ICONS[name] ?? LayoutGrid;
  return <Icon className={className} />;
}

/* ---------------- buttons ---------------- */

export const btnPrimary = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-50';
export const btnDark = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373] disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#D3D8E0] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:cursor-not-allowed disabled:opacity-50';

/* ---------------- cards and chips ---------------- */

export function SCard({ title, action, children, className = '', id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`min-w-0 rounded-2xl border border-[#D3D8E0] bg-white p-6 ${className}`}>
      {title && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Muted chip for things that exist but cannot be used yet. Build phases are never shown to church users. */
export function SoonChip({ label = 'Soon', title }: { label?: string; title?: string }) {
  return (
    <span title={title} className="inline-flex h-6 items-center rounded-full bg-[#ECEEF2] px-2.5 text-[11px] font-bold text-[#5C636B] ring-1 ring-[#D8DDE5]">
      {label}
    </span>
  );
}

/** Inheritance state as text plus icon, never colour alone. */
export function StateChip({ source }: { source: 'inherited' | 'customised' | 'locked' | 'church' }) {
  if (source === 'customised') return <span className="inline-flex items-center gap-1 h-6 rounded-full bg-[#F1F8E0] px-2.5 text-[11px] font-bold text-[#1B2A4E] ring-1 ring-[#A6CE39]"><Check className="h-3 w-3" />Customised</span>;
  if (source === 'locked') return <span className="inline-flex items-center gap-1 h-6 rounded-full bg-[#E8ECF5] px-2.5 text-[11px] font-bold text-[#1B2A4E] ring-1 ring-[#C9D2E6]"><Lock className="h-3 w-3" />Set by HQ</span>;
  if (source === 'inherited') return <span className="inline-flex items-center h-6 rounded-full bg-[#F2F4F8] px-2.5 text-[11px] font-semibold text-[#5C636B] ring-1 ring-[#D8DDE5]">From church</span>;
  return null;
}

export function UsedInLine({ def }: { def: SettingDef }) {
  return (
    <p className="mt-2 text-[12px] leading-relaxed text-[#5C636B] first:mt-0">
      Used in{' '}
      {def.usedIn.map((u, i) => (
        <span key={u.path + u.label}>
          {i > 0 && ', '}
          <Link to={u.path} className="font-semibold text-[#2B4373] underline-offset-2 hover:underline">
            {u.label}
          </Link>
        </span>
      ))}
    </p>
  );
}

/* ---------------- scope switcher ---------------- */

export function ScopeSwitcher({ value, options, onChange }: { value: ScopeId; options: ScopeId[]; onChange: (s: ScopeId) => void }) {
  if (options.length <= 1) {
    return (
      <p className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-[#D3D8E0] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E]">
        <Building2 className="h-4 w-4 text-[#2B4373]" />
        {scopeName(value)}
      </p>
    );
  }
  return (
    <label className="inline-flex items-center gap-3">
      <span className="text-[13px] font-semibold text-[#5C636B]">Showing</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as ScopeId)}
        className="h-11 min-w-[220px] rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-semibold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
        aria-label="Settings scope"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {scopeName(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ---------------- controls ---------------- */

export const controlBase = 'h-11 rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] font-medium text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39] disabled:cursor-not-allowed disabled:bg-[#F4F6FA] disabled:text-[#5C636B]';

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-11 items-center gap-3 rounded-[12px] px-1 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${checked ? 'text-[#1B2A4E]' : 'text-[#5C636B]'}`}
    >
      <span className={`relative h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ${checked ? 'bg-[#1B2A4E]' : 'bg-[#CBD4E4]'}`}>
        <span className={`block h-6 w-6 rounded-full transition-transform ${checked ? 'translate-x-5 bg-[#A6CE39]' : 'translate-x-0 bg-white shadow-sm'}`} />
      </span>
      {checked ? 'On' : 'Off'}
    </button>
  );
}

/** Items as removable chips plus an add box. Removing only drops it from new choices; past records keep their value. */
function ListControl({ def, items, onChange, disabled, id }: { def: SettingDef; items: string[]; onChange: (v: SettingValue) => void; disabled: boolean; id: string }) {
  const [draft, setDraft] = useState('');
  const clean = draft.trim();
  const dupe = items.some((i) => i.toLowerCase() === clean.toLowerCase());
  const add = () => {
    if (!clean || dupe) return;
    onChange([...items, clean]);
    setDraft('');
  };
  return (
    <div className="w-full">
      <ul className="flex flex-wrap gap-2" aria-label={def.label}>
        {items.map((it) => (
          <li key={it} className="inline-flex h-8 items-center gap-1 rounded-full border border-[#D3D8E0] bg-[#F7F8FB] pr-1 pl-3 text-[12.5px] font-semibold text-[#1B2A4E]">
            {it}
            {!disabled && (
              <button type="button" onClick={() => onChange(items.filter((x) => x !== it))} aria-label={`Remove ${it}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#E3E7EE] hover:text-[#1B2A4E]">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!disabled && (
        <div className="mt-2.5 flex gap-2">
          <input
            id={id}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            placeholder="Add an item"
            aria-label={`Add to ${def.label}`}
            className={`${controlBase} h-10 min-w-0 flex-1`}
          />
          <button type="button" onClick={add} disabled={!clean || dupe} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] border border-[#D3D8E0] px-3 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50">
            <Plus className="h-4 w-4" />Add
          </button>
        </div>
      )}
      {dupe && clean && <p className="mt-1.5 text-[12px] font-semibold text-[#A42E27]">{clean} is already in the list.</p>}
    </div>
  );
}

function ValueControl({ def, value, onChange, disabled, id }: { def: SettingDef; value: SettingValue; onChange: (v: SettingValue) => void; disabled: boolean; id: string }) {
  if (def.type === 'boolean') return <Switch checked={value === true} onChange={onChange} label={def.label} disabled={disabled} />;
  if (def.type === 'select') {
    return (
      <select id={id} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${controlBase} w-full`}>
        {(def.options ?? []).map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  }
  if (def.type === 'number') {
    return (
      <span className="inline-flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          value={Number.isNaN(value as number) ? '' : String(value)}
          min={def.min}
          max={def.max}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
          className={`${controlBase} w-32 tabular-nums`}
        />
        {def.unit && <span className="text-[13px] font-semibold text-[#5C636B]">{def.unit}</span>}
      </span>
    );
  }
  if (def.type === 'time') return <input id={id} type="time" value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${controlBase} w-36`} />;
  if (def.type === 'list') return <ListControl def={def} items={value as string[]} onChange={onChange} disabled={disabled} id={id} />;
  return <input id={id} type="text" value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${controlBase} w-full`} />;
}

/* ---------------- one setting row ---------------- */

/** Live previews under a few settings, worked out from the value being edited. */
const PREVIEWS: Record<string, (v: SettingValue) => ReactNode> = {
  'people.memberNoFormat': (v) => {
    const p = memberNoProblems(String(v));
    return p.length ? <span className="font-semibold text-[#A42E27]">{p[0]}</span> : <>Next number in Ahodwo (Main): <strong className="font-mono text-[#1B2A4E]">{formatMemberNo(String(v), 'AH', 2027, 22)}</strong></>;
  },
  'people.ageBands': (v) => {
    const p = bandProblems(v as string[]);
    return p.length ? <span className="font-semibold text-[#A42E27]">{p[0]}</span> : 'Every age is covered.';
  },
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Plain words for who a change reaches, shown before it is saved. */
function effectText(def: SettingDef, scope: ScopeId, next: SettingValue, state: ReturnType<typeof useSettings>['state']): string {
  const nextText = formatValue(next, def);
  if (scope !== 'church') return `${scopeName(scope)} will use ${nextText}. Other branches are not affected.`;
  if (!def.scopes.includes('branch')) return `The whole church will use ${nextText}.`;
  const { customised, inheriting } = inheritanceSplit(state, def.key, BRANCH_IDS);
  const keep = customised.map((b) => `${scopeName(b)} keeps ${formatValue(rawAt(state, def.key, b), def)}`).join('; ');
  return `${inheriting.length} ${inheriting.length === 1 ? 'branch' : 'branches'} that inherit will use ${nextText}.${keep ? ` ${keep}.` : ''}`;
}

export function SettingRow({ def, scope, focused }: { def: SettingDef; scope: ScopeId; focused?: boolean }) {
  const { state, store, user, actor } = useSettings();
  const resolved = getSetting(state, def.key, scope);
  const draft = state.drafts.find((d) => d.key === def.key && d.scope === scope);
  const shown = draft ? (draft.to ?? resolved.churchValue) : resolved.value;
  const [local, setLocal] = useState<SettingValue>(shown);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const id = `set-${def.key.replace(/\./g, '-')}`;

  useEffect(() => setLocal(shown), [JSON.stringify(shown)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!focused || !rowRef.current) return;
    rowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    rowRef.current.querySelector<HTMLElement>('input, select, button[role=switch]')?.focus({ preventScroll: true });
  }, [focused]);

  const editAllowed = can(state, user, 'edit', 'settings', scope).allowed;
  const locked = resolved.source === 'locked' || (scope === 'church' && def.alwaysLocked);
  const notWired = def.wiredIn > BUILD_PHASE;
  const unreleased = def.release !== 'now';
  const readOnly = locked || notWired || unreleased || !editAllowed || !scopeAllowed(def, scope);
  const dirty = !same(local, shown);

  const commit = (to: SettingValue | undefined): boolean => {
    setError(null);
    try {
      const r = store.stage(def.key, scope, to, actor);
      setNotice(r === 'saved' ? 'Saved' : r === 'drafted' ? 'Added to draft. Review changes to publish.' : null);
      window.setTimeout(() => setNotice(null), 3200);
      return true;
    } catch (e) {
      setError(e instanceof ValidationError ? e.message : 'Could not save.');
      return false;
    }
  };

  // Tell the page about unsaved edits so leaving can ask Save, Discard or Stay.
  const { register } = useUnsaved();
  const latest = useRef({ commit, local, shown });
  latest.current = { commit, local, shown };
  useEffect(() => {
    const regId = `${def.key}@${scope}`;
    register(regId, dirty && !readOnly ? { label: def.label, save: () => latest.current.commit(latest.current.local), discard: () => setLocal(latest.current.shown) } : null);
    return () => register(regId, null);
  }, [dirty, readOnly, def.key, def.label, scope, register]);

  const split = scope === 'church' && def.scopes.includes('branch') ? inheritanceSplit(state, def.key, BRANCH_IDS) : null;

  return (
    <div
      ref={rowRef}
      id={`row-${def.key}`}
      className={`@container border-t border-[#D8DDE5] py-5 first:border-t-0 ${focused ? 'gf-focus-ring bg-[#F1F8E0]/60 ring-2 ring-[#A6CE39] ring-inset first:rounded-t-[13px] last:rounded-b-[13px]' : ''}`}
    >
      <div className="grid gap-4 @xl:grid-cols-2 @2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.95fr)] @2xl:gap-6">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-[14px] font-bold text-[#1B2A4E]">
          {def.label}
        </label>
        <p className="mt-1 text-[12.5px] leading-snug text-[#5C636B]">{def.help}</p>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <ValueControl def={def} value={local} onChange={(v) => setLocal(v)} disabled={readOnly} id={id} />
          {!readOnly && dirty && (
            <>
              <button type="button" onClick={() => commit(local)} className="h-11 rounded-[12px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
                {def.risk === 'high' ? 'Save draft' : 'Save'}
              </button>
              <button type="button" onClick={() => setLocal(shown)} className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">
                Cancel
              </button>
            </>
          )}
        </div>

        {PREVIEWS[def.key] && <p className="mt-2 text-[12.5px] text-[#5C636B]">{PREVIEWS[def.key](local)}</p>}
        {!readOnly && dirty && !Number.isNaN(local as number) && (
          <p className="mt-2 rounded-[10px] bg-[#F4F6FA] px-3 py-2 text-[12.5px] text-[#1B2A4E]" role="status">
            {effectText(def, scope, local, state)}
          </p>
        )}
        {draft && !dirty && (
          <p className="mt-2 text-[12.5px] font-semibold text-[#945B12]">
            Draft: {formatValue(draft.from ?? resolved.churchValue, def)} → {draft.to === undefined ? 'church default' : formatValue(draft.to, def)}. Not live until published.{' '}
            <button type="button" className="font-bold text-[#2B4373] underline" onClick={() => store.discard([draft.id])}>
              Discard
            </button>
          </p>
        )}
        {error && (
          <p className="mt-2 rounded-[10px] bg-[#E5534B]/10 px-3 py-2 text-[12.5px] font-semibold text-[#A42E27]" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="mt-2 text-[12.5px] font-semibold text-[#246E4C]" role="status">{notice}</p>}

        {scope !== 'church' && resolved.source === 'inherited' && <p className="mt-2 text-[12px] text-[#8A919A]">From church: {formatValue(resolved.churchValue, def)}</p>}
        {scope !== 'church' && resolved.source === 'customised' && !readOnly && (
          <button type="button" onClick={() => commit(undefined)} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-[#2B4373] hover:underline">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to church ({formatValue(resolved.churchValue, def)})
          </button>
        )}
        {split && split.customised.length > 0 && (
          <p className="mt-2 text-[12px] text-[#5C636B]">
            Customised in {split.customised.map((b) => `${scopeName(b)} (${formatValue(rawAt(state, def.key, b), def)})`).join(', ')}. {split.inheriting.length} branches inherit.
          </p>
        )}
      </div>

      {/* Status pills, branch rule and where it is used, kept together on the right */}
      <div className="min-w-0 rounded-[12px] border border-[#D8DDE5] bg-[#F7F8FB] p-3 @xl:col-span-2 @2xl:col-span-1">
        {(() => {
          const pills = [
            scope !== 'church' && <StateChip key="s" source={resolved.source} />,
            scope === 'church' && def.alwaysLocked && <StateChip key="l" source="locked" />,
            def.risk === 'high' && <span key="r" className="inline-flex h-6 items-center rounded-full bg-[#FFF4E5] px-2.5 text-[11px] font-bold text-[#945B12] ring-1 ring-[#F0D3A8]">Review before publish</span>,
            def.toConfirm && <span key="c" className="inline-flex h-6 items-center rounded-full bg-[#E8ECF5] px-2.5 text-[11px] font-bold text-[#2B4373] ring-1 ring-[#C9D2E6]">To confirm</span>,
            notWired && <SoonChip key="w" label="Not active yet" title="Read only until the screens that use it are connected." />,
            unreleased && <SoonChip key="u" />,
          ].filter(Boolean);
          return pills.length > 0 && <div className="mb-2.5 flex flex-wrap gap-1.5">{pills}</div>;
        })()}
        {scope === 'church' && def.scopes.includes('branch') && !def.alwaysLocked && (
          <OpenToBranchesToggle def={def} disabled={!editAllowed || notWired} />
        )}
        <UsedInLine def={def} />
      </div>
      </div>
    </div>
  );
}

function OpenToBranchesToggle({ def, disabled }: { def: SettingDef; disabled: boolean }) {
  const { state, store, actor } = useSettings();
  const open = isOpenToBranches(state, def);
  return (
    <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1B2A4E]">
      <input type="checkbox" className="gf-checkbox" checked={open} disabled={disabled} onChange={(e) => store.setOpen(def.key, e.target.checked, actor)} />
      Allow branches to change
    </label>
  );
}

/* ---------------- review and publish ---------------- */

export function ReviewChangesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [date, setDate] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<{ draft: Draft; current: SettingValue | undefined }[]>([]);
  const drafts = state.drafts;
  const activityDrafts = drafts.some((d) => d.key.startsWith('activity.'));
  const [simChecked, setSimChecked] = useState(false);

  const rows = useMemo(
    () =>
      drafts.map((d) => {
        const def = SETTING_MAP[d.key];
        const affected: BranchId[] = d.scope === 'church' ? (def.scopes.includes('branch') ? inheritanceSplit(state, d.key, BRANCH_IDS).inheriting as BranchId[] : [...BRANCH_IDS]) : d.scope === 'hq' ? [] : [d.scope];
        const people = affected.reduce((n, b) => n + getBranch(b).members, 0);
        return { d, def, affected, people };
      }),
    [drafts, state],
  );

  const totalPeople = new Set(rows.flatMap((r) => r.affected)).size;
  const peopleCount = [...new Set(rows.flatMap((r) => r.affected))].reduce((n, b) => n + getBranch(b).members, 0);

  const publish = () => {
    setProblems([]);
    setConflicts([]);
    try {
      const effectiveAt = when === 'later' && date ? new Date(`${date}T00:00:00`).toISOString() : undefined;
      store.publish({ draftIds: drafts.map((d) => d.id), reason, actor, effectiveAt, simulated: simChecked });
      setSimChecked(false);
      setReason('');
      onClose();
    } catch (e) {
      if (e instanceof ConflictError) setConflicts(e.conflicts);
      else if (e instanceof ValidationError) setProblems(e.problems);
      else setProblems(['Could not publish.']);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Review changes" description="Nothing changes until you publish." size="lg" eyebrow="Settings">
      {drafts.length === 0 ? (
        <p className="text-[14px] text-[#5C636B]">No draft changes.</p>
      ) : (
        <div className="space-y-5">
          <ul className="space-y-3">
            {rows.map(({ d, def, affected, people }) => (
              <li key={d.id} className="rounded-[14px] border border-[#D3D8E0] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-bold text-[#1B2A4E]">{def.label}</p>
                    <p className="text-[12px] text-[#5C636B]">{scopeName(d.scope)}</p>
                  </div>
                  <button type="button" onClick={() => store.discard([d.id])} className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373] hover:underline">
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
                <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                  <div>
                    <dt className="text-[11.5px] font-bold text-[#8A919A]">Old value</dt>
                    <dd className="font-semibold text-[#5C636B] line-through decoration-[#C3CCD9]">{formatValue(d.from ?? getSetting(state, d.key, 'church').churchValue, def)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] font-bold text-[#8A919A]">New value</dt>
                    <dd className="font-bold text-[#1B2A4E]">{d.to === undefined ? `Church default (${formatValue(getSetting(state, d.key, 'church').value, def)})` : formatValue(d.to, def)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[11.5px] font-bold text-[#8A919A]">Branches affected</dt>
                    <dd className="text-[#1B2A4E]">
                      {d.scope === 'hq' ? 'HQ Central only' : affected.length === 0 ? 'None (every branch has its own value)' : `${affected.length}: ${affected.map((b) => getBranch(b).name).join(', ')}`}
                      {people > 0 && <span className="text-[#5C636B]"> · about {people.toLocaleString()} people</span>}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-[#5C636B]">
            In total {totalPeople} {totalPeople === 1 ? 'branch' : 'branches'} and about {peopleCount.toLocaleString()} people. Items already in an approval chain finish on the rules they started with.
          </p>

          {activityDrafts && (
            <section className="rounded-[14px] border border-[#D3D8E0] p-4" aria-label="Activity status simulation">
              <h3 className="mb-3 text-[14px] font-bold text-[#1B2A4E]">Who changes status</h3>
              <ActivitySimulation current={activityRule(state)} proposed={draftedActivityRule(state)} />
              <label className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
                <input type="checkbox" className="gf-checkbox" checked={simChecked} onChange={(e) => setSimChecked(e.target.checked)} />
                I have checked who changes status in each branch
              </label>
            </section>
          )}

          <fieldset>
            <legend className="text-[13px] font-bold text-[#1B2A4E]">Effective</legend>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-[13px] font-semibold"><input type="radio" name="when" checked={when === 'now'} onChange={() => setWhen('now')} />Now</label>
              <label className="inline-flex items-center gap-2 text-[13px] font-semibold"><input type="radio" name="when" checked={when === 'later'} onChange={() => setWhen('later')} />On a date</label>
              {when === 'later' && <input type="date" aria-label="Effective date" value={date} onChange={(e) => setDate(e.target.value)} className={`${controlBase} w-44`} />}
            </div>
          </fieldset>

          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Reason (required)</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="mt-2 w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" placeholder="Why is this changing?" />
          </label>

          {problems.length > 0 && (
            <div className="rounded-[12px] bg-[#E5534B]/10 p-3 text-[13px] font-semibold text-[#A42E27]" role="alert">
              <p className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4" />Cannot publish yet</p>
              <ul className="mt-1 list-disc pl-6">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          {conflicts.length > 0 && (
            <div className="rounded-[12px] bg-[#FFF4E5] p-3 text-[13px] text-[#6B4410]" role="alert">
              <p className="font-bold">Someone published a newer value while you were editing.</p>
              <ul className="mt-2 space-y-2">
                {conflicts.map(({ draft, current }) => (
                  <li key={draft.id}>
                    {SETTING_MAP[draft.key].label} ({scopeName(draft.scope)}) is now <strong>{formatValue(current, SETTING_MAP[draft.key])}</strong>.{' '}
                    <button type="button" className="font-bold underline" onClick={() => { store.discard([draft.id]); setConflicts((c) => c.filter((x) => x.draft.id !== draft.id)); }}>Use the newer value</button>{' '}
                    or{' '}
                    <button type="button" className="font-bold underline" onClick={() => { store.discard([draft.id]); store.stage(draft.key, draft.scope, draft.to, actor); setConflicts((c) => c.filter((x) => x.draft.id !== draft.id)); }}>keep mine on top of it</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => { store.discard(); onClose(); }} className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">Discard all</button>
            <button type="button" onClick={onClose} className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">Keep editing</button>
            <button type="button" onClick={publish} disabled={!reason.trim() || (when === 'later' && !date) || (activityDrafts && !simChecked)} className="h-11 rounded-[12px] bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-50">
              {when === 'later' ? 'Schedule' : 'Publish'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- in-page side lists (roles, approval chains) ---------------- */

export interface SideListItem {
  id: string;
  label: string;
  /** Small count chip on the right. */
  count?: number;
  countLabel?: string;
}

/**
 * A left-hand list split into groups that open and close. The group holding the selected
 * item always starts open. Each item is its own bordered tile.
 */
export function SideList({ label, groups, selected, onSelect }: { label: string; groups: { title: string; items: SideListItem[] }[]; selected: string; onSelect: (id: string) => void }) {
  const [closed, setClosed] = useState<string[]>(() => groups.filter((g) => !g.items.some((i) => i.id === selected)).map((g) => g.title));
  const toggle = (t: string) => setClosed((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]));
  return (
    <nav aria-label={label} className="gf-scroll sticky top-4 hidden max-h-[calc(100dvh-2rem)] self-start overflow-y-auto overscroll-contain rounded-2xl border border-[#D3D8E0] bg-white p-2.5 lg:block">
      {groups.map((g) => {
        const open = !closed.includes(g.title);
        const id = `side-${label.replace(/\W/g, '')}-${g.title.replace(/\W/g, '')}`;
        return (
          <div key={g.title} className="mb-2 last:mb-0">
            <button type="button" onClick={() => toggle(g.title)} aria-expanded={open} aria-controls={id} className="flex w-full items-center justify-between gap-2 rounded-[10px] px-2 py-2 text-left text-[11.5px] font-bold text-[#8A919A] hover:bg-[#F4F6FA] hover:text-[#1B2A4E]">
              <span>{g.title} <span className="font-semibold">({g.items.length})</span></span>
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
            </button>
            {open && (
              <ul id={id} className="mt-1 space-y-1.5">
                {g.items.map((i) => {
                  const on = i.id === selected;
                  return (
                    <li key={i.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(i.id)}
                        aria-current={on ? 'true' : undefined}
                        className={`flex w-full items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left text-[13px] transition-colors ${on ? 'border-[#A6CE39] bg-[#F1F8E0] font-bold text-[#1B2A4E]' : 'border-[#D8DDE5] font-semibold text-[#363F48] hover:border-[#C9CFD9] hover:bg-[#F7F8FB]'}`}
                      >
                        <span className="min-w-0">{i.label}</span>
                        {i.count !== undefined && (
                          <span className="shrink-0 rounded-full bg-[#F2F4F8] px-2 text-[11px] font-bold text-[#5C636B]">
                            {i.count}
                            {i.countLabel && <span className="sr-only"> {i.countLabel}</span>}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
