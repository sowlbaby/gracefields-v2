import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  DoorOpen,
  Plus,
  Undo2,
  XCircle,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { BookingRecord, ResourceKind } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { chainFor, holdersOf, positionLabel } from '../../settings/approvals';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

const RESOURCE_KINDS: ResourceKind[] = ['Room', 'Hall', 'Vehicle', 'Equipment'];

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

function BookingStatusPill({ status }: { status: BookingRecord['status'] }) {
  const cls =
    status === 'Approved in the system'
      ? 'bg-[#EEF5E1] text-[#2D4705]'
      : status === 'Pending'
        ? 'bg-[#FFF4E0] text-[#7D4B0A]'
        : status === 'Returned'
          ? 'bg-[#FCECEB] text-[#8E241E]'
          : 'bg-[#F4F6FA] text-[#5C636B]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status}
    </span>
  );
}

export function AdminBookingsPage() {
  const { pathname } = useLocation();
  const { user, state: settingsState } = useSettings();
  const { resources, bookings, addResource, addBooking, decideBooking } = useAdmin();

  const section = useMemo<'calendar' | 'mine' | 'approvals' | 'rooms'>(() => {
    if (pathname.includes('/mine')) return 'mine';
    if (pathname.includes('/approvals')) return 'approvals';
    if (pathname.includes('/rooms')) return 'rooms';
    return 'calendar';
  }, [pathname]);

  const churchWide = isChurchWideUser(user);
  const myBranches = useMemo(() => userBranchIds(user), [user]);
  const hasHq = userHasHqAccess(user);
  const roleIds = useMemo(() => new Set(user.assignments.map((a) => a.roleId)), [user.assignments]);
  const canApprove =
    roleIds.has('general-overseer') ||
    roleIds.has('head-admin') ||
    roleIds.has('super-admin') ||
    roleIds.has('resident-pastor') ||
    roleIds.has('branch-admin');

  const branchChoices = useMemo(() => reachableVaultBranches(user), [user]);
  const defaultBranch = (branchChoices[0] ?? 'ahodwo') as BranchId | 'hq';

  const canSee = (b: BranchId | 'hq') =>
    churchWide || (b === 'hq' ? hasHq : myBranches.includes(b));

  // Filter BEFORE counting/rendering
  const visibleResources = useMemo(
    () => resources.filter((r) => canSee(r.branchId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resources, churchWide, hasHq, myBranches],
  );
  const visibleBookings = useMemo(
    () =>
      bookings
        .filter((b) => canSee(b.branchId) || b.requestedBy === user.name)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, churchWide, hasHq, myBranches, user.name],
  );

  const myBookings = useMemo(
    () => visibleBookings.filter((b) => b.requestedBy === user.name),
    [visibleBookings, user.name],
  );
  const pendingBookings = useMemo(
    () => visibleBookings.filter((b) => b.status === 'Pending'),
    [visibleBookings],
  );

  const [notice, setNotice] = useState<{ msg: string; tone?: 'ok' | 'err' } | null>(null);
  const flash = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => setNotice(null), 3200);
  };

  // New booking modal
  const [bookOpen, setBookOpen] = useState(false);
  const [bookError, setBookError] = useState('');
  const [bookForm, setBookForm] = useState({
    resourceId: visibleResources[0]?.id ?? '',
    title: '',
    department: '',
    date: '2026-12-27',
    startTime: '14:00',
    endTime: '16:00',
  });

  // New resource modal
  const [resOpen, setResOpen] = useState(false);
  const [resForm, setResForm] = useState({
    name: '',
    kind: 'Room' as ResourceKind,
    branchId: defaultBranch,
    capacity: '40',
    notes: '',
  });

  // Return modal
  const [returnTarget, setReturnTarget] = useState<BookingRecord | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const bookingChain = chainFor(
    settingsState,
    'facility-booking',
    defaultBranch === 'hq' ? undefined : defaultBranch,
  ).chain;

  const openBookModal = (resourceId?: string) => {
    setBookError('');
    setBookForm({
      resourceId: resourceId || visibleResources[0]?.id || '',
      title: '',
      department: '',
      date: '2026-12-27',
      startTime: '14:00',
      endTime: '16:00',
    });
    setBookOpen(true);
  };

  const handleBookSubmit = () => {
    if (!bookForm.resourceId || !bookForm.title.trim() || !bookForm.date) return;
    const res = addBooking(bookForm, user);
    if (!res.ok) {
      setBookError(res.error ?? 'Could not create booking.');
      return;
    }
    setBookOpen(false);
    setBookError('');
    flash(`Booking ${res.booking?.reference ?? ''} submitted for approval.`);
  };

  const handleAddResource = () => {
    if (!resForm.name.trim()) return;
    addResource({
      name: resForm.name.trim(),
      kind: resForm.kind,
      branchId: resForm.branchId,
      capacity: resForm.capacity ? Number(resForm.capacity) : undefined,
      notes: resForm.notes.trim() || undefined,
    });
    setResOpen(false);
    setResForm({ ...resForm, name: '', notes: '' });
    flash('Room or equipment added.');
  };

  const renderBookingTable = (rows: BookingRecord[], showApprovalActions = false) => {
    if (rows.length === 0) {
      return (
        <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
          {section === 'mine' ? (
            <CalendarCheck className="h-7 w-7 text-[#8A919A]" />
          ) : section === 'approvals' ? (
            <ClipboardCheck className="h-7 w-7 text-[#8A919A]" />
          ) : (
            <Calendar className="h-7 w-7 text-[#8A919A]" />
          )}
          <p className="text-[13px] font-semibold">No bookings here yet.</p>
        </div>
      );
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
              <th className="py-2.5 pr-4">Date & time</th>
              <th className="py-2.5 pr-4">Event / Purpose</th>
              <th className="py-2.5 pr-4">Resource</th>
              <th className="py-2.5 pr-4">Requested by</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE0E6]">
            {rows.map((b) => (
              <tr key={b.id} className="hover:bg-[#F7F8FB]">
                <td className="py-3 pr-4 tabular-nums">
                  <p className="font-bold text-[#1B2A4E]">{b.date}</p>
                  <p className="text-[11.5px] text-[#5C636B]">
                    {b.startTime}–{b.endTime}
                  </p>
                </td>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-[#1B2A4E]">{b.title}</p>
                  <p className="font-mono text-[11px] text-[#5C636B]">
                    {b.reference} · {b.department}
                  </p>
                </td>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-[#363F48]">{b.resourceName}</p>
                  <p className="text-[11.5px] text-[#5C636B]">
                    {b.resourceKind} · {branchLabel(b.branchId)}
                  </p>
                </td>
                <td className="py-3 pr-4 text-[#5C636B]">{b.requestedBy}</td>
                <td className="py-3 pr-4">
                  <BookingStatusPill status={b.status} />
                  {b.returnReason && (
                    <p className="mt-1 max-w-[180px] truncate text-[11px] text-[#8E241E]">{b.returnReason}</p>
                  )}
                </td>
                <td className="py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    {showApprovalActions && canApprove && b.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            decideBooking(b.id, 'Approved in the system', user);
                            flash('Booking approved in the system.');
                          }}
                          className={adminPrimaryBtn}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReturnReason('');
                            setReturnTarget(b);
                          }}
                          className={adminGhostBtn}
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          Return
                        </button>
                      </>
                    )}
                    {b.status !== 'Cancelled' && (b.requestedBy === user.name || canApprove) && (
                      <button
                        type="button"
                        onClick={() => {
                          decideBooking(b.id, 'Cancelled', user);
                          flash('Booking cancelled.');
                        }}
                        className={adminGhostBtn}
                        aria-label={`Cancel ${b.reference}`}
                      >
                        <XCircle className="h-3.5 w-3.5 text-[#B42318]" />
                        Cancel
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="status"
          className={`rounded-[12px] border px-4 py-3 text-[13px] font-bold ${
            notice.tone === 'err'
              ? 'border-[#F2C7C4] bg-[#FCECEB] text-[#8E241E]'
              : 'border-[#CFE3B8] bg-[#F2F7E8] text-[#2D4705]'
          }`}
        >
          {notice.msg}
        </div>
      )}

      {section === 'calendar' && (
        <ACard
          title="Bookings schedule"
          action={
            <button type="button" onClick={() => openBookModal()} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Book room or item
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Double bookings for the same room, vehicle, or kit are blocked automatically.
          </p>
          {renderBookingTable(visibleBookings, canApprove)}
        </ACard>
      )}

      {section === 'mine' && (
        <ACard
          title="My bookings"
          action={
            <button type="button" onClick={() => openBookModal()} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New booking
            </button>
          }
        >
          {renderBookingTable(myBookings, false)}
        </ACard>
      )}

      {section === 'approvals' && (
        <div className="space-y-6">
          {bookingChain && (
            <ACard title="Approval workflow">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-[#363F48]">
                {bookingChain.steps.map((s, idx) => {
                  const holders = holdersOf(
                    settingsState,
                    s.position,
                    defaultBranch === 'hq' ? undefined : defaultBranch,
                  );
                  return (
                    <span key={s.id}>
                      <strong className="text-[#1B2A4E]">
                        {idx + 1}. {positionLabel(s.position, bookingChain)}
                      </strong>
                      {holders.length ? ` (${holders[0]})` : ''}
                    </span>
                  );
                })}
              </div>
            </ACard>
          )}
          <ACard title={`Pending approvals (${pendingBookings.length})`}>
            {renderBookingTable(pendingBookings, true)}
          </ACard>
        </div>
      )}

      {section === 'rooms' && (
        <ACard
          title="Rooms and equipment"
          action={
            <button type="button" onClick={() => setResOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Add resource
            </button>
          }
        >
          {visibleResources.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <DoorOpen className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No bookable rooms or items yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleResources.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between rounded-[14px] border border-[#DDE0E6] bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-[#E8ECF5] px-2.5 py-0.5 text-[11px] font-bold text-[#1B2A4E]">
                        {r.kind}
                      </span>
                      {r.capacity && (
                        <span className="text-[12px] font-semibold tabular-nums text-[#5C636B]">
                          Cap. {r.capacity}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-[15px] font-bold text-[#1B2A4E]">{r.name}</h3>
                    <p className="mt-1 text-[12px] text-[#5C636B]">{branchLabel(r.branchId)}</p>
                    {r.notes && <p className="mt-2 text-[12.5px] text-[#363F48]">{r.notes}</p>}
                  </div>
                  <div className="mt-4">
                    <button type="button" onClick={() => openBookModal(r.id)} className={`${adminGhostBtn} w-full`}>
                      Book now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ACard>
      )}

      {/* Book Room / Vehicle / Equipment Modal */}
      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book room or equipment" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Room, vehicle, or kit</span>
            <select
              value={bookForm.resourceId}
              onChange={(e) => {
                setBookError('');
                setBookForm({ ...bookForm, resourceId: e.target.value });
              }}
              className={adminInputCls}
            >
              {visibleResources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.kind} · {branchLabel(r.branchId)})
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Event title</span>
              <input
                value={bookForm.title}
                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                placeholder="Rehearsal, class, meeting..."
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Department</span>
              <input
                value={bookForm.department}
                onChange={(e) => setBookForm({ ...bookForm, department: e.target.value })}
                placeholder="Youth, Choir, Finance..."
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Date</span>
              <input
                type="date"
                value={bookForm.date}
                onChange={(e) => {
                  setBookError('');
                  setBookForm({ ...bookForm, date: e.target.value });
                }}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Start</span>
              <input
                type="time"
                value={bookForm.startTime}
                onChange={(e) => {
                  setBookError('');
                  setBookForm({ ...bookForm, startTime: e.target.value });
                }}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">End</span>
              <input
                type="time"
                value={bookForm.endTime}
                onChange={(e) => {
                  setBookError('');
                  setBookForm({ ...bookForm, endTime: e.target.value });
                }}
                className={adminInputCls}
              />
            </label>
          </div>
          {bookError && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#F2C7C4] bg-[#FCECEB] px-3 py-2.5 text-[12.5px] font-bold text-[#8E241E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{bookError}</span>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBookOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!bookForm.resourceId || !bookForm.title.trim() || !bookForm.date}
              onClick={handleBookSubmit}
              className={adminPrimaryBtn}
            >
              Submit booking
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Resource Modal */}
      <Modal open={resOpen} onClose={() => setResOpen(false)} title="Add room or equipment" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Name</span>
            <input
              value={resForm.name}
              onChange={(e) => setResForm({ ...resForm, name: e.target.value })}
              placeholder="e.g. Prayer Room C"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Type</span>
              <select
                value={resForm.kind}
                onChange={(e) => setResForm({ ...resForm, kind: e.target.value as ResourceKind })}
                className={adminInputCls}
              >
                {RESOURCE_KINDS.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={resForm.branchId}
                onChange={(e) => setResForm({ ...resForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Capacity (optional)</span>
            <input
              type="number"
              min={1}
              value={resForm.capacity}
              onChange={(e) => setResForm({ ...resForm, capacity: e.target.value })}
              className={adminInputCls}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Notes</span>
            <input
              value={resForm.notes}
              onChange={(e) => setResForm({ ...resForm, notes: e.target.value })}
              placeholder="Equipment included, driver rules..."
              className={adminInputCls}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button type="button" disabled={!resForm.name.trim()} onClick={handleAddResource} className={adminPrimaryBtn}>
              Save
            </button>
          </div>
        </div>
      </Modal>

      {/* Return Booking Modal */}
      <Modal open={Boolean(returnTarget)} onClose={() => setReturnTarget(null)} title="Return booking request" size="sm">
        <div className="space-y-4">
          <textarea
            rows={3}
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            placeholder="Reason for returning"
            className={`${adminInputCls} h-auto py-2.5`}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnTarget(null)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!returnReason.trim()}
              onClick={() => {
                if (!returnTarget) return;
                decideBooking(returnTarget.id, 'Returned', user, returnReason.trim());
                setReturnTarget(null);
                flash('Booking returned.');
              }}
              className={adminPrimaryBtn}
            >
              Return
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
