import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Columns3, Copy, PauseCircle, PlayCircle, Plus, Sparkles } from 'lucide-react';
import { Modal } from '../../components/ui';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { branchSummaries } from '../../settings/issues';
import { BRANCH_TYPES, orgOf, templateById, templateUpdate } from '../../settings/org';
import { templateDiff } from '../../settings/templates';
import { BranchType } from '../../settings/branches';
import { accessOf } from '../../settings/access';
import { SETTING_MAP, SETTINGS } from '../../settings/registry';
import { getSetting, isOpenToBranches } from '../../settings/resolver';
import { formatValue, rawAt, ValidationError } from '../../settings/store';
import { BranchId } from '../../settings/types';
import { StatusBadge } from './SettingsOverviewPage';
import { SettingsPageHeader, useSettingsOutlet } from './SettingsLayout';

const BRANCH_SETTINGS = SETTINGS.filter((d) => d.scopes.includes('branch'));

export default function BranchesPage() {
  const { state } = useSettings();
  const { scopeOptions, churchWide } = useSettingsOutlet();
  const [params, setParams] = useSearchParams();
  const [copyFrom, setCopyFrom] = useState<BranchId | null>(null);
  const [statusFor, setStatusFor] = useState<BranchId | null>(null);
  const [adding, setAdding] = useState(false);
  const visible = scopeOptions('branches');
  const rows = useMemo(() => branchSummaries(state, accessOf(state).users).filter(({ b }) => visible.includes(b.id)), [state, visible]);

  const compare = (params.get('compare') ?? '').split(',').filter((x) => rows.some((r) => r.b.id === x)) as BranchId[];
  const setCompare = (ids: BranchId[]) => {
    const next = new URLSearchParams(params);
    if (ids.length) next.set('compare', ids.join(','));
    else next.delete('compare');
    setParams(next, { replace: true });
  };
  const toggleCompare = (id: BranchId) => setCompare(compare.includes(id) ? compare.filter((x) => x !== id) : compare.length < 3 ? [...compare, id] : compare);

  return (
    <>
      <SettingsPageHeader
        title="Branches"
        intro={churchWide ? 'Every branch, the template it started from and how far its setup has come.' : 'Your branch and how far its setup has come.'}
        actions={churchWide && (
          <>
            <Link to="/settings/templates" className={btnGhost}>Branch templates</Link>
            <button type="button" onClick={() => setAdding(true)} className={btnPrimary}><Plus className="h-4 w-4" />Add branch</button>
          </>
        )}
      />

      <SCard>
        {/* Desktop table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="gf-table w-full min-w-[720px] text-left text-[13px]">
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                {churchWide && <th scope="col" className="w-10 py-2 pr-2"><span className="sr-only">Compare</span></th>}
                <th scope="col" className="py-2 pr-3">Branch</th>
                <th scope="col" className="py-2 pr-3">Resident Pastor</th>
                <th scope="col" className="py-2 pr-3">Template</th>
                <th scope="col" className="py-2 pr-3">Features</th>
                <th scope="col" className="py-2 pr-3">Status</th>
                <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {rows.map(({ b, on, customised, pastor, status }) => {
                const update = templateUpdate(state, b.id);
                return (
                  <tr key={b.id} className={b.status === 'Inactive' ? 'text-[#8A919A]' : ''}>
                    {churchWide && (
                      <td className="py-3 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Compare ${b.name}`}
                          checked={compare.includes(b.id)}
                          disabled={!compare.includes(b.id) && compare.length >= 3}
                          onChange={() => toggleCompare(b.id)}
                          className="h-4 w-4 accent-[#1B2A4E]"
                        />
                      </td>
                    )}
                    <td className="py-3 pr-3">
                      <Link to={`/settings/branches/${b.id}`} className="font-bold whitespace-nowrap text-[#1B2A4E] hover:underline">{b.name}</Link>
                      <span className="ml-2 rounded-md bg-[#E8ECF5] px-1.5 py-0.5 text-[11px] font-bold text-[#2B4373]">{b.code}</span>
                      <span className="block text-[12px] text-[#5C636B]">{b.type} · {b.location}</span>
                    </td>
                    <td className="py-3 pr-3">{pastor ?? <span className="font-semibold text-[#A42E27]">Vacant</span>}</td>
                    <td className="py-3 pr-3">
                      <span className="whitespace-nowrap">{templateById(state, b.template)?.name ?? b.template}</span>
                      {update && (
                        <Link to={`/settings/branches/${b.id}?tab=profile&template=review`} className="mt-1 flex w-fit items-center gap-1 rounded-full bg-[#F1F8E0] px-2 py-0.5 text-[11px] font-bold text-[#3F5D0A] ring-1 ring-[#A6CE39] hover:underline">
                          <Sparkles className="h-3 w-3" />
                          Update available
                        </Link>
                      )}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap tabular-nums">
                      {on} of 12
                      <span className="block text-[12px] text-[#5C636B]">{customised} customised</span>
                    </td>
                    <td className="py-3 pr-3"><StatusBadge status={status} /></td>
                    <td className="py-3">
                      <div className="flex justify-end gap-1">
                        <Link to={`/settings/branches/${b.id}`} className="inline-flex h-9 items-center gap-1 rounded-[10px] px-2.5 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F4F6FA]">
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        {churchWide && (
                          <>
                            <button type="button" onClick={() => setCopyFrom(b.id)} aria-label={`Copy settings from ${b.name}`} title="Copy settings to another branch" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#2B4373] hover:bg-[#F4F6FA]">
                              <Copy className="h-4 w-4" />
                            </button>
                            {b.type !== 'Main' && b.status !== 'Setting up' && (
                              <button type="button" onClick={() => setStatusFor(b.id)} aria-label={`${b.status === 'Active' ? 'Deactivate' : 'Reactivate'} ${b.name}`} title={b.status === 'Active' ? 'Deactivate' : 'Reactivate'} className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#2B4373] hover:bg-[#F4F6FA]">
                                {b.status === 'Active' ? <PauseCircle className="h-4 w-4" /> : <PlayCircle className="h-4 w-4" />}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Tablet and phone cards */}
        <ul className="space-y-3 lg:hidden">
          {rows.map(({ b, on, customised, pastor, status }) => (
            <li key={b.id} className="rounded-[14px] border border-[#D3D8E0] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/settings/branches/${b.id}`} className="text-[15px] font-bold text-[#1B2A4E] hover:underline">{b.name}</Link>
                  <p className="text-[12.5px] text-[#5C636B]">{b.code} · {b.type} · {pastor ?? 'No Resident Pastor'}</p>
                </div>
                <StatusBadge status={status} />
              </div>
              <p className="mt-2 text-[12.5px] text-[#363F48]">{templateById(state, b.template)?.name} · Features {on} of 12 · {customised} customised</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/settings/branches/${b.id}`} className={btnGhost}>Open</Link>
                {churchWide && <button type="button" onClick={() => toggleCompare(b.id)} aria-pressed={compare.includes(b.id)} disabled={!compare.includes(b.id) && compare.length >= 3} className={btnGhost}>{compare.includes(b.id) ? 'Comparing' : 'Compare'}</button>}
                {churchWide && <button type="button" onClick={() => setCopyFrom(b.id)} className={btnGhost}>Copy settings</button>}
              </div>
            </li>
          ))}
        </ul>
      </SCard>

      {churchWide && <ComparePanel ids={compare} onClear={() => setCompare([])} />}

      {copyFrom && <CopySettingsModal from={copyFrom} onClose={() => setCopyFrom(null)} />}
      {statusFor && <StatusModal id={statusFor} onClose={() => setStatusFor(null)} />}
      {adding && <AddBranchModal onClose={() => setAdding(false)} />}
    </>
  );
}

/* ---------------- compare ---------------- */

function ComparePanel({ ids, onClear }: { ids: BranchId[]; onClear: () => void }) {
  const { state } = useSettings();
  if (ids.length < 2) {
    return (
      <SCard title="Compare branches">
        <p className="flex items-center gap-2 text-[13.5px] text-[#5C636B]">
          <Columns3 className="h-4 w-4 text-[#2B4373]" />
          {ids.length === 0 ? 'Tick 2 or 3 branches in the table to see only the settings that differ.' : `${scopeName(ids[0])} selected. Tick one or two more.`}
        </p>
      </SCard>
    );
  }
  const diffs = BRANCH_SETTINGS.filter((d) => d.release === 'now').filter((d) => new Set(ids.map((b) => JSON.stringify(getSetting(state, d.key, b).value))).size > 1);
  return (
    <SCard title={`Compare: ${diffs.length} ${diffs.length === 1 ? 'setting differs' : 'settings differ'}`} action={<button type="button" onClick={onClear} className="text-[12.5px] font-bold text-[#2B4373] hover:underline">Clear</button>}>
      {diffs.length === 0 ? (
        <p className="text-[13.5px] text-[#5C636B]">These branches use the same values for every setting.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="gf-table w-full min-w-[560px] text-left text-[13px]">
            <thead className="text-[11.5px] font-bold text-[#8A919A]">
              <tr>
                <th scope="col" className="py-2 pr-3">Setting</th>
                {ids.map((b) => <th key={b} scope="col" className="py-2 pr-3">{scopeName(b)}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8DDE5]">
              {diffs.map((d) => (
                <tr key={d.key}>
                  <th scope="row" className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">
                    {d.label}
                    <span className="block text-[11.5px] font-normal text-[#8A919A]">{d.page === 'features' ? 'Feature' : d.card}</span>
                  </th>
                  {ids.map((b) => {
                    const r = getSetting(state, d.key, b);
                    return (
                      <td key={b} className="py-2.5 pr-3">
                        <span className={r.source === 'customised' ? 'font-bold text-[#1B2A4E]' : 'text-[#5C636B]'}>{formatValue(r.value, d)}</span>
                        <span className="block text-[11px] text-[#8A919A]">{r.source === 'customised' ? 'Customised' : r.source === 'locked' ? 'Set by HQ' : 'From church'}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SCard>
  );
}

/* ---------------- copy settings ---------------- */

function CopySettingsModal({ from, onClose }: { from: BranchId; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const { openReview } = useSettingsOutlet();
  const targets = branchSummaries(state, accessOf(state).users).filter(({ b }) => b.id !== from && b.status === 'Active').map(({ b }) => b.id);
  const [to, setTo] = useState<BranchId[]>([]);
  const [skip, setSkip] = useState<string[]>([]);
  const [done, setDone] = useState<{ saved: number; drafted: number } | null>(null);
  const [error, setError] = useState('');

  // Copy what the source branch customised, plus anything a target customised that the source inherits.
  const rows = BRANCH_SETTINGS.filter((d) => d.release === 'now' && isOpenToBranches(state, d)).filter((d) =>
    to.some((t) => JSON.stringify(rawAt(state, d.key, from)) !== JSON.stringify(rawAt(state, d.key, t))),
  );

  const copy = () => {
    setError('');
    let saved = 0;
    let drafted = 0;
    try {
      rows.filter((d) => !skip.includes(d.key)).forEach((d) =>
        to.forEach((t) => {
          const r = store.stage(d.key, t, rawAt(state, d.key, from), actor);
          if (r === 'saved') saved++;
          if (r === 'drafted') drafted++;
        }),
      );
      setDone({ saved, drafted });
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not copy.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Copy settings from ${scopeName(from)}`}
      description="Choose the branches to copy to, then the settings. Feature and other high impact changes go to your drafts."
      size="lg"
      eyebrow="Branches"
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          {done ? (
            <>
              <button type="button" onClick={onClose} className={btnGhost}>Done</button>
              {done.drafted > 0 && <button type="button" onClick={() => { onClose(); openReview(); }} className={btnDark}>Review changes</button>}
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
              <button type="button" onClick={copy} disabled={!to.length || rows.length === skip.length} className={btnPrimary}>
                Copy {rows.length - skip.filter((k) => rows.some((r) => r.key === k)).length} settings
              </button>
            </>
          )}
        </div>
      }
    >
      {done ? (
        <p className="text-[14px] text-[#1B2A4E]" role="status">
          {done.saved} saved now{done.drafted ? `, ${done.drafted} added to your drafts. Use Review changes to publish them.` : '.'}
        </p>
      ) : (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-[13px] font-bold text-[#1B2A4E]">Copy to</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {targets.map((t) => (
                <label key={t} className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3 text-[13px] font-semibold ${to.includes(t) ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#D3D8E0] text-[#1B2A4E]'}`}>
                  <input type="checkbox" className="sr-only" checked={to.includes(t)} onChange={() => setTo((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))} />
                  {scopeName(t)}
                </label>
              ))}
            </div>
          </fieldset>
          {to.length > 0 && (
            <div>
              <p className="text-[13px] font-bold text-[#1B2A4E]">{rows.length ? 'Settings that will change' : 'Nothing to copy: the values already match.'}</p>
              <ul className="mt-2 max-h-[320px] divide-y divide-[#D8DDE5] overflow-y-auto rounded-[12px] border border-[#D8DDE5]">
                {rows.map((d) => {
                  const v = rawAt(state, d.key, from);
                  return (
                    <li key={d.key}>
                      <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-[13px]">
                        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#1B2A4E]" checked={!skip.includes(d.key)} onChange={() => setSkip((x) => (x.includes(d.key) ? x.filter((k) => k !== d.key) : [...x, d.key]))} />
                        <span>
                          <span className="font-semibold text-[#1B2A4E]">{SETTING_MAP[d.key].label}</span>{' '}
                          <span className="text-[#5C636B]">→ {v === undefined ? `church default (${formatValue(getSetting(state, d.key, 'church').value, d)})` : formatValue(v, d)}</span>
                          {d.risk === 'high' && <span className="ml-2 rounded-full bg-[#FFF4E5] px-2 py-0.5 text-[11px] font-bold text-[#945B12]">Draft</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {error && <p className="text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
        </div>
      )}
    </Modal>
  );
}

/* ---------------- deactivate ---------------- */

function StatusModal({ id, onClose }: { id: BranchId; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const b = branchSummaries(state, accessOf(state).users).find((r) => r.b.id === id)!.b;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const deactivating = b.status === 'Active';
  const save = () => {
    try {
      store.setBranchStatus(id, deactivating ? 'Inactive' : 'Active', reason, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`${deactivating ? 'Deactivate' : 'Reactivate'} ${b.name}?`}
      description={deactivating ? 'Members, giving and history are kept. The branch stops taking new records and leaves pickers and setup checks.' : 'The branch takes new records again with the settings it had.'}
      size="sm"
      eyebrow="Branches"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" onClick={save} disabled={!reason.trim()} className={btnDark}>{deactivating ? 'Deactivate' : 'Reactivate'}</button>
        </div>
      }
    >
      <label className="block">
        <span className="text-[13px] font-bold text-[#1B2A4E]">Reason (required)</span>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-2 w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
      </label>
      {error && <p className="mt-2 text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
    </Modal>
  );
}

/**
 * Add a branch (flow F1): name, code, type and place, then a template. The branch opens in its
 * workspace as "Setting up" and goes live from there once it has a pastor, an admin and working approvals.
 */
function AddBranchModal({ onClose }: { onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const go = useNavigate();
  const templates = orgOf(state).templates;
  const [f, setF] = useState({ name: '', code: '', type: 'Branch' as BranchType, location: '', phone: '', dateOpened: new Date().toISOString().slice(0, 10), template: 'standard' });
  const [errors, setErrors] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const t = templates.find((x) => x.id === f.template);
  const save = () => {
    try {
      const id = store.addBranch(f, actor);
      // Start from the template: its features and rules, the same way Apply template does.
      const rows = templateDiff(store.get(), t!, id);
      rows.forEach((r) => store.stage(r.key, id, getSetting(store.get(), r.key, 'church').value === r.proposed ? undefined : r.proposed, actor));
      store.markTemplate(id, t!.id, t!.version, `Started from ${t!.name}: ${rows.length} settings`, actor);
      onClose();
      go(`/settings/branches/${id}?tab=team`);
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.problems);
      else throw e;
    }
  };
  const field = 'grid gap-1 text-[12.5px] font-bold text-[#363F48]';
  return (
    <Modal open onClose={onClose} title="Add a branch" description="It starts as Setting up. You can leave and come back; it goes live once the checks pass." size="lg"
      footer={<><button type="button" onClick={onClose} className={btnGhost}>Cancel</button><button type="button" onClick={save} className={btnDark}>Add and continue setup</button></>}>
      <div className="grid gap-4 sm:grid-cols-2" data-add-branch>
        <label className={`${field} sm:col-span-2`}>Branch name<input value={f.name} onChange={set('name')} placeholder="Branch 9" className={controlBase} /></label>
        <label className={field}>Code<input value={f.code} onChange={set('code')} placeholder="B9" maxLength={4} className={controlBase} /></label>
        <label className={field}>Type<select value={f.type} onChange={set('type')} className={controlBase}>{BRANCH_TYPES.filter((x) => x !== 'Main').map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className={field}>Where it meets<input value={f.location} onChange={set('location')} placeholder="Town, area" className={controlBase} /></label>
        <label className={field}>Phone<input value={f.phone} onChange={set('phone')} inputMode="tel" className={controlBase} /></label>
        <label className={field}>Date opened<input type="date" value={f.dateOpened} onChange={set('dateOpened')} className={controlBase} /></label>
        <label className={field}>Start from template<select value={f.template} onChange={set('template')} className={controlBase}>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        {t && <p className="text-[12.5px] text-[#5C636B] sm:col-span-2">{t.description}</p>}
        {errors.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-[12px] bg-[#FDECEA] p-3 text-[12.5px] font-semibold text-[#A42E27] sm:col-span-2">{errors.map((x) => <li key={x}>{x}</li>)}</ul>
        )}
      </div>
    </Modal>
  );
}
