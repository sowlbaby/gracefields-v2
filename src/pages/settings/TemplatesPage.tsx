import { useState } from 'react';
import { Copy, Pencil, Plus, Sparkles } from 'lucide-react';
import { Modal } from '../../components/ui';
import { ApplyTemplateModal } from '../../components/settings/ApplyTemplateModal';
import { btnDark, btnGhost, btnPrimary, controlBase, SCard } from '../../components/settings/settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { FEATURE_MAP, FEATURES, SWITCHABLE_TOP, subFeatures } from '../../settings/features';
import { branchesOf, orgOf } from '../../settings/org';
import { SETTING_MAP } from '../../settings/registry';
import { ROLE_CATALOGUE } from '../../settings/roles';
import { formatValue, ValidationError } from '../../settings/store';
import { TEMPLATE_RULE_KEYS, TemplateDef } from '../../settings/templates';
import { BranchId } from '../../settings/types';
import { SettingsPageHeader, useSettingsOutlet } from './SettingsLayout';

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function TemplatesPage() {
  const { state } = useSettings();
  const { openReview } = useSettingsOutlet();
  const templates = orgOf(state).templates;
  const branches = branchesOf(state);
  const [editing, setEditing] = useState<TemplateDef | 'new' | null>(null);
  const [applyFor, setApplyFor] = useState<TemplateDef | null>(null);
  const [applyBranch, setApplyBranch] = useState<BranchId | null>(null);

  return (
    <>
      <SettingsPageHeader
        title="Branch templates"
        intro="Starting setups for new and existing branches. Updating a template never changes a branch silently."
        actions={
          <button type="button" onClick={() => setEditing('new')} className={btnPrimary}>
            <Plus className="h-4 w-4" />
            New template
          </button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {templates.map((t) => {
          const using = branches.filter((b) => b.template === t.id);
          const behind = using.filter((b) => b.templateVersion < t.version);
          const on = SWITCHABLE_TOP.filter((f) => t.features[f.id]).length;
          return (
            <SCard
              key={t.id}
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {t.name}
                  <span className="rounded-full bg-[#E8ECF5] px-2 py-0.5 text-[11px] font-bold text-[#2B4373]">Version {t.version}</span>
                </span>
              }
              action={
                <span className="flex gap-1">
                  <button type="button" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`} title="Edit" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#2B4373] hover:bg-[#F4F6FA]"><Pencil className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setEditing({ ...t, id: '', name: `${t.name} copy`, builtIn: false })} aria-label={`Duplicate ${t.name}`} title="Duplicate" className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#2B4373] hover:bg-[#F4F6FA]"><Copy className="h-4 w-4" /></button>
                </span>
              }
            >
              <p className="text-[13.5px] text-[#363F48]">{t.description}</p>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
                <div><dt className="text-[11.5px] font-bold text-[#8A919A]">Features</dt><dd className="font-bold text-[#1B2A4E]">{on} of 12</dd></div>
                <div><dt className="text-[11.5px] font-bold text-[#8A919A]">Roles</dt><dd className="font-bold text-[#1B2A4E]">{t.roles.length}</dd></div>
                <div><dt className="text-[11.5px] font-bold text-[#8A919A]">Rules</dt><dd className="font-bold text-[#1B2A4E]">{Object.keys(t.rules).length}</dd></div>
              </dl>
              <p className="mt-4 text-[12.5px] text-[#5C636B]">
                {using.length ? `Used by ${using.map((b) => b.name).join(', ')}.` : 'No branch uses it yet.'} Updated {fmt(t.updatedAt)} by {t.updatedBy}.
              </p>
              {behind.length > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#3F5D0A]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Update available for {behind.map((b) => b.name).join(', ')}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {behind.map((b) => (
                  <button key={b.id} type="button" onClick={() => { setApplyFor(t); setApplyBranch(b.id); }} className={btnGhost}>Review for {b.name}</button>
                ))}
                <button type="button" onClick={() => { setApplyFor(t); setApplyBranch(null); }} className={btnGhost}>Apply to a branch</button>
              </div>
            </SCard>
          );
        })}
      </div>

      {editing && <TemplateEditor initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {applyFor && !applyBranch && (
        <Modal open onClose={() => setApplyFor(null)} title={`Apply ${applyFor.name}`} description="Choose the branch. You will see every difference before anything changes." size="sm" eyebrow="Branch templates">
          <ul className="space-y-1">
            {branches.filter((b) => b.status === 'Active').map((b) => (
              <li key={b.id}>
                <button type="button" onClick={() => setApplyBranch(b.id)} className="flex h-11 w-full items-center justify-between rounded-[12px] px-3 text-left text-[14px] font-semibold text-[#1B2A4E] hover:bg-[#F4F6FA]">
                  {b.name}
                  <span className="text-[12px] font-normal text-[#5C636B]">{templates.find((x) => x.id === b.template)?.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {applyFor && applyBranch && (
        <ApplyTemplateModal branchId={applyBranch} initialTemplate={applyFor.id} onClose={() => { setApplyFor(null); setApplyBranch(null); }} onDrafted={openReview} />
      )}
    </>
  );
}

/* ---------------- editor ---------------- */

function TemplateEditor({ initial, onClose }: { initial: TemplateDef | null; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const base = initial ?? orgOf(state).templates.find((t) => t.id === 'standard')!;
  const [t, setT] = useState<TemplateDef>(initial ?? { ...base, id: '', name: '', description: '', builtIn: false });
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const isNew = !t.id;
  const releasedTop = FEATURES.filter((f) => !f.parent && !f.alwaysOn && f.release === 'now');

  const setFeature = (id: string, on: boolean) => {
    const next = { ...t.features, [id]: on };
    // Turning a parent off turns its sub features off too, so the template stays consistent.
    if (!on) subFeatures(id).forEach((s) => (next[s.id] = false));
    if (on && FEATURE_MAP[id].parent) next[FEATURE_MAP[id].parent!] = true;
    setT({ ...t, features: next });
  };

  const save = () => {
    setError('');
    try {
      const id = t.id || `tpl-${t.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      store.saveTemplate({ ...t, id }, reason, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? 'New template' : `Edit ${initial?.name}`}
      description={isNew ? 'Start from the values below and change what this kind of branch needs.' : `Saving creates version ${t.version + 1}. Branches using it see "Update available" and choose what to take.`}
      size="lg"
      eyebrow="Branch templates"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {error && <p className="mr-auto text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" onClick={save} disabled={!t.name.trim() || !reason.trim()} className={btnDark}>{isNew ? 'Create template' : 'Save new version'}</button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Name</span>
            <input value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} className={`${controlBase} mt-2 w-full`} />
          </label>
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Description</span>
            <input value={t.description} onChange={(e) => setT({ ...t, description: e.target.value })} className={`${controlBase} mt-2 w-full`} />
          </label>
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Currency (optional)</span>
            <input value={t.currency ?? ''} onChange={(e) => setT({ ...t, currency: e.target.value.toUpperCase() || undefined })} placeholder="GHS" maxLength={3} className={`${controlBase} mt-2 w-full`} />
          </label>
          <label className="block">
            <span className="text-[13px] font-bold text-[#1B2A4E]">Time zone (optional)</span>
            <input value={t.timeZone ?? ''} onChange={(e) => setT({ ...t, timeZone: e.target.value || undefined })} placeholder="Africa/Accra" className={`${controlBase} mt-2 w-full`} />
          </label>
        </div>

        <fieldset>
          <legend className="text-[13px] font-bold text-[#1B2A4E]">Features</legend>
          <ul className="mt-2 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
            {releasedTop.map((f) => {
              const subs = subFeatures(f.id).filter((x) => x.release === 'now');
              return (
                <li key={f.id} className="px-3 py-2.5">
                  <label className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#1B2A4E]">
                    <input type="checkbox" checked={!!t.features[f.id]} onChange={(e) => setFeature(f.id, e.target.checked)} className="h-4 w-4 accent-[#1B2A4E]" />
                    {f.name}
                  </label>
                  {subs.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 pl-6">
                      {subs.map((x) => (
                        <label key={x.id} className="inline-flex items-center gap-1.5 text-[12.5px] text-[#363F48]">
                          <input type="checkbox" checked={!!t.features[x.id]} onChange={(e) => setFeature(x.id, e.target.checked)} className="h-3.5 w-3.5 accent-[#1B2A4E]" />
                          {x.name}
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>

        <fieldset>
          <legend className="text-[13px] font-bold text-[#1B2A4E]">Rules</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {TEMPLATE_RULE_KEYS.map((key) => {
              const def = SETTING_MAP[key];
              const has = key in t.rules;
              return (
                <div key={key} className="rounded-[12px] border border-[#D8DDE5] p-3">
                  <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
                    <input
                      type="checkbox"
                      checked={has}
                      onChange={(e) => {
                        const rules = { ...t.rules };
                        if (e.target.checked) rules[key] = def.default;
                        else delete rules[key];
                        setT({ ...t, rules });
                      }}
                      className="h-4 w-4 accent-[#1B2A4E]"
                    />
                    {def.label}
                  </label>
                  {has ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        aria-label={`${def.label} value`}
                        value={Number(t.rules[key])}
                        min={def.min}
                        max={def.max}
                        onChange={(e) => setT({ ...t, rules: { ...t.rules, [key]: Number(e.target.value) } })}
                        className={`${controlBase} w-28`}
                      />
                      <span className="text-[12.5px] text-[#5C636B]">{def.unit}</span>
                    </div>
                  ) : (
                    <p className="mt-1 text-[12px] text-[#8A919A]">Not set: branches keep the church default ({formatValue(def.default, def)}).</p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-[13px] font-bold text-[#1B2A4E]">Roles</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROLE_CATALOGUE.filter((r) => r.level !== 'Church').map((r) => {
              const on = t.roles.includes(r.id);
              return (
                <label key={r.id} className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-[12.5px] font-semibold ${on ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white' : 'border-[#D3D8E0] text-[#1B2A4E]'}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => setT({ ...t, roles: on ? t.roles.filter((x) => x !== r.id) : [...t.roles, r.id] })} />
                  {r.name}
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Reason (required)</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="mt-2 w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />
        </label>
        {!isNew && <p className="text-[12.5px] text-[#5C636B]">Branches using {initial?.name}: {branchesOf(state).filter((b) => b.template === t.id).map((b) => scopeName(b.id)).join(', ') || 'none'}.</p>}
      </div>
    </Modal>
  );
}
