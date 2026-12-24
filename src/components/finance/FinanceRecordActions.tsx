import { CheckCircle2, ClipboardList, Plus, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthRole } from '../../context/AuthRoleContext';
import { LevelView } from '../../data/financeData';
import { RecordExpenseDrawer } from './RecordExpenseDrawer';
import { RecordIncomeDrawer } from './RecordIncomeDrawer';
import { financeAccess } from './financeAccess';
import { heroGhostButtonClass, heroPrimaryButtonClass } from './financeUi';

/** Hero buttons for recording. Only shown when the role types into the ledger being viewed (or Church wide, which records into HQ). */
export function FinanceRecordActions({
  view,
  onSaved,
  open,
  onOpenChange,
}: {
  view: LevelView;
  onSaved: (msg: string) => void;
  /** Lets a page open a drawer itself, e.g. from ?record=income. */
  open?: 'income' | 'expense' | null;
  onOpenChange?: (o: 'income' | 'expense' | null) => void;
}) {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const navigate = useNavigate();
  const [own, setOwn] = useState<'income' | 'expense' | null>(null);
  const drawer = open !== undefined ? open : own;
  const setDrawer = onOpenChange ?? setOwn;

  const ledger = access?.recordLedger;
  if (!ledger || !(view === 'church' || view === ledger)) return null;
  const common = { ledgerId: ledger, canChangeLedger: ledger === 'hq', by: role.personaName, onSaved, onClose: () => setDrawer(null) };

  // Phones: Record income and Record expense side by side, Collection sheet full width underneath.
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
      {ledger !== 'hq' && (
        <button type="button" onClick={() => navigate('/finance/collections?new=1')} className={`${heroGhostButtonClass} order-last col-span-2 justify-center sm:order-none`}>
          <ClipboardList className="h-4 w-4" />
          Collection sheet
        </button>
      )}
      <button type="button" aria-label="Record expense" onClick={() => setDrawer('expense')} className={`${heroGhostButtonClass} justify-center whitespace-nowrap`}>
        <ReceiptText className="h-4 w-4" />
        <span className="sm:hidden">Expense</span>
        <span className="hidden sm:inline">Record expense</span>
      </button>
      <button type="button" aria-label="Record income" onClick={() => setDrawer('income')} className={`${heroPrimaryButtonClass} order-first justify-center whitespace-nowrap sm:order-none`}>
        <Plus className="h-4 w-4" strokeWidth={2.6} />
        <span className="sm:hidden">Income</span>
        <span className="hidden sm:inline">Record income</span>
      </button>
      <RecordIncomeDrawer open={drawer === 'income'} {...common} />
      <RecordExpenseDrawer open={drawer === 'expense'} {...common} />
    </div>
  );
}

export function FinanceToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A6CE39]" />
      <span className="truncate">{message}</span>
    </div>
  );
}
