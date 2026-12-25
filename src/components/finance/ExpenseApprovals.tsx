import { useState } from 'react';
import { ReceiptText } from 'lucide-react';
import { useAuthRole } from '../../context/AuthRoleContext';
import { useFinance } from '../../context/FinanceContext';
import { useSettings } from '../../context/SettingsContext';
import { fmtDate, fmtGhs, ledgerName } from '../../data/financeData';
import { expenseSteps } from '../../settings/approvals';

/**
 * Expenses over the limit that are waiting for the person signed in, at their step of the
 * Expense above limit chain (Settings > Approvals). Every step uses this card, including
 * Resident Pastors, who otherwise see summary totals only.
 */
export function ExpenseApprovals({ onDone }: { onDone: (message: string) => void }) {
  const { role } = useAuthRole();
  const { state } = useSettings();
  const { entries, decideExpense } = useFinance();
  const [error, setError] = useState('');
  const mine = entries
    .filter((e) => e.status === 'Pending approval')
    .map((e) => {
      const steps = expenseSteps(state, e);
      const i = e.approvals?.length ?? 0;
      return { e, steps, i, step: steps[i] };
    })
    .filter((x) => x.step?.people.includes(role.personaName));
  if (!mine.length) return null;

  const act = (id: string, approve: boolean, after?: string) => {
    const err = decideExpense(id, approve, role.personaName);
    setError(err);
    if (!err) onDone(!approve ? 'Expense rejected' : after ? `Approved. Now with ${after}` : 'Expense approved and posted');
  };

  return (
    <section className="relative z-10 mx-1 mb-6 rounded-2xl border border-[#F0A23B]/40 bg-white p-5 sm:mx-4" aria-label="Expenses waiting for you">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-[#1B2A4E]">
        <ReceiptText className="h-4 w-4 text-[#8A5A12]" />
        Expenses waiting for you ({mine.length})
      </h2>
      <ul className="gf-list mt-3">
        {mine.map(({ e, steps, i, step }) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block text-[13.5px] font-bold text-[#1B2A4E]">
                {fmtGhs(e.amount)} · {e.payee ?? e.category}
              </span>
              <span className="block text-[12px] text-[#5C636B]">
                {ledgerName(e.ledgerId)} · {fmtDate(e.date)} · recorded by {e.recordedBy} · step {i + 1} of {steps.length}: {step.position}
                {steps[i + 1] ? `, then ${steps.slice(i + 1).map((s) => s.position).join(', then ')}` : ''}
              </span>
            </span>
            <span className="flex gap-2">
              <button type="button" onClick={() => act(e.id, false)} className="h-10 rounded-full border border-[#D3D8E0] px-4 text-[12.5px] font-bold text-[#B03A33] hover:bg-[#FFF5F4]">
                Reject
              </button>
              <button type="button" onClick={() => act(e.id, true, steps[i + 1]?.position)} className="h-10 rounded-full bg-[#A6CE39] px-4 text-[12.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]">
                Approve
              </button>
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#A42E27]">{error}</p>}
    </section>
  );
}
