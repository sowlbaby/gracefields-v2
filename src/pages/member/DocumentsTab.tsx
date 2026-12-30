import { useState } from 'react';
import { Award, ChevronRight, FileCheck2, FileText, LucideIcon, Send } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_TODAY, LEDGERS } from '../../data/financeData';
import { printGivingStatement, printLetter } from '../../components/finance/exportUtils';
import { recordStatement } from '../../ledger/rules';
import { nowAt } from '../../ledger/store';
import { useLedger } from '../../ledger/useLedger';
import { useSettingValue } from '../../settings/useProcessRules';
import { statementSheet } from '../../ledger/view';
import { DocKind, LINK_MINUTES, MemberDoc, docLink, documentsFor } from '../../member/documents';
import { useRecords } from '../../member/records';
import { useMemberAccount } from '../../member/useMemberApp';
import { EmptyState } from '../../components/pwa';
import { Note, card } from '../../components/member/memberUi';

const YEAR = DEMO_TODAY.slice(0, 4);
const ICON: Record<DocKind, LucideIcon> = { statement: FileText, certificate: Award, transfer: Send, consent: FileCheck2 };

/** M9, T9: my documents, after the PIN. Each opening makes a short lived link. */
export function DocumentsTab({ person, withGiving }: { person: { id: string; fullName: string; membershipNo?: string; branchId?: string }; withGiving: boolean }) {
  const a = useMemberAccount();
  const rec = useRecords();
  const { receipts, pledges, campaigns } = useFinance();
  const signatory = useSettingValue<string>('finance.statementSignatory') || undefined;
  const { state, ctx, run, read } = useLedger();
  const [note, setNote] = useState('');
  const consents = rec.consents[a.userId] ?? [];
  const docs = documentsFor(a, YEAR, withGiving, consents);

  const open = (d: MemberDoc) => {
    const link = docLink(d);
    // SERVER: fetch link.url; it refuses after it expires. The prototype builds the document here and keeps nothing.
    if (!link.valid()) return setNote('That link has expired. Open the document again.');
    const ref = `${d.id.toUpperCase()}-${(person.membershipNo ?? person.id).replace(/[^A-Z0-9]/gi, '').slice(-6)}`;
    if (d.kind === 'statement') {
      const [from, to] = [`${YEAR}-01-01`, `${YEAR}-12-31`];
      run(recordStatement(read(), person.id, from, to, { name: person.fullName, personId: person.id, role: 'member' }, ctx(), nowAt()));
      printGivingStatement({ church: receipts.header, signatory, member: person.fullName, membershipNo: person.membershipNo, branch: LEDGERS.find((l) => l.id === person.branchId)?.name, ...statementSheet(state, person.id, from, to, { pledges, campaigns }) });
    } else
      printLetter({
        church: receipts.header,
        title: d.title,
        to: person.fullName,
        reference: ref,
        lines: d.kind === 'consent' && d.id === 'consent-app' ? consents.map((c) => `${new Date(c.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}: ${c.text}`) : [d.detail],
      });
    setNote(`Opened. The link works for ${LINK_MINUTES} minutes.`);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-documents>
      {note && <Note>{note}</Note>}
      {docs.length ? (
        <ul className={`${card} divide-y divide-p-line overflow-hidden`}>
          {docs.map((d) => {
            const Icon = ICON[d.kind];
            return (
              <li key={d.id}>
                <button type="button" onClick={() => open(d)} className="p-press flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-p-navy" data-doc={d.id}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue text-p-navy"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-p-body font-semibold text-p-navy">{d.title}</span>
                    <span className="block text-p-label font-medium text-p-quiet">{d.detail}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-p-quiet" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="No documents yet" detail="Statements, certificates and letters show here." />
      )}
      <p className="text-p-label font-medium text-p-quiet">Documents open as a page you can print or save as PDF. Nothing is kept on this phone.</p>
    </div>
  );
}
