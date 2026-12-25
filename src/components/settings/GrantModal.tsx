import { useState } from 'react';
import { Modal } from '../ui';
import { btnGhost, btnPrimary, controlBase } from './settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { accessOf, DEMO_TODAY, grantProblems, SENSITIVE_LABELS } from '../../settings/access';
import { BRANCH_REGISTRY } from '../../settings/branches';
import { ValidationError } from '../../settings/store';
import { BranchId, SensitiveResource } from '../../settings/types';

const RESOURCES = Object.keys(SENSITIVE_LABELS) as SensitiveResource[];

/**
 * Sensitive access is granted to a named person with a reason, an optional end date and an
 * approver. It is never part of a role and never copied when a role is duplicated.
 */
export function GrantModal({ userIds, initialUser, onClose }: { userIds?: string[]; initialUser?: string; onClose: () => void }) {
  const { state, store, actor, user } = useSettings();
  const users = accessOf(state).users.filter((u) => u.status !== 'Suspended' && (!userIds || userIds.includes(u.id)));
  const [userId, setUserId] = useState(initialUser ?? '');
  const [resource, setResource] = useState<SensitiveResource>('prayer.private');
  const [scope, setScope] = useState<'all' | BranchId>('all');
  const [reason, setReason] = useState('');
  const [end, setEnd] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [error, setError] = useState('');
  const approvers = accessOf(state).users.filter((u) => u.status === 'Active' && u.id !== userId && u.assignments.some((a) => a.scope === 'all'));
  const problems = grantProblems(state, user, { userId, resource, scope, reason, approvedBy });
  const blocking = problems.filter((p) => !/^(Choose|A reason)/.test(p));

  const save = () => {
    setError('');
    try {
      store.grantSensitive({ userId, resource, scope, reason, approvedBy, start: DEMO_TODAY, end: end || undefined }, actor);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not grant access.');
    }
  };

  const label = 'text-[13px] font-bold text-[#1B2A4E]';
  return (
    <Modal
      open
      onClose={onClose}
      title="Grant sensitive access"
      description="Given to one named person, with a reason and an approver. Roles never include it."
      size="md"
      eyebrow="Sensitive access"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="button" onClick={save} disabled={problems.length > 0} className={btnPrimary}>Grant access</button>
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className={label}>Person</span>
          <select value={userId} onChange={(e) => setUserId(e.target.value)} className={`${controlBase} mt-2 w-full`}>
            <option value="">Choose a person</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.title}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Information</span>
            <select value={resource} onChange={(e) => setResource(e.target.value as SensitiveResource)} className={`${controlBase} mt-2 w-full`}>
              {RESOURCES.map((r) => <option key={r} value={r}>{SENSITIVE_LABELS[r]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={label}>Where</span>
            <select value={scope} onChange={(e) => setScope(e.target.value as 'all' | BranchId)} className={`${controlBase} mt-2 w-full`}>
              <option value="all">Every branch</option>
              {BRANCH_REGISTRY.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={label}>Reason</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Why this person needs it" className={`${controlBase} mt-2 h-auto w-full py-2`} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Approved by</span>
            <select value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)} className={`${controlBase} mt-2 w-full`}>
              <option value="">Choose the approver</option>
              {approvers.map((u) => <option key={u.id} value={u.name}>{u.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={label}>Ends on (optional)</span>
            <input type="date" value={end} min={DEMO_TODAY} onChange={(e) => setEnd(e.target.value)} className={`${controlBase} mt-2 w-full`} />
          </label>
        </div>
        {blocking.length > 0 && (
          <ul className="space-y-1 rounded-[12px] border border-[#F3C9C5] bg-[#FFF5F4] p-3 text-[13px] font-semibold text-[#A42E27]" role="alert">
            {blocking.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        {error && <p className="text-[13px] font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
