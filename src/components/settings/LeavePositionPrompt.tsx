import { useState } from 'react';
import { Modal } from '../ui';
import { btnDark, btnGhost, controlBase } from './settingsUi';
import { useSettings } from '../../context/SettingsContext';
import { useVisitors } from '../../context/VisitorsContext';
import { accessOf, assignmentBranches, assignmentWhere, DEMO_TODAY, isLive, roleOf } from '../../settings/access';
import { scopeName } from '../../settings/branches';
import { ValidationError } from '../../settings/store';
import { BranchId } from '../../settings/types';

const label = 'text-[13px] font-bold text-[#1B2A4E]';

/**
 * When someone leaves a position: offer to end their access in that branch and pass their
 * open follow up work to someone else. Nothing ends without the admin confirming.
 */
export function LeavePositionPrompt({ userId, branchId, title, newHolder, onClose }: { userId: string; branchId: BranchId; title: string; newHolder: string | null; onClose: () => void }) {
  const { state, store, actor } = useSettings();
  const { tasks, reassignTask } = useVisitors();
  const u = accessOf(state).users.find((x) => x.id === userId);
  const roles = (u?.assignments ?? []).map((a, i) => ({ a, i })).filter(({ a }) => isLive(a) && a.scope !== 'all' && assignmentBranches(a).includes(branchId));
  const [ending, setEnding] = useState<number[]>(roles.map((r) => r.i));
  const [endDate, setEndDate] = useState(DEMO_TODAY);
  const open = tasks.filter((t) => t.assignedTo === u?.name && !t.closedOutcome);
  const people = accessOf(state).users.filter((x) => x.status === 'Active' && x.id !== userId && x.assignments.some((a) => isLive(a) && (a.scope === 'all' || assignmentBranches(a).includes(branchId))));
  const [owner, setOwner] = useState(people.find((p) => p.name === newHolder)?.id ?? '');
  const [error, setError] = useState('');
  if (!u) return null;

  const confirm = () => {
    setError('');
    try {
      // End from the highest index down so earlier indexes stay valid.
      [...ending].sort((x, y) => y - x).forEach((i) => store.endAssignment(u.id, i, endDate, `Left ${title} in ${scopeName(branchId)}`, actor));
      const to = people.find((p) => p.id === owner);
      if (to) open.forEach((t) => reassignTask(t.id, to.name, to.initials, actor.name));
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.problems.join(' ') : 'Could not save.');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${u.name} has left ${title}`}
      description={`Do they still need access in ${scopeName(branchId)}?`}
      size="md"
      eyebrow="Team"
      footer={
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className={btnGhost}>Keep their access</button>
          <button type="button" onClick={confirm} disabled={!ending.length && !(open.length && owner)} className={btnDark}>End access and reassign</button>
        </div>
      }
    >
      <div className="space-y-4 text-[13px]">
        {roles.length ? (
          <fieldset>
            <legend className={label}>End these roles</legend>
            <div className="mt-2 space-y-2">
              {roles.map(({ a, i }) => (
                <label key={i} className="flex items-center gap-2 text-[#363F48]">
                  <input type="checkbox" checked={ending.includes(i)} onChange={() => setEnding((e) => (e.includes(i) ? e.filter((x) => x !== i) : [...e, i]))} className="h-4 w-4 accent-[#1B2A4E]" />
                  {roleOf(state, a.roleId)?.name} · {assignmentWhere(a)}
                </label>
              ))}
            </div>
            <label className="mt-3 block"><span className={label}>On</span><input type="date" value={endDate} min={DEMO_TODAY} onChange={(e) => setEndDate(e.target.value)} className={`${controlBase} mt-2`} /></label>
          </fieldset>
        ) : (
          <p className="text-[#5C636B]">They hold no other roles in this branch.</p>
        )}
        {open.length > 0 ? (
          <label className="block">
            <span className={label}>Reassign their {open.length} open follow up {open.length === 1 ? 'task' : 'tasks'} to</span>
            <select value={owner} onChange={(e) => setOwner(e.target.value)} className={`${controlBase} mt-2 w-full`}>
              <option value="">Leave with them for now</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}
            </select>
          </label>
        ) : (
          <p className="text-[#5C636B]">They have no open follow up tasks.</p>
        )}
        {error && <p className="font-semibold text-[#A42E27]" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
