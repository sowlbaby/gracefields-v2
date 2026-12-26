import { useState } from 'react';
import { Check, Smartphone, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { usePeople } from '../../context/PeopleContext';
import { accountOf } from '../../member/accounts';
import { APPROVAL_FIELDS, decideChange, decideFamily, decideOffice, useRecords } from '../../member/records';

/**
 * Requests from the member app for the Church Secretary: profile changes, household changes, data copies,
 * account closing and attendance corrections. Approving a profile change updates the record.
 */
export function MemberRequestsPanel() {
  const { user } = useSettings();
  const { people, updatePerson } = usePeople();
  const rec = useRecords();
  const [refusing, setRefusing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  if (!user.assignments.some((a) => a.roleId === 'branch-admin')) return null;

  const changes = rec.changes.filter((c) => c.status === 'Sent');
  const family = rec.family.filter((f) => f.status === 'Sent');
  // Giving questions go to the Treasurer (GivingQuestionsPanel), never here.
  const office = rec.office.filter((o) => o.status === 'Sent' && o.kind !== 'giving');
  if (!changes.length && !family.length && !office.length) return null;

  const approve = (id: string) => {
    const c = rec.changes.find((x) => x.id === id)!;
    decideChange(id, true);
    // Kofi's People record follows his approved change.
    const record = c.userId === 'u-agyemang' ? people.find((p) => p.id === 'p-5') : undefined;
    if (record) {
      const patch = c.field === 'fullName' ? { fullName: c.to } : c.field === 'marital' ? { maritalStatus: c.to } : c.field === 'branch' ? { branchName: c.to } : {};
      if (Object.keys(patch).length) updatePerson(record.id, patch, user.name, `Approved member app change: ${c.field}`);
    }
  };
  const refuse = (id: string) => {
    const why = decideChange(id, false, reason);
    if (why) return setError(why);
    setRefusing(null);
    setReason('');
    setError('');
  };
  const btn = 'inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold';

  return (
    <section className="gf-card p-5" aria-label="Requests from the member app" data-member-requests>
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]"><Smartphone className="h-4 w-4 text-[#2B4373]" aria-hidden="true" />Requests from the member app</h2>
      <ul className="mt-3 divide-y divide-[#E3E7EE]">
        {changes.map((c) => (
          <li key={c.id} className="py-3" data-member-request={c.id}>
            <p className="text-[14px] font-semibold text-[#1B2A4E]">{accountOf(c.userId)?.fullName}: change {APPROVAL_FIELDS.find((f) => f.id === c.field)!.label.toLowerCase()}</p>
            <p className="text-[13px] text-[#5C636B]">From “{c.from}” to “{c.to}”</p>
            {refusing === c.id ? (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="flex-1 text-[12px] font-bold text-[#1B2A4E]">Reason the member will see
                  <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-10 w-full rounded-[10px] border border-[#DDE0E6] px-3 text-[14px] font-normal" data-refuse-reason />
                </label>
                <button type="button" onClick={() => refuse(c.id)} className={`${btn} bg-[#1B2A4E] text-white`} data-refuse-send>Send</button>
                <button type="button" onClick={() => setRefusing(null)} className={`${btn} border border-[#DDE0E6]`}>Cancel</button>
                {error && <p role="alert" className="w-full text-[13px] font-semibold text-[#A42E27]">{error}</p>}
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => approve(c.id)} className={`${btn} bg-[#A6CE39] text-[#1B2A4E]`} data-approve><Check className="h-4 w-4" aria-hidden="true" />Approve</button>
                <button type="button" onClick={() => { setRefusing(c.id); setReason(''); setError(''); }} className={`${btn} border border-[#DDE0E6] text-[#1B2A4E]`} data-refuse><X className="h-4 w-4" aria-hidden="true" />Not approve</button>
              </div>
            )}
          </li>
        ))}
        {family.map((f) => (
          <li key={f.id} className="py-3" data-member-request={f.id}>
            <p className="text-[14px] font-semibold text-[#1B2A4E]">{accountOf(f.userId)?.fullName}: {f.kind === 'add' ? 'add' : 'remove'} {f.person}{f.relation ? ` (${f.relation})` : ''} {f.kind === 'add' ? 'to' : 'from'} household</p>
            {f.needsAgreeFrom && <p className="text-[13px] text-[#5C636B]">{accountOf(f.needsAgreeFrom)?.fullName} agreed.</p>}
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => decideFamily(f.id, true)} className={`${btn} bg-[#A6CE39] text-[#1B2A4E]`}><Check className="h-4 w-4" aria-hidden="true" />Approve</button>
              <button type="button" onClick={() => decideFamily(f.id, false)} className={`${btn} border border-[#DDE0E6] text-[#1B2A4E]`}><X className="h-4 w-4" aria-hidden="true" />Not approve</button>
            </div>
          </li>
        ))}
        {office.map((o) => (
          <li key={o.id} className="py-3" data-member-request={o.id}>
            <p className="text-[14px] font-semibold text-[#1B2A4E]">{accountOf(o.userId)?.fullName}: {o.kind === 'data-copy' ? 'asked for a copy of their data' : o.kind === 'close-account' ? 'asked to close their account' : 'says an attendance record looks wrong'}</p>
            {o.note && <p className="text-[13px] text-[#5C636B]">{o.note}</p>}
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => decideOffice(o.id, true)} className={`${btn} bg-[#A6CE39] text-[#1B2A4E]`}><Check className="h-4 w-4" aria-hidden="true" />Done</button>
              <button type="button" onClick={() => decideOffice(o.id, false)} className={`${btn} border border-[#DDE0E6] text-[#1B2A4E]`}><X className="h-4 w-4" aria-hidden="true" />Not approve</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
