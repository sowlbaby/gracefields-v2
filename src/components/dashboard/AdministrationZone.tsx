import { useMemo } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CalendarRange,
  ChevronRight,
  Clock,
  FolderLock,
  ListChecks,
  MailCheck,
  Package,
  ShieldCheck,
  Smartphone,
  UsersRound,
} from 'lucide-react';
import {
  isChurchWideUser,
  userBranchIds,
  userHasHqAccess,
  visibleDocs,
} from '../../admin/access';
import { daysUntil } from '../../admin/fileService';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { BranchId } from '../../settings/types';
import { CardHeader } from './ZonePrimitives';

export function useAdminSummary(selectedBranchId?: string) {
  const { user } = useSettings();
  const {
    docs,
    letters,
    certificates,
    actionItems,
    compliance,
    contracts,
    loans,
    faults,
    supplies,
    bookings,
    disposals,
    meetings,
  } = useAdmin();

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);

  const canSeeScope = (b: string) => {
    const allowed = churchWide || (b === 'hq' ? hasHq : myBranches.includes(b as BranchId));
    if (!allowed) return false;
    if (selectedBranchId && selectedBranchId !== 'all') {
      return b === selectedBranchId;
    }
    return true;
  };

  return useMemo(() => {
    // Filter strictly BEFORE counting.
    const liveDocs = visibleDocs(user, docs).filter((d) => {
      if (d.status === 'Bin') return false;
      if (selectedBranchId && selectedBranchId !== 'all') {
        if (d.scope === 'branch') return d.branchId === selectedBranchId;
        if (d.scope === 'hq') return selectedBranchId === 'hq';
      }
      return true;
    });

    const docReviewCount = liveDocs.filter((d) => d.status === 'Needs review').length;
    const pendingLetters = letters.filter((l) => l.status === 'Pending' && canSeeScope(l.branchId)).length;
    const pendingCerts = certificates.filter((c) => c.status === 'Pending' && canSeeScope(c.branchId)).length;
    const pendingBookings = bookings.filter((b) => b.status === 'Pending' && canSeeScope(b.branchId)).length;
    const pendingDisposals = disposals.filter((d) => d.status === 'Pending' && canSeeScope(d.branchId)).length;
    const needsApproval = docReviewCount + pendingLetters + pendingCerts + pendingBookings + pendingDisposals;

    const overdueActions = actionItems.filter((a) => {
      if (a.status === 'Done' || !canSeeScope(a.branchId)) return false;
      const d = daysUntil(a.dueDate);
      return d !== null && d < 0;
    }).length;
    const overdueCompliance = compliance.filter((c) => {
      if (c.status === 'Renewed' || !canSeeScope(c.branchId)) return false;
      const d = daysUntil(c.dueDate);
      return d !== null && d < 0;
    }).length;
    const activeLoans = loans.filter((l) => l.status === 'Out' && canSeeScope(l.branchId));
    const overdueLoans = activeLoans.filter((l) => {
      const d = daysUntil(l.dueBack);
      return d !== null && d < 0;
    }).length;
    const urgentFaults = faults.filter(
      (f) => f.status !== 'Resolved' && f.severity === 'Urgent' && canSeeScope(f.branchId),
    ).length;
    const lowStock = supplies.filter((s) => s.quantity <= s.reorderLevel && canSeeScope(s.branchId)).length;

    const expiringDocs = liveDocs.filter((d) => {
      const n = daysUntil(d.expiryDate);
      return n !== null && n <= 60;
    }).length;
    const expiringCompliance = compliance.filter((c) => {
      if (c.status === 'Renewed' || !canSeeScope(c.branchId)) return false;
      const n = daysUntil(c.dueDate);
      return n !== null && n <= 60;
    }).length;
    const expiringContracts = contracts.filter((c) => {
      if (c.status === 'Terminated' || !canSeeScope(c.branchId)) return false;
      const n = daysUntil(c.endDate);
      return n !== null && n <= 60;
    }).length;

    const upcomingMeetings = meetings.filter(
      (m) => m.status === 'Scheduled' && canSeeScope(m.branchId),
    ).length;

    return {
      needsApproval,
      overdueItems: overdueActions + overdueCompliance + overdueLoans,
      expiringSoon: expiringDocs + expiringCompliance + expiringContracts,
      equipmentOut: activeLoans.length,
      urgentFaults,
      lowStock,
      liveDocsCount: liveDocs.length,
      upcomingMeetings,
      pendingRequests: pendingLetters + pendingCerts,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    docs,
    letters,
    certificates,
    actionItems,
    compliance,
    contracts,
    loans,
    faults,
    supplies,
    bookings,
    disposals,
    meetings,
    churchWide,
    hasHq,
    myBranches,
    selectedBranchId,
  ]);
}

export function AdministrationZone({
  selectedBranchId,
  onNavigate,
}: {
  selectedBranchId: string;
  onNavigate: (path: string) => void;
}) {
  const s = useAdminSummary(selectedBranchId);

  const kpis = [
    {
      label: 'Needs approval',
      value: s.needsApproval,
      icon: AlertCircle,
      tint: 'bg-[#FFF4E0] text-[#7D4B0A]',
      to: '/admin',
    },
    {
      label: 'Overdue items',
      value: s.overdueItems,
      icon: ListChecks,
      tint: 'bg-[#FCECEB] text-[#8E241E]',
      to: '/admin/meetings/actions',
    },
    {
      label: 'Expiring in 60 days',
      value: s.expiringSoon,
      icon: Clock,
      tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
      to: '/admin/compliance',
    },
    {
      label: 'Equipment out now',
      value: s.equipmentOut,
      icon: Package,
      tint: 'bg-[#EEF5E1] text-[#2D4705]',
      to: '/admin/assets/borrowed',
    },
  ];

  const shortcuts = [
    { label: 'Document vault', meta: `${s.liveDocsCount} files`, icon: FolderLock, to: '/admin/documents' },
    { label: 'Assets & faults', meta: s.urgentFaults ? `${s.urgentFaults} urgent` : `${s.lowStock} low stock`, icon: Package, to: '/admin/assets' },
    { label: 'Room bookings', meta: 'Calendar', icon: CalendarRange, to: '/admin/bookings' },
    { label: 'Meetings', meta: `${s.upcomingMeetings} upcoming`, icon: UsersRound, to: '/admin/meetings' },
    { label: 'Requests', meta: `${s.pendingRequests} pending`, icon: MailCheck, to: '/admin/requests' },
    { label: 'Records', meta: 'Registers & staff', icon: BookOpen, to: '/admin/records' },
    { label: 'Compliance', meta: `${s.expiringSoon} due soon`, icon: ShieldCheck, to: '/admin/compliance' },
    { label: 'Reports', meta: 'CSV & PDF', icon: BarChart3, to: '/admin/reports' },
  ];

  return (
    <section id="card-administration" className="gf-dash-card p-6">
      <CardHeader
        title="Church office & Document Vault"
        action={
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/mobile/admin')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D2E0] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Phone view
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2B4373] hover:text-[#1B2A4E]"
            >
              Open Administration
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.to)}
              className="gf-dash-tile flex items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#EFF2F8]"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] ${k.tint}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[22px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                  {k.value}
                </p>
                <p className="mt-1 truncate text-[12px] font-semibold text-[#5C636B]">
                  {k.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.to)}
              className="flex items-center gap-2.5 rounded-[12px] border border-[#DDE0E6] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#93A3BC] hover:bg-[#F7F8FB]"
            >
              <Icon className="h-4 w-4 shrink-0 text-[#2B4373]" />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold text-[#1B2A4E]">{item.label}</p>
                <p className="truncate text-[11px] text-[#5C636B]">{item.meta}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
