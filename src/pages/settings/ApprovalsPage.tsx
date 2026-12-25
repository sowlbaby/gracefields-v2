import { DragEvent, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, CircleX, Flag, GripVertical, Plus, Send, Trash2 } from 'lucide-react';
import { Modal } from '../../components/ui';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard, SideList, StateChip, Switch } from '../../components/settings/settingsUi';
import { useUnsaved } from '../../components/settings/unsaved';
import { useSettings } from '../../context/SettingsContext';
import { managesAll } from '../../settings/access';
import {
  approvalsOf,
  APPROVER_POSITIONS,
  branchesUsing,
  ChainDef,
  chainFor,
  chainKey,
  chainProblems,
  holdersOf,
  LATE_LABELS,
  LateAction,
  parseExample,
  POSITION_BY_ID,
  positionLabel,
  PositionRef,
  StepDef,
  TestInput,
  testPath,
  WithApprovals,
} from '../../settings/approvals';
import { BRANCH_REGISTRY, isBranchId, scopeName } from '../../settings/branches';
import { can } from '../../settings/resolver';
import { ValidationError } from '../../settings/store';
import { BranchId } from '../../settings/types';
import { SettingsPageHeader } from './SettingsLayout';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const label = 'text-[13px] font-bold text-[#1B2A4E]';
const money = (n: number) => `GHS ${n.toLocaleString('en-GB')}`;

export default function ApprovalsPage() {
  const { state, user } = useSettings();
  const [params, setParams] = useSearchParams();
  const chains = approvalsOf(state).chains;
  const chainId = chains.some((c) => c.id === params.get('chain')) ? params.get('chain')! : chains[0].id;
  const b = params.get('branch') ?? '';
  const scope: 'church' | BranchId = isBranchId(b) ? b : 'church';
  const set = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });
  const groups = [...new Set(chains.map((c) => c.group))];
  const customisedIn = (id: string) => BRANCH_REGISTRY.filter((x) => approvalsOf(state).branch[chainKey(x.id, id)]);
  // People who manage one branch start on their branch.
  // A typed example that names another chain carries over to that chain's test panel.
  const [seed, setSeed] = useState<TestSeed | null>(null);
  const ownBranch = !managesAll(state, user) ? user.assignments.find((a) => a.branchId && a.branchId !== 'hq')?.branchId : undefined;
  useEffect(() => {
    if (ownBranch && scope === 'church') set('branch', ownBranch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownBranch]);

  return (
    <>
      <SettingsPageHeader
        title="Approvals"
        intro="Who approves what, in which order. Steps point at positions, so chains keep working when people change."
        actions={
          <label className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[#5C636B]">Editing</span>
            <select value={scope} onChange={(e) => set('branch', e.target.value === 'church' ? '' : e.target.value)} className={controlBase} aria-label="Editing for">
              <option value="church" disabled={!managesAll(state, user)}>Church default</option>
              {BRANCH_REGISTRY.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        }
      />

      <div className="grid gap-6 2xl:grid-cols-[260px_minmax(0,1fr)]">
        <label className="block 2xl:hidden">
          <span className={label}>Chain</span>
          <select value={chainId} onChange={(e) => set('chain', e.target.value)} className={`${controlBase} mt-2 w-full`}>
            {groups.map((g) => <optgroup key={g} label={g}>{chains.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
          </select>
        </label>
        <div className="hidden 2xl:block">
          <SideList
            label="Approval chains"
            selected={chainId}
            onSelect={(id) => set('chain', id)}
            groups={groups.map((g) => ({
              title: g,
              items: chains.filter((c) => c.group === g).map((c) => {
                const n = customisedIn(c.id).length;
                return { id: c.id, label: c.name, count: n || undefined, countLabel: 'branches customised' };
              }),
            }))}
          />
        </div>
        <ChainBuilder key={`${chainId}|${scope}`} chainId={chainId} scope={scope} seed={seed} onPickChain={(id, next) => { setSeed(next); set('chain', id); }} />
      </div>
    </>
  );
}

/* ---------------- builder ---------------- */

type TestSeed = { input: Partial<TestInput>; note: string };

const newStep = (position: PositionRef, extra: Partial<StepDef> = {}): StepDef => ({ id: `s-${Math.random().toString(36).slice(2, 8)}`, position, rule: 'any', limitHours: 48, remindHours: 24, whenLate: 'remind', mayReturn: true, ...extra });

function ChainBuilder({ chainId, scope, seed, onPickChain }: { chainId: string; scope: 'church' | BranchId; seed: TestSeed | null; onPickChain: (id: string, seed: TestSeed) => void }) {
  const { state, user } = useSettings();
  const { register } = useUnsaved();
  const church = approvalsOf(state).chains.find((c) => c.id === chainId)!;
  const { chain: stored, customised } = scope === 'church' ? { chain: church, customised: false } : chainFor(state, chainId, scope);
  const storedKey = JSON.stringify(stored);
  const [chain, setChain] = useState<ChainDef>(() => clone(stored));
  const [sel, setSel] = useState<string | null>(stored.steps[0]?.id ?? null);
  const [drag, setDrag] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [resetting, setResetting] = useState(false);
  useEffect(() => { setChain(clone(JSON.parse(storedKey))); }, [storedKey]);

  const dirty = JSON.stringify(chain) !== storedKey;
  const locked = scope !== 'church' && !!chain.churchOnly;
  const canEdit = !locked && (scope === 'church' ? managesAll(state, user) : can(state, user, 'edit', 'settings', scope).allowed);
  const problems = useMemo(() => chainProblems(state, chain, scope), [state, chain, scope]);
  const step = chain.steps.find((x) => x.id === sel);
  const branchHint = scope === 'church' ? undefined : scope;

  useEffect(() => {
    register(`chain-${chainId}-${scope}`, dirty ? { label: chain.name, save: () => { setPublishing(true); return false; }, discard: () => setChain(clone(JSON.parse(storedKey))) } : null);
    return () => register(`chain-${chainId}-${scope}`, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, chainId, scope]);

  const update = (id: string, patch: Partial<StepDef>) => setChain((c) => ({ ...c, steps: c.steps.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const move = (id: string, to: number) =>
    setChain((c) => {
      const from = c.steps.findIndex((x) => x.id === id);
      if (from < 0 || to < 0 || to >= c.steps.length || from === to) return c;
      const steps = [...c.steps];
      const [item] = steps.splice(from, 1);
      steps.splice(to, 0, item);
      return { ...c, steps };
    });
  const add = (extra: Partial<StepDef> = {}, position: PositionRef = 'resident-pastor') => {
    const s = newStep(position, extra);
    setChain((c) => ({ ...c, steps: [...c.steps, s] }));
    setSel(s.id);
  };
  const remove = (id: string) => {
    setChain((c) => ({ ...c, steps: c.steps.filter((x) => x.id !== id) }));
    setSel(null);
  };
  const onDrop = (e: DragEvent, targetId: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || drag;
    if (id) move(id, chain.steps.findIndex((x) => x.id === targetId));
    setDrag(null);
  };

  const who = (p: PositionRef) => {
    if (POSITION_BY_ID[p].level === 'Church') return holdersOf(state, p).join(', ') || 'Nobody';
    if (p === 'receiving-pastor') return 'Named per transfer';
    if (branchHint) return holdersOf(state, p, branchHint).join(', ') || 'Nobody';
    return `Each branch's ${POSITION_BY_ID[p].label}`;
  };
  const users = branchesUsing(state, chainId, scope);
  const card = 'w-[184px] shrink-0 rounded-[16px] border p-4 text-left';
  const arrow = <ArrowRight className="h-5 w-5 shrink-0 self-center text-[#8A919A]" aria-hidden="true" />;

  return (
    <div className="min-w-0 space-y-6">
      <SCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-[#8A919A]">{chain.group}</p>
            <h2 className="mt-0.5 flex flex-wrap items-center gap-2 text-[20px] font-bold text-[#1B2A4E]">
              {chain.name}
              {locked || (scope === 'church' && chain.churchOnly) ? <StateChip source="locked" /> : scope === 'church' ? null : customised ? <StateChip source="customised" /> : <StateChip source="inherited" />}
            </h2>
            <p className="mt-1 text-[13px] text-[#5C636B]">
              {scope === 'church'
                ? chain.churchOnly ? 'Set by HQ for the whole church.' : `Church default, used by ${users.length} ${users.length === 1 ? 'branch' : 'branches'}${users.length < BRANCH_REGISTRY.length ? '. Others have their own copy' : ''}.`
                : locked ? 'Set by HQ for the whole church. Branches cannot change it.' : customised ? `${scopeName(scope)} has its own copy.` : `${scopeName(scope)} uses the church default. Publishing makes a copy for ${scopeName(scope)} only.`}
            </p>
          </div>
          {scope !== 'church' && customised && canEdit && <button type="button" onClick={() => setResetting(true)} className={btnGhost}>Reset to church default</button>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className={label}>Order</span>
          <div role="radiogroup" aria-label="Order" className="inline-flex rounded-full bg-[#F4F6FA] p-1">
            {(['sequence', 'parallel'] as const).map((o) => (
              <button key={o} type="button" role="radio" aria-checked={chain.order === o} disabled={!canEdit} onClick={() => setChain((c) => ({ ...c, order: o }))} className={`h-9 rounded-full px-4 text-[12.5px] font-bold ${chain.order === o ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}>
                {o === 'sequence' ? 'One after another' : 'At the same time'}
              </button>
            ))}
          </div>
        </div>
      </SCard>

      <SCard title="Chain">
        <p className="mb-4 text-[12.5px] text-[#5C636B]">{canEdit ? 'Drag a step, or use its arrows, to reorder. Select a step to edit it.' : 'Read only.'}</p>
        <ol className="flex flex-wrap gap-x-3 gap-y-4" aria-label={`${chain.name} steps`}>
          <li className={`${card} border-[#D3D8E0] bg-[#F4F6FA]`}>
            <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#8A919A]"><Send className="h-3.5 w-3.5" />Submit</p>
            <p className="mt-1 text-[14px] font-bold text-[#1B2A4E]">{positionLabel(chain.submitter, chain)}</p>
            {chain.submitter !== 'any' && <p className="mt-0.5 text-[12px] text-[#5C636B]">{who(chain.submitter)}</p>}
          </li>
          {chain.steps.map((x, i) => {
            const on = x.id === sel;
            const nobody = x.position !== 'receiving-pastor' && (POSITION_BY_ID[x.position].level === 'Church' || branchHint) && !holdersOf(state, x.position, branchHint).length;
            return (
              <li key={x.id} className="flex shrink-0 gap-3" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={(e) => onDrop(e, x.id)}>
                {i === 0 || chain.order === 'sequence' ? arrow : <span className="self-center text-[12px] font-bold text-[#8A919A]">and</span>}
                <div className="flex flex-col gap-1.5">
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={on}
                    aria-label={`Step ${i + 1}: ${positionLabel(x.position)}${x.condition ? ', if needed' : ''}. Select to edit.`}
                    draggable={canEdit}
                    onDragStart={(e) => { e.dataTransfer.setData('text/plain', x.id); e.dataTransfer.effectAllowed = 'move'; setDrag(x.id); }}
                    onDragEnd={() => setDrag(null)}
                    onClick={() => setSel(x.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(x.id); } }}
                    className={`${card} flex-1 cursor-pointer bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39] ${canEdit ? 'active:cursor-grabbing' : ''} ${on ? 'border-[#1B2A4E] ring-2 ring-[#A6CE39]' : x.condition ? 'border-dashed border-[#B9C2D0]' : 'border-[#D3D8E0]'} ${drag === x.id ? 'opacity-50' : ''}`}
                  >
                    <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#8A919A]">{canEdit && <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />}Step {i + 1}{x.condition ? ' · if needed' : ''}</span>
                    <span className="mt-1 block text-[14px] font-bold text-[#1B2A4E]">{positionLabel(x.position)}</span>
                    <span className={`mt-0.5 block text-[12px] ${nobody ? 'font-semibold text-[#A42E27]' : 'text-[#5C636B]'}`}>{who(x.position)}</span>
                    <span className="mt-2 block text-[12px] text-[#363F48]">{x.rule === 'all' ? 'Everyone' : 'Anyone'} · {x.limitHours}h</span>
                    {x.condition && <span className="mt-1 block text-[12px] font-semibold text-[#2B4373]">If {x.condition.field} above {x.condition.field === 'amount' ? money(x.condition.above) : x.condition.above.toLocaleString('en-GB')}</span>}
                    {x.backup && <span className="mt-1 block text-[12px] text-[#5C636B]">Backup: {positionLabel(x.backup)}</span>}
                  </div>
                  {canEdit && (
                    <span className="flex justify-center gap-1">
                      <button type="button" disabled={i === 0} onClick={() => move(x.id, i - 1)} aria-label={`Move step ${i + 1} earlier`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5C636B] hover:bg-[#F4F6FA] disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
                      <button type="button" disabled={i === chain.steps.length - 1} onClick={() => move(x.id, i + 1)} aria-label={`Move step ${i + 1} later`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5C636B] hover:bg-[#F4F6FA] disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
          {canEdit && (
            <li className="flex shrink-0 items-center">
              <button type="button" onClick={() => add()} aria-label="Add a step" className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-[#B9C2D0] text-[#2B4373] hover:border-[#1B2A4E] hover:bg-[#F4F6FA]"><Plus className="h-5 w-5" /></button>
            </li>
          )}
          <li className="flex shrink-0 gap-3">
            {arrow}
            <div className={`${card} border-[#BFE0CC] bg-[#F1FAF4]`}>
              <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#246E4C]"><Flag className="h-3.5 w-3.5" />Done</p>
              <p className="mt-1 text-[13px] text-[#363F48]">Approved and recorded.</p>
            </div>
          </li>
        </ol>
      </SCard>

      {step && <StepEditor key={step.id} step={step} n={chain.steps.indexOf(step) + 1} chain={chain} canEdit={canEdit} onChange={(p) => update(step.id, p)} onRemove={() => remove(step.id)} />}

      <SCard title="Conditions" action={canEdit ? <button type="button" onClick={() => add({ condition: { field: chain.measure ?? 'amount', above: 5000 } }, 'general-overseer')} className={btnGhost}><Plus className="h-4 w-4" />Add a condition</button> : undefined}>
        {chain.steps.some((x) => x.condition) ? (
          <ul className="space-y-3">
            {chain.steps.filter((x) => x.condition).map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-2 text-[13.5px] text-[#363F48]">
                <span>If</span>
                <select value={x.condition!.field} disabled={!canEdit} onChange={(e) => update(x.id, { condition: { ...x.condition!, field: e.target.value as 'amount' | 'recipients' } })} className={`${controlBase} h-10`} aria-label="Measure">
                  <option value="amount">amount</option>
                  <option value="recipients">recipients</option>
                </select>
                <span>is above</span>
                <span className="inline-flex items-center gap-1">{x.condition!.field === 'amount' && <span className="font-semibold">GHS</span>}
                  <input type="number" min={1} value={x.condition!.above} disabled={!canEdit} onChange={(e) => update(x.id, { condition: { ...x.condition!, above: Number(e.target.value) } })} className={`${controlBase} h-10 w-32`} aria-label="Above" />
                </span>
                <span>add</span>
                <select value={x.position} disabled={!canEdit} onChange={(e) => update(x.id, { position: e.target.value as PositionRef })} className={`${controlBase} h-10`} aria-label="Approver to add">
                  {APPROVER_POSITIONS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[#5C636B]">No conditions. Every step always runs.</p>
        )}
      </SCard>

      {problems.length > 0 && (
        <section className="rounded-2xl border border-[#F3C9C5] bg-[#FFF5F4] p-5" role="alert">
          <p className="flex items-center gap-2 text-[14px] font-bold text-[#A42E27]"><CircleX className="h-4 w-4" />Cannot publish yet</p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-[13px] text-[#7A2620]">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      )}

      {canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {dirty && <span className="mr-auto text-[12.5px] font-semibold text-[#945B12]">Unpublished changes</span>}
          <button type="button" onClick={() => setChain(clone(JSON.parse(storedKey)))} disabled={!dirty} className={btnGhost}>Discard</button>
          <button type="button" onClick={() => setPublishing(true)} disabled={!dirty || problems.length > 0} className={btnPrimary}>Publish{scope === 'church' ? '' : ` for ${scopeName(scope)}`}</button>
        </div>
      )}

      <TestPanel chain={chain} scope={scope} dirty={dirty} seed={seed} onPickChain={onPickChain} />

      {publishing && <PublishChainModal chain={chain} scope={scope} problems={problems} onClose={() => setPublishing(false)} />}
      {resetting && scope !== 'church' && <ResetChainModal chain={chain} branchId={scope} onClose={() => setResetting(false)} />}
    </div>
  );
}

function StepEditor({ step, n, chain, canEdit, onChange, onRemove }: { step: StepDef; n: number; chain: ChainDef; canEdit: boolean; onChange: (p: Partial<StepDef>) => void; onRemove: () => void }) {
  return (
    <SCard title={`Step ${n}: ${positionLabel(step.position)}`} action={canEdit ? <button type="button" onClick={onRemove} className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#A42E27] hover:underline"><Trash2 className="h-4 w-4" />Remove step</button> : undefined}>
      <fieldset disabled={!canEdit} className="grid gap-5 sm:grid-cols-2">
        <label className="block"><span className={label}>Approver (position)</span>
          <select value={step.position} onChange={(e) => onChange({ position: e.target.value as PositionRef })} className={`${controlBase} mt-2 w-full`}>
            {['Branch', 'Church'].map((l) => <optgroup key={l} label={`${l} positions`}>{APPROVER_POSITIONS.filter((p) => p.level === l).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</optgroup>)}
          </select>
        </label>
        <div>
          <span className={label}>Who must approve</span>
          <div role="radiogroup" aria-label="Who must approve" className="mt-2 inline-flex rounded-full bg-[#F4F6FA] p-1">
            {(['any', 'all'] as const).map((r) => (
              <button key={r} type="button" role="radio" aria-checked={step.rule === r} onClick={() => onChange({ rule: r })} className={`h-9 rounded-full px-4 text-[12.5px] font-bold ${step.rule === r ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}>
                {r === 'any' ? 'Anyone in the position' : 'Everyone'}
              </button>
            ))}
          </div>
        </div>
        <label className="block"><span className={label}>Time limit</span>
          <span className="mt-2 flex items-center gap-2"><input type="number" min={1} value={step.limitHours} onChange={(e) => onChange({ limitHours: Number(e.target.value) })} className={`${controlBase} w-28`} /><span className="text-[13px] text-[#5C636B]">hours</span></span>
        </label>
        <label className="block"><span className={label}>Reminder after</span>
          <span className="mt-2 flex items-center gap-2"><input type="number" min={1} value={step.remindHours} onChange={(e) => onChange({ remindHours: Number(e.target.value) })} className={`${controlBase} w-28`} /><span className="text-[13px] text-[#5C636B]">hours</span></span>
        </label>
        <label className="block"><span className={label}>When late</span>
          <select value={step.whenLate} onChange={(e) => onChange({ whenLate: e.target.value as LateAction })} className={`${controlBase} mt-2 w-full`}>
            {(Object.keys(LATE_LABELS) as LateAction[]).map((l) => <option key={l} value={l}>{LATE_LABELS[l]}</option>)}
          </select>
        </label>
        <label className="block"><span className={label}>Backup approver</span>
          <select value={step.backup ?? ''} onChange={(e) => onChange({ backup: (e.target.value || undefined) as PositionRef | undefined })} className={`${controlBase} mt-2 w-full`}>
            <option value="">No backup</option>
            {APPROVER_POSITIONS.filter((p) => p.id !== step.position && p.id !== 'receiving-pastor').map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          <span><span className={label}>May return with a comment</span><span className="block text-[12.5px] text-[#5C636B]">Sends it back to the person who submitted it instead of rejecting.</span></span>
          <Switch checked={step.mayReturn} onChange={(v) => onChange({ mayReturn: v })} label="May return with a comment" disabled={!canEdit} />
        </div>
        <div className="sm:col-span-2">
          <label className="inline-flex items-center gap-2 text-[13px] font-bold text-[#1B2A4E]">
            <input type="checkbox" checked={!!step.condition} onChange={(e) => onChange({ condition: e.target.checked ? { field: chain.measure ?? 'amount', above: 5000 } : undefined })} className="h-4 w-4 accent-[#1B2A4E]" />
            Only run this step when a condition is met
          </label>
        </div>
      </fieldset>
    </SCard>
  );
}

/* ---------------- test panel ---------------- */

function TestPanel({ chain, scope, dirty, seed, onPickChain }: { chain: ChainDef; scope: 'church' | BranchId; dirty: boolean; seed: TestSeed | null; onPickChain: (id: string, seed: TestSeed) => void }) {
  const { state } = useSettings();
  const ap = approvalsOf(state);
  const fresh = seed && (!seed.input.chainId || seed.input.chainId === chain.id) ? seed : null;
  const [text, setText] = useState('');
  const [input, setInput] = useState<Omit<TestInput, 'chainId'>>({
    branchId: fresh?.input.branchId ?? (scope === 'church' ? 'branch-3' : scope),
    amount: fresh?.input.amount ?? (chain.measure === 'amount' ? 2500 : undefined),
    recipients: fresh?.input.recipients ?? (chain.measure === 'recipients' ? 1200 : undefined),
  });
  const [note, setNote] = useState(fresh?.note ?? '');
  // Test the chain as it stands on screen, including unpublished edits.
  const testState: WithApprovals = useMemo(() => {
    if (scope === 'church') return { ...state, approvals: { ...ap, chains: ap.chains.map((c) => (c.id === chain.id ? chain : c)) } };
    return { ...state, approvals: { ...ap, branch: { ...ap.branch, [chainKey(scope, chain.id)]: chain } } };
  }, [state, ap, chain, scope]);
  const effectiveBranch = scope === 'church' ? input.branchId : scope;
  const r = testPath(testState, { ...input, branchId: effectiveBranch, chainId: chain.id });
  // Anyone on the chain can be the sender, to show that nobody approves their own work.
  const senders = [...new Set(chain.steps.flatMap((x) => holdersOf(testState, x.position, effectiveBranch)))];
  const needsReceiving = chain.steps.some((x) => x.position === 'receiving-pastor');
  const ok = r.steps.every((x) => !x.blocked);

  const parse = () => {
    const p = parseExample(text, ap.chains);
    setInput((x) => ({ ...x, ...(p.branchId ? { branchId: p.branchId } : {}), ...(p.amount !== undefined ? { amount: p.amount } : {}), ...(p.recipients !== undefined ? { recipients: p.recipients } : {}) }));
    const parts = [p.chainId && ap.chains.find((c) => c.id === p.chainId)?.name, p.branchId && scopeName(p.branchId), p.amount !== undefined && money(p.amount), p.recipients !== undefined && `${p.recipients.toLocaleString('en-GB')} recipients`].filter(Boolean);
    const msg = parts.length ? `Read as: ${parts.join(', ')}.` : 'Could not read that. Try "Expense, Branch 3, GHS 2,500".';
    setNote(msg);
    if (p.chainId && p.chainId !== chain.id) onPickChain(p.chainId, { input: p, note: msg });
  };

  return (
    <SCard title="Test a chain" action={dirty ? <span className="text-[12px] font-semibold text-[#945B12]">Includes your unpublished changes</span> : undefined}>
      <form onSubmit={(e) => { e.preventDefault(); parse(); }} className="flex flex-wrap items-end gap-3">
        <label className="block min-w-[260px] flex-1"><span className={label}>Try an example</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Expense, Branch 3, GHS 2,500" className={`${controlBase} mt-2 w-full`} />
        </label>
        <button type="submit" className={btnDark}>Show the path</button>
      </form>
      {note && <p className="mt-2 text-[12.5px] text-[#5C636B]" role="status">{note}</p>}
      <div className="mt-4 flex flex-wrap gap-4">
        {scope === 'church' && (
          <label className="block"><span className={label}>Branch</span>
            <select value={input.branchId} onChange={(e) => setInput((x) => ({ ...x, branchId: e.target.value as BranchId }))} className={`${controlBase} mt-2 w-48`}>
              {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        {(chain.measure === 'amount' || chain.steps.some((x) => x.condition?.field === 'amount')) && (
          <label className="block"><span className={label}>Amount (GHS)</span>
            <input type="number" min={0} value={input.amount ?? ''} onChange={(e) => setInput((x) => ({ ...x, amount: e.target.value === '' ? undefined : Number(e.target.value) }))} className={`${controlBase} mt-2 w-36`} />
          </label>
        )}
        {(chain.measure === 'recipients' || chain.steps.some((x) => x.condition?.field === 'recipients')) && (
          <label className="block"><span className={label}>Recipients</span>
            <input type="number" min={0} value={input.recipients ?? ''} onChange={(e) => setInput((x) => ({ ...x, recipients: e.target.value === '' ? undefined : Number(e.target.value) }))} className={`${controlBase} mt-2 w-36`} />
          </label>
        )}
        {senders.length > 0 && (
          <label className="block"><span className={label}>Sent in by</span>
            <select value={input.submittedBy ?? ''} onChange={(e) => setInput((x) => ({ ...x, submittedBy: e.target.value || undefined }))} className={`${controlBase} mt-2 w-56`}>
              <option value="">{chain.submitter === 'any' ? 'Anyone' : positionLabel(chain.submitter, chain)}</option>
              {senders.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
        {needsReceiving && (
          <label className="block"><span className={label}>Moving to</span>
            <select value={input.toBranch ?? ''} onChange={(e) => setInput((x) => ({ ...x, toBranch: (e.target.value || undefined) as BranchId | undefined }))} className={`${controlBase} mt-2 w-48`}>
              <option value="">Choose a branch</option>
              {BRANCH_REGISTRY.filter((b) => b.id !== effectiveBranch).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <ol className="mt-5 space-y-2" aria-label="Path">
        <li className="flex items-start gap-3 rounded-[12px] bg-[#F4F6FA] p-3 text-[13px]">
          <Send className="mt-0.5 h-4 w-4 shrink-0 text-[#5C636B]" />
          <span><strong className="text-[#1B2A4E]">Sent in by {r.submitter.length ? r.submitter.join(', ') : positionLabel(chain.submitter, chain)}</strong>{r.submitter.length && chain.submitter !== 'any' ? ` (${positionLabel(chain.submitter)}, ${scopeName(effectiveBranch)})` : ''}</span>
        </li>
        {r.steps.map((x, i) => (
          <li key={i} className={`flex items-start gap-3 rounded-[12px] border p-3 text-[13px] ${x.blocked ? 'border-[#F3C9C5] bg-[#FFF5F4]' : x.skipped ? 'border-dashed border-[#D3D8E0] text-[#8A919A]' : 'border-[#D3D8E0]'}`}>
            {x.blocked ? <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-[#A42E27]" /> : x.skipped ? <span className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#246E4C]" />}
            <span>
              <strong className={x.skipped ? '' : 'text-[#1B2A4E]'}>{x.skipped ? x.position : `${x.n}. ${x.position}`}</strong>
              {x.people.length > 0 && <span className="text-[#1B2A4E]">: {x.people.join(', ')}</span>}
              <span className={`block text-[12.5px] ${x.blocked ? 'font-semibold text-[#A42E27]' : ''}`}>{x.blocked ?? x.skipped ?? x.note}</span>
            </span>
          </li>
        ))}
        <li className={`flex items-center gap-3 rounded-[12px] p-3 text-[13px] font-bold ${ok ? 'bg-[#F1FAF4] text-[#246E4C]' : 'bg-[#FFF5F4] text-[#A42E27]'}`}>
          {ok ? <Flag className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}{ok ? 'Done' : 'This example cannot finish'}
        </li>
      </ol>
    </SCard>
  );
}

/* ---------------- publish and reset ---------------- */

function PublishChainModal({ chain, scope, problems, onClose }: { chain: ChainDef; scope: 'church' | BranchId; problems: string[]; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const users = branchesUsing(state, chain.id, scope);
  const publish = () => {
    try {
      store.publishChain(chain, scope, reason, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not publish.');
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Publish ${chain.name}`}
      description={scope === 'church' ? `Applies to ${users.length} ${users.length === 1 ? 'branch' : 'branches'} on the church default. Items already waiting keep their current path.` : `Applies to ${scopeName(scope)} only. Items already waiting keep their current path.`}
      size="md"
      eyebrow="Approvals"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" onClick={publish} disabled={!reason.trim() || problems.length > 0} className={btnPrimary}>Publish</button>
        </div>
      }
    >
      <div className="space-y-4 text-[13px]">
        <ol className="list-decimal space-y-1 pl-5 text-[#363F48]">
          {chain.steps.map((x) => <li key={x.id}>{positionLabel(x.position)}{x.condition ? `, only if ${x.condition.field} is above ${x.condition.field === 'amount' ? money(x.condition.above) : x.condition.above.toLocaleString('en-GB')}` : ''}{x.backup ? `, backup ${positionLabel(x.backup)}` : ''}</li>)}
        </ol>
        <label className="block"><span className={label}>Reason</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={`${controlBase} mt-2 h-auto w-full py-2`} />
        </label>
        {error && <p className="font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}

function ResetChainModal({ chain, branchId, onClose }: { chain: ChainDef; branchId: BranchId; onClose: () => void }) {
  const { store, actor } = useSettings();
  const [reason, setReason] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title={`Use the church default in ${scopeName(branchId)}?`}
      description={`${scopeName(branchId)}'s own copy of ${chain.name} is removed. History keeps it.`}
      size="sm"
      eyebrow="Approvals"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" disabled={!reason.trim()} onClick={() => { store.resetChain(branchId, chain.id, reason, actor); onClose(); }} className={btnDark}>Reset</button>
        </div>
      }
    >
      <label className="block"><span className={label}>Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} className={`${controlBase} mt-2 w-full`} /></label>
    </Modal>
  );
}
