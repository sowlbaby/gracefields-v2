import { useEffect, useMemo, useState } from 'react';
import { Archive, ArrowRight, Lock, Plus, RotateCcw } from 'lucide-react';
import { ActivitySimulation } from './ActivitySimulation';
import { btnGhost, btnPrimary, controlBase, SCard, StateChip, Switch } from './settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { AssimStageId } from '../../data/assimilationData';
import { scopeName } from '../../settings/branches';
import {
  ACTIVITY_KEYS,
  activityKey,
  activityRule,
  ActivityRule,
  conditionCount,
  LOCKED_STAGE,
  OutcomeDef,
  pathwayStages,
  processesOf,
  RULE_SETTINGS,
  sameRule,
} from '../../settings/processes';
import { SETTING_MAP } from '../../settings/registry';
import { can, getSetting } from '../../settings/resolver';
import { ValidationError } from '../../settings/store';
import { ScopeId, SettingValue } from '../../settings/types';

const label = 'text-[12.5px] font-bold text-[#1B2A4E]';
const errorBox = 'rounded-[12px] border border-[#F3C9C5] bg-[#FFF5F4] p-3 text-[13px] font-semibold text-[#A42E27]';

/** Value on screen for a setting: a waiting draft wins over the published value. */
function useShown(keys: string[], scope: ScopeId) {
  const { state } = useSettings();
  return useMemo(() => {
    const out: Record<string, SettingValue> = {};
    keys.forEach((k) => {
      const r = getSetting(state, k, scope);
      const d = state.drafts.find((x) => x.key === k && x.scope === scope);
      out[k] = d ? (d.to ?? r.churchValue) : r.value;
    });
    return out;
  }, [state, keys, scope]);
}

/** Stage several settings at once. Simple ones save; high risk ones become drafts for Review changes. */
function stageAll(store: ReturnType<typeof useSettings>['store'], actor: ReturnType<typeof useSettings>['actor'], scope: ScopeId, changes: [string, SettingValue][]) {
  const results = changes.map(([k, v]) => store.stage(k, scope, v, actor));
  return results.includes('drafted') ? 'Added to draft. Review changes to publish.' : results.includes('saved') ? 'Saved' : '';
}

/* ================= ST8 assimilation pathway ================= */

const OWNERS = ['Akwaaba / Outreach', 'Outreach', 'Sherfields', 'Pastors & Ministers', 'Sherfields / Pastor', 'Church Admin', 'Protons & Assimilation'];

export function PathwayPanel({ scope }: { scope: ScopeId }) {
  const { state, store, actor, user } = useSettings();
  const stages = pathwayStages(state, scope);
  const details = processesOf(state).stages;
  const [selected, setSelected] = useState<AssimStageId>('first');
  const stage = stages.find((s) => s.id === selected)!;
  const d = details[selected];
  const [form, setForm] = useState(d);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setMsg(null), [selected]);
  useEffect(() => setForm(details[selected]), [selected, JSON.stringify(details[selected])]); // eslint-disable-line react-hooks/exhaustive-deps

  const churchEdit = scope === 'church' && can(state, user, 'edit', 'settings', 'church').allowed;
  const locked = selected === LOCKED_STAGE;
  const numberRule = !!RULE_SETTINGS[selected];
  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== d[k]);

  const save = () => {
    try {
      store.saveStage(selected, stage.label, form, reason, actor);
      setReason('');
      setMsg({ ok: true, text: 'Saved. Every branch uses the new details.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.' });
    }
  };

  return (
    <SCard title="Stage chain">
      <p className="mb-4 text-[13px] text-[#5C636B]">
        The stages are the same for every branch. {scope === 'church' ? 'Branches may change the days before stalled only.' : `${scopeName(scope)} may change the days before stalled only; the rest is set for the whole church.`}
      </p>
      <ol className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Pathway stages in order">
        {stages.map((s, i) => {
          const on = s.id === selected;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSelected(s.id)}
                aria-pressed={on}
                className={`flex h-full w-full flex-col rounded-[14px] border p-3 text-left transition-colors ${on ? 'border-[#1B2A4E] bg-[#F4F6FA] ring-1 ring-[#1B2A4E]' : 'border-[#D8DDE5] bg-white hover:border-[#AEB6C3] hover:bg-[#F7F8FB]'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[11.5px] font-bold text-white" style={{ backgroundColor: s.color }}>{i + 1}</span>
                  {s.id === LOCKED_STAGE && <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#E8ECF5] px-2 text-[11px] font-bold text-[#1B2A4E] ring-1 ring-[#C9D2E6]"><Lock className="h-3 w-3" />Gate</span>}
                </span>
                <span className="mt-2 text-[13.5px] font-bold text-[#1B2A4E]">{s.label}</span>
                <span className="mt-0.5 text-[12px] text-[#5C636B]">{s.owner}</span>
                <span className="mt-2 flex-1 text-[12px] text-[#363F48]">{s.completionRule}</span>
                <span className="mt-2 border-t border-[#E6E9EF] pt-2 text-[11.5px] font-semibold text-[#5C636B]">Stalled after {s.stallLimitDays} days</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 rounded-[14px] border border-[#D8DDE5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold text-[#1B2A4E]">{stage.label}</h3>
          {locked && <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5C636B]"><Lock className="h-3.5 w-3.5" />Gate to membership. The rule is locked.</p>}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className={label}>Owner ministry</span>
            <input list="pathway-owners" value={form.owner} disabled={!churchEdit} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={`${controlBase} mt-1.5 w-full`} />
            <datalist id="pathway-owners">{OWNERS.map((o) => <option key={o} value={o} />)}</datalist>
          </label>
          <div>
            <span className={label} id="rule-label">Completion rule</span>
            {numberRule ? (
              <p className="mt-1.5 flex min-h-11 items-center rounded-[12px] border border-dashed border-[#D3D8E0] px-3 text-[13px] text-[#363F48]" aria-labelledby="rule-label">
                {stage.completionRule}. Change the numbers under Completion rules below.
              </p>
            ) : (
              <input aria-labelledby="rule-label" value={form.rule} disabled={!churchEdit || locked} onChange={(e) => setForm({ ...form, rule: e.target.value })} className={`${controlBase} mt-1.5 w-full`} />
            )}
          </div>
          <label className="block">
            <span className={label}>Message sent on entry</span>
            <input value={form.message} disabled={!churchEdit} placeholder="None" onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${controlBase} mt-1.5 w-full`} />
          </label>
          <label className="block">
            <span className={label}>Next action</span>
            <input value={form.nextAction} disabled={!churchEdit} onChange={(e) => setForm({ ...form, nextAction: e.target.value })} className={`${controlBase} mt-1.5 w-full`} />
          </label>
        </div>
        <p className="mt-3 text-[12.5px] text-[#5C636B]">Days before stalled here: <strong className="text-[#1B2A4E]">{stage.stallLimitDays}</strong>. Change it under Days before stalled below.</p>
        {churchEdit && dirty && (
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="block min-w-[240px] flex-1">
              <span className={label}>Reason (required)</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} mt-1.5 w-full`} placeholder="Why is this changing?" />
            </label>
            <button type="button" className={btnGhost} onClick={() => setForm(d)}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={!reason.trim()} onClick={save}>Save stage</button>
          </div>
        )}
        {msg && <p className={`mt-3 ${msg.ok ? 'text-[13px] font-semibold text-[#246E4C]' : errorBox}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      </div>
    </SCard>
  );
}

/* ================= ST9 follow up ================= */

const FU_KEYS = ['followUp.firstContactHours', 'followUp.attempts', 'followUp.attemptWeeks', 'followUp.escalateTo', 'followUp.escalateThen', 'followUp.escalateAfterHours', 'followUp.assignment'];

function InlineNumber({ k, value, onChange, disabled, w = 'w-20' }: { k: string; value: SettingValue; onChange: (v: number) => void; disabled: boolean; w?: string }) {
  const def = SETTING_MAP[k];
  return (
    <input
      type="number"
      aria-label={def.label}
      min={def.min}
      max={def.max}
      value={Number.isNaN(value as number) ? '' : String(value)}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      className={`mx-1 inline-block h-10 ${w} rounded-[10px] border border-[#AEB6C3] bg-white px-2 text-center text-[15px] font-bold text-[#1B2A4E] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#A6CE39] disabled:bg-[#F7F8FB]`}
    />
  );
}

function InlineSelect({ k, value, onChange, disabled }: { k: string; value: SettingValue; onChange: (v: string) => void; disabled: boolean }) {
  const def = SETTING_MAP[k];
  return (
    <select aria-label={def.label} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="mx-1 inline-block h-10 rounded-[10px] border border-[#AEB6C3] bg-white px-2 text-[15px] font-bold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39] disabled:bg-[#F7F8FB]">
      {(def.options ?? []).map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

export function FollowUpPanel({ scope }: { scope: ScopeId }) {
  const { state, store, actor, user } = useSettings();
  const shown = useShown(FU_KEYS, scope);
  const [local, setLocal] = useState(shown);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setLocal(shown), [JSON.stringify(shown)]); // eslint-disable-line react-hooks/exhaustive-deps

  const editAllowed = can(state, user, 'edit', 'settings', scope).allowed;
  const sources = Object.fromEntries(FU_KEYS.map((k) => [k, getSetting(state, k, scope).source]));
  const ro = (k: string) => !editAllowed || sources[k] === 'locked';
  const set = (k: string) => (v: SettingValue) => setLocal((l) => ({ ...l, [k]: v }));
  const changes = FU_KEYS.filter((k) => JSON.stringify(local[k]) !== JSON.stringify(shown[k])).map((k) => [k, local[k]] as [string, SettingValue]);
  const customised = scope !== 'church' ? FU_KEYS.filter((k) => sources[k] === 'customised') : [];

  const save = () => {
    try {
      setMsg({ ok: true, text: stageAll(store, actor, scope, changes) });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.' });
    }
  };
  const reset = () => {
    customised.forEach((k) => store.stage(k, scope, undefined, actor));
    setMsg({ ok: true, text: 'Back to the church rules. Review changes to publish.' });
  };

  const sentence = 'text-[15px] leading-[2.6] text-[#363F48]';
  return (
    <SCard title="Rules in plain words">
      <div className="space-y-3 rounded-[14px] border border-[#D8DDE5] bg-[#F7F8FB] p-4">
        <p className={sentence}>
          First contact within
          <InlineNumber k="followUp.firstContactHours" value={local['followUp.firstContactHours']} onChange={set('followUp.firstContactHours')} disabled={ro('followUp.firstContactHours')} />
          hours, then
          <InlineNumber k="followUp.attempts" value={local['followUp.attempts']} onChange={set('followUp.attempts')} disabled={ro('followUp.attempts')} w="w-16" />
          attempts over
          <InlineNumber k="followUp.attemptWeeks" value={local['followUp.attemptWeeks']} onChange={set('followUp.attemptWeeks')} disabled={ro('followUp.attemptWeeks')} w="w-16" />
          weeks.
        </p>
        <p className={sentence}>
          Late tasks go to
          <InlineSelect k="followUp.escalateTo" value={local['followUp.escalateTo']} onChange={set('followUp.escalateTo')} disabled={ro('followUp.escalateTo')} />
          then to
          <InlineSelect k="followUp.escalateThen" value={local['followUp.escalateThen']} onChange={set('followUp.escalateThen')} disabled={ro('followUp.escalateThen')} />
          after
          <InlineNumber k="followUp.escalateAfterHours" value={local['followUp.escalateAfterHours']} onChange={set('followUp.escalateAfterHours')} disabled={ro('followUp.escalateAfterHours')} />
          hours.
        </p>
        <p className={sentence}>
          New tasks are assigned
          <InlineSelect k="followUp.assignment" value={local['followUp.assignment']} onChange={set('followUp.assignment')} disabled={ro('followUp.assignment')} />
          .
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {scope !== 'church' && FU_KEYS.some((k) => sources[k] === 'locked') && <StateChip source="locked" />}
        {customised.length > 0 && <StateChip source="customised" />}
        {customised.length > 0 && editAllowed && (
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#2B4373] hover:underline"><RotateCcw className="h-3.5 w-3.5" />Use the church rules</button>
        )}
        <p className="text-[12.5px] text-[#5C636B]">Attempt deadlines: 1st by hour {Number(local['followUp.firstContactHours'])}, the rest spread evenly to the end of week {Number(local['followUp.attemptWeeks'])}.</p>
      </div>
      {changes.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <button type="button" className={btnGhost} onClick={() => setLocal(shown)}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={save}>Save rules</button>
        </div>
      )}
      {msg && msg.text && <p className={`mt-3 ${msg.ok ? 'text-[13px] font-semibold text-[#246E4C]' : errorBox}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </SCard>
  );
}

/** One editable list with a reason box; used for outcomes and exemption reasons. */
function useListEditor<T extends { name: string; archived?: boolean }>(saved: T[]) {
  const [list, setList] = useState(saved);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setList(saved), [JSON.stringify(saved)]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(list) !== JSON.stringify(saved);
  const run = (f: () => void) => {
    try {
      f();
      setReason('');
      setMsg({ ok: true, text: 'Saved.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.' });
    }
  };
  return { list, setList, reason, setReason, msg, dirty, run, reset: () => setList(saved) };
}

function SaveRow({ ed, onSave }: { ed: { reason: string; setReason: (v: string) => void; dirty: boolean; reset: () => void; msg: { ok: boolean; text: string } | null }; onSave: () => void }) {
  return (
    <>
      {ed.dirty && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block min-w-[240px] flex-1">
            <span className={label}>Reason (required)</span>
            <input value={ed.reason} onChange={(e) => ed.setReason(e.target.value)} className={`${controlBase} mt-1.5 w-full`} placeholder="Why is this changing?" />
          </label>
          <button type="button" className={btnGhost} onClick={ed.reset}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={!ed.reason.trim()} onClick={onSave}>Save list</button>
        </div>
      )}
      {ed.msg && <p className={`mt-3 ${ed.msg.ok ? 'text-[13px] font-semibold text-[#246E4C]' : errorBox}`} role={ed.msg.ok ? 'status' : 'alert'}>{ed.msg.text}</p>}
    </>
  );
}

export function OutcomesPanel() {
  const { state, store, actor, user } = useSettings();
  const ed = useListEditor<OutcomeDef>(processesOf(state).outcomes);
  const editAllowed = can(state, user, 'edit', 'settings', 'church').allowed;
  const patch = (i: number, p: Partial<OutcomeDef>) => ed.setList(ed.list.map((o, j) => (j === i ? { ...o, ...p } : o)));
  return (
    <SCard title="Outcomes" action={editAllowed && <button type="button" className={btnGhost} onClick={() => ed.setList([...ed.list, { name: '', closes: false, unreachable: false }])}><Plus className="h-4 w-4" />Add outcome</button>}>
      <p className="mb-3 text-[13px] text-[#5C636B]">What a caller can log after each attempt. Used outcomes are archived, never deleted, so past tasks keep them.</p>
      <div className="relative overflow-x-auto">
        <table className="gf-table w-full min-w-[560px] text-left text-[13px]">
          <thead className="text-[11.5px] font-bold text-[#8A919A]">
            <tr>
              <th scope="col" className="py-2 pr-3">Outcome</th>
              <th scope="col" className="py-2 pr-3 text-center">Closes the task</th>
              <th scope="col" className="py-2 pr-3 text-center">Counts as unreachable</th>
              <th scope="col" className="py-2 text-right"><span className="sr-only">Archive</span></th>
            </tr>
          </thead>
          <tbody>
            {ed.list.map((o, i) => (
              <tr key={i} className={o.archived ? 'opacity-60' : ''}>
                <td className="py-2 pr-3">
                  <input aria-label={`Outcome ${i + 1} name`} value={o.name} disabled={!editAllowed || o.archived} onChange={(e) => patch(i, { name: e.target.value })} className={`${controlBase} h-10 w-full`} />
                </td>
                <td className="py-2 pr-3 text-center">
                  <input type="checkbox" className="gf-checkbox" aria-label={`${o.name || 'Outcome'} closes the task`} checked={o.closes} disabled={!editAllowed || o.archived} onChange={(e) => patch(i, { closes: e.target.checked, unreachable: e.target.checked ? false : o.unreachable })} />
                </td>
                <td className="py-2 pr-3 text-center">
                  <input type="checkbox" className="gf-checkbox" aria-label={`${o.name || 'Outcome'} counts as unreachable`} checked={o.unreachable} disabled={!editAllowed || o.archived} onChange={(e) => patch(i, { unreachable: e.target.checked, closes: e.target.checked ? false : o.closes })} />
                </td>
                <td className="py-2 text-right">
                  {editAllowed && (
                    <button type="button" onClick={() => patch(i, { archived: !o.archived })} className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#2B4373] hover:underline">
                      {o.archived ? <><RotateCcw className="h-3.5 w-3.5" />Restore</> : <><Archive className="h-3.5 w-3.5" />Archive</>}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SaveRow ed={ed} onSave={() => ed.run(() => store.saveOutcomes(ed.list, ed.reason, actor))} />
    </SCard>
  );
}

/* ================= ST10 activity status ================= */

export function ActivityPanel() {
  const { state, store, actor, user } = useSettings();
  const keys = ACTIVITY_KEYS.map(activityKey);
  const shown = useShown(keys, 'church');
  const published = activityRule(state);
  const toRule = (v: Record<string, SettingValue>): ActivityRule => ({
    minTrue: Number(v['activity.minTrue']),
    attendancePct: Number(v['activity.attendancePct']),
    useTithe: v['activity.useTithe'] === true,
    useDepartment: v['activity.useDepartment'] === true,
    statusMonths: Number(v['activity.statusMonths']),
  });
  const [local, setLocal] = useState(shown);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setLocal(shown), [JSON.stringify(shown)]); // eslint-disable-line react-hooks/exhaustive-deps
  const proposed = toRule(local);
  const valid = !Number.isNaN(proposed.attendancePct) && !Number.isNaN(proposed.statusMonths);
  const editAllowed = can(state, user, 'edit', 'settings', 'church').allowed;
  const set = (k: keyof ActivityRule) => (v: SettingValue) => setLocal((l) => ({ ...l, [activityKey(k)]: v }));
  const changes = keys.filter((k) => JSON.stringify(local[k]) !== JSON.stringify(shown[k])).map((k) => [k, local[k]] as [string, SettingValue]);
  const total = conditionCount(proposed);

  const save = () => {
    try {
      setMsg({ ok: true, text: stageAll(store, actor, 'church', changes) });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.' });
    }
  };

  const condition = (on: boolean, title: string, body: React.ReactNode, toggle?: (v: boolean) => void) => (
    <li className={`flex items-start gap-3 rounded-[14px] border p-3.5 ${on ? 'border-[#A6CE39] bg-[#F6FAEE]' : 'border-[#D8DDE5] bg-white'}`}>
      {toggle ? <Switch checked={on} onChange={toggle} label={`Count: ${title}`} disabled={!editAllowed} /> : <span className="inline-flex h-6 items-center rounded-full bg-[#1B2A4E] px-2.5 text-[11px] font-bold text-white">Always</span>}
      <div className="min-w-0">
        <p className="text-[13.5px] font-bold text-[#1B2A4E]">{title}</p>
        <div className="mt-0.5 text-[12.5px] text-[#5C636B]">{body}</div>
      </div>
    </li>
  );

  return (
    <>
      <SCard title="Active rule">
        <div className="rounded-[14px] border border-[#D8DDE5] bg-[#F7F8FB] p-4">
          <p className="text-[15px] leading-[2.6] text-[#363F48]">
            Active when at least
            <select aria-label="Conditions needed" value={Math.min(proposed.minTrue, total)} disabled={!editAllowed} onChange={(e) => set('minTrue')(Number(e.target.value))} className="mx-1 inline-block h-10 rounded-[10px] border border-[#AEB6C3] bg-white px-2 text-[15px] font-bold text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]">
              {Array.from({ length: total }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            of <strong className="text-[#1B2A4E]">{total}</strong> are true, looking at the last
            <InlineNumber k="activity.statusMonths" value={local['activity.statusMonths']} onChange={set('statusMonths')} disabled={!editAllowed} w="w-16" />
            months.
          </p>
          <ul className="mt-3 grid gap-2.5 lg:grid-cols-3">
            {condition(true, 'Attendance', <span className="inline-flex flex-wrap items-center whitespace-nowrap">At least<InlineNumber k="activity.attendancePct" value={local['activity.attendancePct']} onChange={set('attendancePct')} disabled={!editAllowed} w="w-[72px]" />% of services</span>)}
            {condition(proposed.useTithe, 'Tithe paid in the period', 'Shown only as Yes or No, never an amount.', set('useTithe'))}
            {condition(proposed.useDepartment, 'Belongs to a department', 'Any department or ministry.', set('useDepartment'))}
          </ul>
          <p className="mt-3 text-[12.5px] text-[#5C636B]">One condition short is At risk. Fewer is Inactive. Exempt people keep their status until the exemption ends.</p>
        </div>
        {changes.length > 0 && valid && (
          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <button type="button" className={btnGhost} onClick={() => setLocal(shown)}>Cancel</button>
            <button type="button" className={btnPrimary} onClick={save}>Save as draft</button>
          </div>
        )}
        {msg && msg.text && <p className={`mt-3 ${msg.ok ? 'text-[13px] font-semibold text-[#246E4C]' : errorBox}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      </SCard>

      <SCard title="Simulation">
        {valid && !sameRule(published, proposed) ? (
          <ActivitySimulation current={published} proposed={proposed} />
        ) : (
          <p className="flex items-center gap-2 text-[13.5px] text-[#5C636B]"><ArrowRight className="h-4 w-4" />Change the rule above to see who would change status in each branch. Publishing a change needs this check.</p>
        )}
      </SCard>
    </>
  );
}

export function ExemptionsPanel() {
  const { state, store, actor, user } = useSettings();
  const ed = useListEditor(processesOf(state).exemptions);
  const editAllowed = can(state, user, 'edit', 'settings', 'church').allowed;
  return (
    <SCard title="Exemption reasons" action={editAllowed && <button type="button" className={btnGhost} onClick={() => ed.setList([...ed.list, { name: '' }])}><Plus className="h-4 w-4" />Add reason</button>}>
      <p className="mb-3 text-[13px] text-[#5C636B]">Offered when a pastor records an exemption on a member's profile.</p>
      <ul className="grid gap-2.5 md:grid-cols-2">
        {ed.list.map((e, i) => (
          <li key={i} className={`flex items-center gap-2 rounded-[12px] border border-[#D8DDE5] p-2 ${e.archived ? 'opacity-60' : ''}`}>
            <input aria-label={`Reason ${i + 1}`} value={e.name} disabled={!editAllowed || e.archived} onChange={(ev) => ed.setList(ed.list.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} className={`${controlBase} h-10 min-w-0 flex-1`} />
            {editAllowed && (
              <button type="button" onClick={() => ed.setList(ed.list.map((x, j) => (j === i ? { ...x, archived: !x.archived } : x)))} className="inline-flex shrink-0 items-center gap-1 px-2 text-[12.5px] font-bold text-[#2B4373] hover:underline">
                {e.archived ? <><RotateCcw className="h-3.5 w-3.5" />Restore</> : <><Archive className="h-3.5 w-3.5" />Archive</>}
              </button>
            )}
          </li>
        ))}
      </ul>
      <SaveRow ed={ed} onSave={() => ed.run(() => store.saveExemptions(ed.list, ed.reason, actor))} />
    </SCard>
  );
}
