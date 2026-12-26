import { Check } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { accountOf } from '../../member/accounts';
import { decideOffice, useRecords } from '../../member/records';
import { isLive } from '../../settings/access';

/** "Ask about a record" from a member's Giving page reaches the Treasurer only (member portal M7). */
export function GivingQuestionsPanel() {
  const { user } = useSettings();
  const rec = useRecords();
  if (!user.assignments.some((a) => isLive(a) && ['branch-treasurer', 'church-treasurer'].includes(a.roleId))) return null;
  const open = rec.office.filter((o) => o.kind === 'giving' && o.status === 'Sent');
  if (!open.length) return null;
  return (
    <section className="mb-6 rounded-2xl border border-[#DDE0E6] bg-white p-5" aria-label="Questions about giving" data-giving-questions>
      <h2 className="text-[15px] font-bold text-[#1B2A4E]">Members asking about their giving</h2>
      <ul className="mt-2 divide-y divide-[#EEF0F4]">
        {open.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-giving-question={o.id}>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#1B2A4E]">{accountOf(o.userId)?.fullName} · {accountOf(o.userId)?.membershipNo}</p>
              <p className="text-[13px] text-[#5C636B]">{o.note}</p>
            </div>
            <button type="button" onClick={() => decideOffice(o.id, true)} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E]">
              <Check className="h-4 w-4" aria-hidden="true" />Answered
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
