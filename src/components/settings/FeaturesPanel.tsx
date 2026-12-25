import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronDown, Lock, RotateCcw } from 'lucide-react';
import { Modal } from '../ui';
import { SCard, SettingsIcon, SoonChip, StateChip, Switch } from './settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { useGroups } from '../../context/GroupsContext';
import { useVisitors } from '../../context/VisitorsContext';
import { BRANCH_IDS, scopeName } from '../../settings/branches';
import { FEATURE_MAP, FEATURES, SWITCHABLE_TOP, subFeatures } from '../../settings/features';
import { featureImpact, TaskLike } from '../../settings/impact';
import { accessOf } from '../../settings/access';
import { SETTING_MAP } from '../../settings/registry';
import { can, dependents, getSetting, isFeatureOn, isOpenToBranches, missingRequirements } from '../../settings/resolver';
import { rawAt, ValidationError } from '../../settings/store';
import { FeatureDef, ScopeId, Snapshot } from '../../settings/types';

const GROUPS = ['People', 'Ministry', 'Finance', 'Engagement'] as const;

/** Everything a feature needs that is off, followed down the chain (needs of needs). */
function needsClosure(after: Snapshot, id: string, scope: ScopeId): string[] {
  const out: string[] = [];
  const walk = (fid: string) =>
    missingRequirements(after, fid, scope).forEach((m) => {
      if (!out.includes(m)) {
        out.push(m);
        walk(m);
      }
    });
  walk(id);
  return out;
}

/** Features that stop working if this one goes off, followed up the chain. Sub features go off with
 * their parent, so whatever needs a sub feature (Homecell hand off needs Homecells) is included too. */
function dependentClosure(after: Snapshot, id: string, scope: ScopeId): string[] {
  const out: string[] = [];
  const walk = (fid: string) => {
    dependents(after, fid, scope).forEach((d) => {
      if (!out.includes(d) && d !== id) {
        out.push(d);
        walk(d);
      }
    });
    subFeatures(fid).forEach((sub) => walk(sub.id));
  };
  walk(id);
  // A sub feature of the one going off needs no switch of its own.
  return out.filter((d) => !isUnder(d, id));
}

const isUnder = (id: string, ancestor: string): boolean => {
  const p = FEATURE_MAP[id]?.parent;
  return !!p && (p === ancestor || isUnder(p, ancestor));
};

export function FeaturesPanel({ scope }: { scope: ScopeId }) {
  const { state, store, actor, user } = useSettings();
  const { groups } = useGroups();
  const { tasks, reassignTask } = useVisitors();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [needs, setNeeds] = useState<{ id: string; missing: string[] } | null>(null);
  const [turningOff, setTurningOff] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params] = useSearchParams();
  const focus = params.get('focus')?.replace(/^feature\./, '') ?? null;

  // Search and "Used in" links open the exact feature: expand its parent, scroll to it and highlight it.
  useEffect(() => {
    if (!focus || !FEATURE_MAP[focus]) return;
    const parent = FEATURE_MAP[focus].parent;
    if (parent) setOpen((o) => ({ ...o, [parent]: true }));
    const t = window.setTimeout(() => document.getElementById(`feature-${focus.replace('.', '-')}`)?.scrollIntoView({ block: 'center' }), 50);
    return () => window.clearTimeout(t);
  }, [focus]);

  // Show the branch as it will be once the drafts are published.
  const after = useMemo(() => store.preview(state.drafts.map((d) => d.id)).after, [store, state]);
  const canEdit = can(state, user, 'edit', 'settings', scope).allowed;
  const onCount = SWITCHABLE_TOP.filter((f) => isFeatureOn(after, f.id, scope)).length;
  const draftFor = (id: string) => state.drafts.find((d) => d.key === `feature.${id}` && d.scope === scope);

  const stage = (id: string, on: boolean | undefined) => {
    const key = `feature.${id}`;
    // A branch that picks the church value goes back to inheriting it.
    const to = scope !== 'church' && on !== undefined && getSetting(after, key, 'church').value === on ? undefined : on;
    store.stage(key, scope, to, actor);
  };

  const run = (fn: () => void) => {
    setError(null);
    try {
      fn();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save the change.');
    }
  };

  const toggle = (f: FeatureDef, next: boolean) => {
    if (next) {
      const missing = needsClosure(after, f.id, scope).filter((m) => FEATURE_MAP[m].release === 'now');
      if (missing.length) return setNeeds({ id: f.id, missing });
      run(() => stage(f.id, true));
    } else {
      setTurningOff(f.id);
    }
  };

  const row = (f: FeatureDef, isSub = false) => {
    const key = `feature.${f.id}`;
    const def = SETTING_MAP[key];
    const unreleased = f.release !== 'now';
    const stored = f.alwaysOn ? null : getSetting(state, key, scope);
    const locked = !f.alwaysOn && scope !== 'church' && !!def && !isOpenToBranches(state, def);
    const switchOn = f.alwaysOn || (!unreleased && getSetting(after, key, scope).value === true);
    const parentOff = !!f.parent && !isFeatureOn(after, f.parent, scope);
    const draft = draftFor(f.id);
    const customisedIn = scope === 'church' && !f.alwaysOn ? BRANCH_IDS.filter((b) => rawAt(after, key, b) !== undefined).length : 0;
    const subs = subFeatures(f.id);
    const expanded = open[f.id];

    return (
      <li key={f.id} id={`feature-${f.id.replace('.', '-')}`} className={`${isSub ? 'py-3' : 'py-4'} ${focus === f.id ? 'rounded-[12px] ring-2 ring-[#A6CE39] ring-offset-4' : ''}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${isSub ? 'bg-[#F4F6FA]' : 'bg-[#E8ECF5]'} text-[#2B4373]`}>
              <SettingsIcon name={f.icon} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`font-bold text-[#1B2A4E] ${isSub ? 'text-[13.5px]' : 'text-[14.5px]'}`}>{f.name}</span>
                {unreleased && <SoonChip title="Not built yet; cannot be switched on" />}
                {f.alwaysOn && <span className="inline-flex items-center gap-1 rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]"><Lock className="h-3 w-3" />Always on</span>}
                {!f.alwaysOn && !unreleased && stored && scope !== 'church' && <StateChip source={locked ? 'locked' : stored.source} />}
                {customisedIn > 0 && <span className="rounded-full bg-[#F2F4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C636B]">Customised in {customisedIn} {customisedIn === 1 ? 'branch' : 'branches'}</span>}
                {draft && <span className="rounded-full bg-[#FFF4E5] px-2.5 py-0.5 text-[11px] font-bold text-[#945B12]">Draft: {draft.to === undefined ? 'back to church' : draft.to ? 'on' : 'off'}</span>}
              </div>
              <p className="mt-0.5 text-[12.5px] text-[#5C636B]">{f.description}</p>
              <p className="mt-0.5 text-[12px] text-[#8A919A]">
                Used by {f.usedBy}
                {f.requires?.length ? ` · Needs ${f.requires.map((r) => FEATURE_MAP[r].name).join(' and ')}` : ''}
                {parentOff && switchOn ? ` · Waiting for ${FEATURE_MAP[f.parent!].name}` : ''}
              </p>
              {stored?.source === 'customised' && canEdit && !locked && (
                <button type="button" onClick={() => run(() => stage(f.id, undefined))} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-bold text-[#2B4373] hover:underline">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset to church ({stored.churchValue ? 'on' : 'off'})
                </button>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
            {!f.alwaysOn && <Switch checked={switchOn} onChange={(v) => toggle(f, v)} label={`${f.name} for ${scopeName(scope)}`} disabled={!canEdit || unreleased || locked} />}
            {subs.length > 0 && (
              <button
                type="button"
                aria-expanded={!!expanded}
                aria-controls={`subs-${f.id}`}
                onClick={() => setOpen((o) => ({ ...o, [f.id]: !o[f.id] }))}
                className="inline-flex h-11 items-center gap-1 rounded-[12px] px-2 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F4F6FA]"
              >
                {subs.filter((x) => isFeatureOn(after, x.id, scope)).length} of {subs.length}
                <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                <span className="sr-only">sub features</span>
              </button>
            )}
          </div>
        </div>

        {needs?.id === f.id && (
          <div className="mt-3 rounded-[12px] border border-[#F0A23B]/50 bg-[#FFF8EC] p-4 text-[13px] text-[#6B4410]" role="alert">
            <p className="font-semibold">
              {f.name} needs {needs.missing.map((m) => FEATURE_MAP[m].name).join(' and ')} in {scopeName(scope)}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  run(() => {
                    needs.missing.forEach((m) => stage(m, true));
                    stage(f.id, true);
                    setNeeds(null);
                  })
                }
                className="h-10 rounded-[12px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                {needs.missing.length === 1 ? 'Turn on both' : `Turn on all ${needs.missing.length + 1}`}
              </button>
              <button type="button" onClick={() => setNeeds(null)} className="h-10 rounded-[12px] border border-[#D3D8E0] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">Cancel</button>
            </div>
          </div>
        )}

        {subs.length > 0 && expanded && (
          <ul id={`subs-${f.id}`} className="mt-3 divide-y divide-[#D8DDE5] rounded-[14px] border border-[#D8DDE5] px-4 sm:ml-12">
            {subs.map((x) => row(x, true))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D3D8E0] bg-white px-6 py-4">
        <p className="text-[14px] text-[#363F48]">
          <strong className="text-[#1B2A4E]">{onCount} of {SWITCHABLE_TOP.length}</strong> features on for {scopeName(scope)}
          {state.drafts.some((d) => d.key.startsWith('feature.') && d.scope === scope) && ' (including drafts)'}.
        </p>
        <p className="text-[12.5px] text-[#5C636B]">Feature changes are saved as drafts. Publish them from Review changes.</p>
      </div>
      {error && (
        <p className="flex items-center gap-1.5 rounded-[12px] bg-[#E5534B]/10 p-3 text-[13px] font-semibold text-[#A42E27]" role="alert">
          <AlertTriangle className="h-4 w-4" />
          {error}
        </p>
      )}
      {GROUPS.map((g) => (
        <SCard key={g} title={g}>
          <ul className="gf-list divide-y divide-[#D8DDE5]">{FEATURES.filter((f) => f.group === g && !f.parent).map((f) => row(f))}</ul>
        </SCard>
      ))}

      {turningOff && (
        <TurnOffModal
          featureId={turningOff}
          scope={scope}
          after={after}
          impact={featureImpact(turningOff, scope, groups, tasks)}
          onCancel={() => setTurningOff(null)}
          onConfirm={(alsoOff, owners) =>
            run(() => {
              Object.entries(owners).forEach(([taskId, u]) => reassignTask(taskId, u.name, u.initials, actor.name));
              [turningOff, ...alsoOff].forEach((id) => stage(id, false));
              setTurningOff(null);
            })
          }
        />
      )}
    </>
  );
}

function TurnOffModal({
  featureId,
  scope,
  after,
  impact,
  onCancel,
  onConfirm,
}: {
  featureId: string;
  scope: ScopeId;
  after: Snapshot;
  impact: ReturnType<typeof featureImpact>;
  onCancel: () => void;
  onConfirm: (alsoOff: string[], owners: Record<string, { name: string; initials: string }>) => void;
}) {
  const { state } = useSettings();
  const f = FEATURE_MAP[featureId];
  const alsoOff = dependentClosure(after, featureId, scope);
  // New owners come from people whose roles reach this branch.
  const candidates = accessOf(state).users.filter((u) => u.status === 'Active' && u.assignments.some((a) => a.scope === 'all' || a.branchId === scope));
  const [owners, setOwners] = useState<Record<string, string>>({});
  const setAll = (id: string) => setOwners(Object.fromEntries(impact.tasks.map((t: TaskLike) => [t.id, id])));
  const ready = impact.tasks.every((t) => owners[t.id]);

  return (
    <Modal
      open
      onClose={onCancel}
      title={`Turn off ${f.name} for ${scopeName(scope)}?`}
      description="Here is what changes before anything is saved."
      size="lg"
      eyebrow="Branch features"
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onCancel} className="h-11 rounded-[12px] border border-[#D3D8E0] px-4 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">Keep it on</button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => onConfirm(alsoOff, Object.fromEntries(Object.entries(owners).map(([t, uid]) => { const u = accessOf(state).users.find((x) => x.id === uid)!; return [t, { name: u.name, initials: u.initials }]; })))}
            className="h-11 rounded-[12px] bg-[#1B2A4E] px-5 text-[13px] font-bold text-white hover:bg-[#2B4373] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {alsoOff.length ? `Save draft: turn off ${alsoOff.length + 1}` : 'Save draft'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <ul className="space-y-1.5 text-[14px] text-[#1B2A4E]">
          {impact.lines.map((l) => (
            <li key={l} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2B4373]" />{l}</li>
          ))}
        </ul>

        {alsoOff.length > 0 && (
          <div className="rounded-[12px] border border-[#F0A23B]/50 bg-[#FFF8EC] p-3 text-[13px] text-[#6B4410]">
            {alsoOff.map((d) => FEATURE_MAP[d].name).join(', ')} cannot run without {f.name} and will be turned off too.
          </div>
        )}

        {impact.tasks.length > 0 && (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className="text-[13px] font-bold text-[#1B2A4E]">Give each open task a new owner (required)</p>
              <label className="text-[12.5px] text-[#5C636B]">
                Give all to{' '}
                <select onChange={(e) => e.target.value && setAll(e.target.value)} defaultValue="" className="ml-1 h-10 rounded-[10px] border border-[#D3D8E0] px-2 text-[13px]">
                  <option value="">Choose</option>
                  {candidates.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
            </div>
            <ul className="mt-2 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
              {impact.tasks.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
                  <span><strong className="text-[#1B2A4E]">{t.name}</strong> <span className="text-[#5C636B]">· now with {t.assignedTo}</span></span>
                  <select aria-label={`New owner for ${t.name}`} value={owners[t.id] ?? ''} onChange={(e) => setOwners((o) => ({ ...o, [t.id]: e.target.value }))} className="h-10 rounded-[10px] border border-[#D3D8E0] px-2 text-[13px]">
                    <option value="">Choose a person</option>
                    {candidates.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-[12.5px] text-[#5C636B]">This goes into your drafts. Nothing changes for {scopeName(scope)} until you publish with a reason.</p>
      </div>
    </Modal>
  );
}
