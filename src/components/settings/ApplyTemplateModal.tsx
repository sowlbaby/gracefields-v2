import { useMemo, useState } from 'react';
import { Modal } from '../ui';
import { btnDark, btnGhost, controlBase } from './settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { scopeName } from '../../settings/branches';
import { branchView, orgOf } from '../../settings/org';
import { SETTING_MAP } from '../../settings/registry';
import { getSetting } from '../../settings/resolver';
import { ROLE_BY_ID } from '../../settings/roles';
import { formatValue, ValidationError } from '../../settings/store';
import { templateDiff } from '../../settings/templates';
import { BranchId } from '../../settings/types';

/**
 * Apply a template to an existing branch: one row per difference, each accepted or skipped.
 * Accepted feature changes go to drafts; nothing changes silently.
 */
export function ApplyTemplateModal({ branchId, initialTemplate, onClose, onDrafted }: { branchId: BranchId; initialTemplate?: string; onClose: () => void; onDrafted?: () => void }) {
  const { state, store, actor } = useSettings();
  const templates = orgOf(state).templates;
  const b = branchView(state, branchId);
  const [templateId, setTemplateId] = useState(initialTemplate ?? b.template);
  const t = templates.find((x) => x.id === templateId) ?? templates[0];
  const rows = useMemo(() => templateDiff(state, t, branchId), [state, t, branchId]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [error, setError] = useState('');
  const accepted = rows.filter((r) => !skipped.includes(r.key));

  const apply = () => {
    setError('');
    try {
      let drafted = 0;
      accepted.forEach((r) => {
        // Taking the church value means inheriting it again.
        const to = getSetting(state, r.key, 'church').value === r.proposed ? undefined : r.proposed;
        if (store.stage(r.key, branchId, to, actor) === 'drafted') drafted++;
      });
      store.markTemplate(branchId, t.id, t.version, `Accepted ${accepted.length}, skipped ${rows.length - accepted.length} changes`, actor);
      onClose();
      if (drafted) onDrafted?.();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not apply the template.');
    }
  };

  const groups = [...new Set(rows.map((r) => r.group))];
  const same = t.id === b.template && t.version === b.templateVersion;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Apply a template to ${scopeName(branchId)}`}
      description="Compare the branch with the template, then keep or skip each change."
      size="lg"
      eyebrow="Branch templates"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-[#5C636B]">{accepted.length} of {rows.length} changes kept. Feature changes go to your drafts.</p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
            <button type="button" onClick={apply} disabled={rows.length === 0 && same} className={btnDark}>
              {rows.length === 0 ? 'Mark as up to date' : accepted.length === 0 ? 'Skip all, mark as reviewed' : `Apply ${accepted.length} ${accepted.length === 1 ? 'change' : 'changes'}`}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className="text-[13px] font-bold text-[#1B2A4E]">Template</span>
          <select value={t.id} onChange={(e) => { setTemplateId(e.target.value); setSkipped([]); }} className={`${controlBase} mt-2 w-full`}>
            {templates.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} (version {x.version}){x.id === b.template ? `, in use: version ${b.templateVersion}` : ''}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-[12.5px] text-[#5C636B]">{t.description}</span>
        </label>

        {rows.length === 0 ? (
          <p className="rounded-[12px] bg-[#F4F6FA] p-3 text-[13.5px] text-[#363F48]">{scopeName(branchId)} already matches {t.name}.</p>
        ) : (
          groups.map((g) => (
            <fieldset key={g}>
              <legend className="text-[12px] font-bold text-[#8A919A]">{g}</legend>
              <ul className="mt-1 divide-y divide-[#D8DDE5] rounded-[12px] border border-[#D8DDE5]">
                {rows.filter((r) => r.group === g).map((r) => {
                  const keep = !skipped.includes(r.key);
                  return (
                    <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[13px]">
                      <span className="min-w-0">
                        <span className="font-semibold text-[#1B2A4E]">{r.label}</span>
                        <span className="block text-[12.5px] text-[#5C636B]">
                          Now {formatValue(r.current, SETTING_MAP[r.key])} → template {formatValue(r.proposed, SETTING_MAP[r.key])}
                        </span>
                      </span>
                      <span className="inline-flex rounded-full bg-[#F4F6FA] p-1" role="radiogroup" aria-label={`${r.label}: keep or skip`}>
                        {(['Keep', 'Skip'] as const).map((opt) => {
                          const on = opt === 'Keep' ? keep : !keep;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => setSkipped((s) => (opt === 'Skip' ? [...new Set([...s, r.key])] : s.filter((k) => k !== r.key)))}
                              className={`h-8 rounded-full px-3 text-[12px] font-bold ${on ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B]'}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))
        )}

        <div className="rounded-[12px] bg-[#F4F6FA] p-3 text-[12.5px] text-[#5C636B]">
          <p><strong className="text-[#1B2A4E]">Roles in this template:</strong> {t.roles.map((r) => ROLE_BY_ID[r]?.name ?? r).join(', ')}. Assign people to them in the Team tab.</p>
          {(t.currency || t.timeZone) && <p className="mt-1"><strong className="text-[#1B2A4E]">Region:</strong> {[t.currency, t.timeZone].filter(Boolean).join(' · ')}</p>}
        </div>
        {error && <p className="text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
