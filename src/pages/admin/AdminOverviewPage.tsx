import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CalendarPlus,
  Clock,
  FilePlus2,
  ListChecks,
  MailPlus,
  Package,
  Smartphone,
  Upload,
} from 'lucide-react';
import { canUploadToVault, isChurchWideUser, userBranchIds, userHasHqAccess, visibleDocs } from '../../admin/access';
import { CATEGORY_MAP } from '../../admin/categories';
import { daysUntil } from '../../admin/fileService';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import {
  ACard,
  adminGhostBtn,
  adminPrimaryBtn,
  FileTypeBadge,
  formatVaultScope,
  LevelBadge,
} from '../../components/admin/adminUi';
import { UploadModal } from '../../components/admin/UploadModal';

export function AdminOverviewPage() {
  const { user } = useSettings();
  const { docs, letters, certificates, actionItems, compliance, contracts, loans, faults, supplies, bookings, disposals, uploadDoc } = useAdmin();
  const navigate = useNavigate();
  const [uploadOpen, setUploadOpen] = useState(false);

  // Always filter BEFORE counting.
  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const canSeeScope = (b: string) =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b as (typeof myBranches)[number]));

  const myVisible = useMemo(() => visibleDocs(user, docs), [user, docs]);
  const liveDocs = useMemo(
    () => myVisible.filter((d) => d.status !== 'Bin'),
    [myVisible],
  );
  const needsReview = useMemo(
    () => liveDocs.filter((d) => d.status === 'Needs review'),
    [liveDocs],
  );
  const pendingLetters = useMemo(
    () => letters.filter((l) => l.status === 'Pending' && (churchWide || myBranches.includes(l.branchId))),
    [letters, churchWide, myBranches],
  );
  const pendingCerts = useMemo(
    () => certificates.filter((c) => c.status === 'Pending' && (churchWide || myBranches.includes(c.branchId))),
    [certificates, churchWide, myBranches],
  );
  const overdueActions = useMemo(
    () =>
      actionItems.filter((a) => {
        if (a.status === 'Done' || !canSeeScope(a.branchId)) return false;
        const d = daysUntil(a.dueDate);
        return d !== null && d < 0;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actionItems, churchWide, hasHq, myBranches],
  );
  const visibleCompliance = useMemo(
    () => compliance.filter((c) => c.status !== 'Renewed' && canSeeScope(c.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [compliance, churchWide, hasHq, myBranches],
  );
  const visibleContracts = useMemo(
    () => contracts.filter((c) => c.status !== 'Terminated' && canSeeScope(c.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contracts, churchWide, hasHq, myBranches],
  );

  const overdueCompliance = useMemo(
    () => visibleCompliance.filter((c) => { const d = daysUntil(c.dueDate); return d !== null && d < 0; }),
    [visibleCompliance],
  );
  const activeLoans = useMemo(
    () => loans.filter((l) => l.status === 'Out' && canSeeScope(l.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loans, churchWide, hasHq, myBranches],
  );
  const overdueLoans = useMemo(
    () => activeLoans.filter((l) => { const d = daysUntil(l.dueBack); return d !== null && d < 0; }),
    [activeLoans],
  );
  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === 'Pending' && canSeeScope(b.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, churchWide, hasHq, myBranches],
  );
  const pendingDisposals = useMemo(
    () => disposals.filter((d) => d.status === 'Pending' && canSeeScope(d.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disposals, churchWide, hasHq, myBranches],
  );
  const urgentFaults = useMemo(
    () => faults.filter((f) => f.status !== 'Resolved' && f.severity === 'Urgent' && canSeeScope(f.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [faults, churchWide, hasHq, myBranches],
  );
  const lowStockSupplies = useMemo(
    () => supplies.filter((s) => s.quantity <= s.reorderLevel && canSeeScope(s.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supplies, churchWide, hasHq, myBranches],
  );
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === todayStr && b.status !== 'Cancelled' && canSeeScope(b.branchId))
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, todayStr, churchWide, hasHq, myBranches],
  );

  const expiringSoon = useMemo(() => {
    const items: { id: string; title: string; subtitle: string; days: number; to: string }[] = [];
    liveDocs.forEach((d) => {
      const days = daysUntil(d.expiryDate);
      if (days !== null && days <= 60) {
        items.push({
          id: `doc-${d.id}`,
          title: d.title,
          subtitle: `${CATEGORY_MAP[d.category].label} · ${d.expiryDate}`,
          days,
          to: `/admin/documents/${d.id}`,
        });
      }
    });
    visibleCompliance.forEach((c) => {
      const days = daysUntil(c.dueDate);
      if (days !== null && days <= 60) {
        items.push({
          id: `cmp-${c.id}`,
          title: c.title,
          subtitle: `${c.kind} · ${c.dueDate}`,
          days,
          to: '/admin/compliance',
        });
      }
    });
    visibleContracts.forEach((c) => {
      const days = daysUntil(c.endDate);
      if (days !== null && days <= 60) {
        items.push({
          id: `ctr-${c.id}`,
          title: c.title,
          subtitle: `Contract · ${c.endDate}`,
          days,
          to: '/admin/records/contracts',
        });
      }
    });
    return items.sort((a, b) => a.days - b.days);
  }, [liveDocs, visibleCompliance, visibleContracts]);

  const doTodayItems = useMemo(() => {
    const list: { id: string; label: string; meta: string; to: string }[] = [];
    pendingLetters.slice(0, 2).forEach((l) =>
      list.push({ id: `ltr-${l.id}`, label: `Approve ${l.kind}`, meta: l.subjectName, to: '/admin/requests' }),
    );
    pendingCerts.slice(0, 2).forEach((c) =>
      list.push({ id: `crt-${c.id}`, label: `${c.kind} certificate`, meta: c.recipientName, to: '/admin/requests/certificates' }),
    );
    needsReview.slice(0, 2).forEach((d) =>
      list.push({ id: `rev-${d.id}`, label: d.title, meta: 'Document review', to: `/admin/documents/${d.id}` }),
    );
    overdueLoans.slice(0, 2).forEach((l) =>
      list.push({ id: `ln-${l.id}`, label: `Return ${l.assetName}`, meta: `Overdue · ${l.borrowerName}`, to: '/admin/assets/borrowed' }),
    );
    pendingBookings.slice(0, 2).forEach((b) =>
      list.push({ id: `bk-${b.id}`, label: `Confirm ${b.title}`, meta: `${b.resourceName} · ${b.date}`, to: '/admin/bookings/approvals' }),
    );
    pendingDisposals.slice(0, 1).forEach((d) =>
      list.push({ id: `ds-${d.id}`, label: `Approve disposal: ${d.assetName}`, meta: d.method, to: '/admin/assets/disposed' }),
    );
    urgentFaults.slice(0, 2).forEach((f) =>
      list.push({ id: `flt-${f.id}`, label: f.assetName, meta: `Urgent fault · ${f.issue}`, to: '/admin/assets/maintenance' }),
    );
    lowStockSupplies.slice(0, 1).forEach((s) =>
      list.push({ id: `sup-${s.id}`, label: `Restock ${s.name}`, meta: `${s.quantity} ${s.unit} left`, to: '/admin/assets/supplies' }),
    );
    overdueActions.slice(0, 3).forEach((a) =>
      list.push({ id: `act-${a.id}`, label: a.title, meta: `Overdue · ${a.ownerName}`, to: '/admin/meetings/actions' }),
    );
    return list.slice(0, 8);
  }, [pendingLetters, pendingCerts, needsReview, overdueLoans, pendingBookings, pendingDisposals, urgentFaults, lowStockSupplies, overdueActions]);

  const recent = useMemo(
    () => [...liveDocs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    [liveDocs],
  );

  const canUpload = canUploadToVault(user);

  const kpis = [
    {
      label: 'Needs my approval',
      value: needsReview.length + pendingLetters.length + pendingCerts.length + pendingBookings.length + pendingDisposals.length,
      icon: AlertCircle,
      tint: 'bg-[#FFF4E0] text-[#7D4B0A]',
    },
    { label: 'Overdue items', value: overdueActions.length + overdueCompliance.length + overdueLoans.length, icon: ListChecks, tint: 'bg-[#FCECEB] text-[#8E241E]' },
    { label: 'Expiring in 60 days', value: expiringSoon.length, icon: Clock, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Equipment out now', value: activeLoans.length, icon: Package, tint: 'bg-[#EEF5E1] text-[#2D4705]' },
  ];

  return (
    <div className="space-y-6">
      {/* Overlapping KPI row */}
      <div className="gf-metric-row grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
              <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${k.tint}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{k.value}</p>
                <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{k.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <ACard title="Quick actions">
        <div className="flex flex-wrap gap-3">
          {canUpload && (
            <button type="button" onClick={() => setUploadOpen(true)} className={adminPrimaryBtn}>
              <Upload className="h-4 w-4" />
              Upload
            </button>
          )}
          <button type="button" onClick={() => navigate('/admin/requests')} className={adminGhostBtn}>
            <MailPlus className="h-4 w-4" />
            Request letter
          </button>
          <button type="button" onClick={() => navigate('/admin/bookings')} className={adminGhostBtn}>
            <CalendarPlus className="h-4 w-4" />
            Book room
          </button>
          <button type="button" onClick={() => navigate('/admin/assets/borrowed')} className={adminGhostBtn}>
            <Package className="h-4 w-4" />
            Borrow item
          </button>
          <button type="button" onClick={() => navigate('/admin/assets/maintenance')} className={adminGhostBtn}>
            <FilePlus2 className="h-4 w-4" />
            Report a fault
          </button>
          <button type="button" onClick={() => navigate('/admin/reports')} className={adminGhostBtn}>
            <BarChart3 className="h-4 w-4" />
            Reports
          </button>
          <button type="button" onClick={() => navigate('/mobile/admin')} className={adminGhostBtn}>
            <Smartphone className="h-4 w-4" />
            Phone view
          </button>
        </div>
      </ACard>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Do today */}
        <ACard
          title="Do today"
          action={
            <Link to="/admin/meetings/actions" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">
              Action items
            </Link>
          }
        >
          {doTodayItems.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">All caught up for today.</p>
          ) : (
            <ul className="divide-y divide-[#DDE0E6]">
              {doTodayItems.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[#F7F8FB]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{item.label}</p>
                      <p className="truncate text-[12px] text-[#5C636B]">{item.meta}</p>
                    </div>
                    <span className="shrink-0 text-[12px] font-bold text-[#2B4373]">Open</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ACard>

        {/* Expiring soon */}
        <ACard
          title="Expiring soon"
          action={
            <Link to="/admin/compliance" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">
              Compliance
            </Link>
          }
        >
          {expiringSoon.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">Nothing expiring in 60 days.</p>
          ) : (
            <ul className="divide-y divide-[#DDE0E6]">
              {expiringSoon.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[#F7F8FB]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{item.title}</p>
                      <p className="truncate text-[12px] text-[#5C636B]">{item.subtitle}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                        item.days < 0
                          ? 'bg-[#FCECEB] text-[#8E241E]'
                          : item.days <= 30
                            ? 'bg-[#FFF4E0] text-[#7D4B0A]'
                            : 'bg-[#E8ECF5] text-[#1B2A4E]'
                      }`}
                    >
                      {item.days < 0 ? `${Math.abs(item.days)}d overdue` : `${item.days}d left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ACard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent documents */}
        <ACard
          title="Recent documents"
          action={
            <Link to="/admin/documents" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">
              All files
            </Link>
          }
        >
          {recent.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">No documents available.</p>
          ) : (
            <ul className="divide-y divide-[#DDE0E6]">
              {recent.map((doc) => (
                <li key={doc.id}>
                  <Link
                    to={`/admin/documents/${doc.id}`}
                    className="flex items-center gap-3 py-3 transition-colors hover:bg-[#F7F8FB]"
                  >
                    <FileTypeBadge type={doc.fileType} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{doc.title}</p>
                      <p className="truncate text-[12px] text-[#5C636B]">
                        {CATEGORY_MAP[doc.category].label} · {formatVaultScope(doc.scope, doc.branchId)}
                      </p>
                    </div>
                    <LevelBadge level={doc.accessLevel} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ACard>

        {/* Today's bookings */}
        <ACard
          title="Today's bookings"
          action={
            <Link to="/admin/bookings" className="text-[12.5px] font-bold text-[#2B4373] hover:underline">
              Calendar
            </Link>
          }
        >
          {todaysBookings.length === 0 ? (
            <p className="text-[13px] text-[#5C636B]">No rooms or items booked today.</p>
          ) : (
            <ul className="divide-y divide-[#DDE0E6]">
              {todaysBookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{b.title}</p>
                    <p className="truncate text-[12px] text-[#5C636B]">
                      {b.resourceName} · {b.department}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#E8ECF5] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#1B2A4E]">
                    {b.startTime}–{b.endTime}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ACard>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        user={user}
        visibleExisting={myVisible}
        uploadDoc={uploadDoc}
        onUploaded={(doc) => {
          setUploadOpen(false);
          navigate(`/admin/documents/${doc.id}`);
        }}
      />
    </div>
  );
}
