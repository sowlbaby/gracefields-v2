import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FileCheck2,
  ListChecks,
  Plus,
} from 'lucide-react';
import { isChurchWideUser, reachableVaultBranches, userBranchIds, userHasHqAccess } from '../../admin/access';
import { daysUntil } from '../../admin/fileService';
import { MeetingActionItem, MeetingGroup, MeetingRecord } from '../../admin/types';
import { useAdmin } from '../../context/AdminContext';
import { useSettings } from '../../context/SettingsContext';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';
import {
  ACard,
  adminDarkBtn,
  adminGhostBtn,
  adminInputCls,
  adminPrimaryBtn,
} from '../../components/admin/adminUi';
import { Modal } from '../../components/ui';

const MEETING_GROUPS: MeetingGroup[] = [
  'Leadership Board',
  'Pastors Council',
  'Branch Council',
  'Finance Committee',
  'Department Heads',
  'Building Committee',
];

function MeetingStatusPill({ status }: { status: MeetingRecord['status'] }) {
  const cls =
    status === 'Approved in the system'
      ? 'bg-[#EEF5E1] text-[#2D4705]'
      : status === 'Draft minutes'
        ? 'bg-[#FFF4E0] text-[#7D4B0A]'
        : 'bg-[#E8ECF5] text-[#1B2A4E]';
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status}
    </span>
  );
}

function branchLabel(b: BranchId | 'hq') {
  return b === 'hq' ? HQ.name : getBranch(b).name;
}

export function AdminMeetingsPage() {
  const { pathname } = useLocation();
  const { user } = useSettings();
  const {
    meetings,
    actionItems,
    addMeeting,
    addMinuteItem,
    approveMinutes,
    addActionItem,
    setActionItemStatus,
  } = useAdmin();

  const section = useMemo<'upcoming' | 'minutes' | 'actions'>(() => {
    if (pathname.includes('/minutes')) return 'minutes';
    if (pathname.includes('/actions')) return 'actions';
    return 'upcoming';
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

  // Filter BEFORE counting or rendering
  const visibleMeetings = useMemo(
    () =>
      churchWide
        ? meetings
        : meetings.filter((m) => (m.branchId === 'hq' ? hasHq : myBranches.includes(m.branchId))),
    [churchWide, meetings, hasHq, myBranches],
  );
  const visibleActions = useMemo(
    () =>
      churchWide
        ? actionItems
        : actionItems.filter((a) => (a.branchId === 'hq' ? hasHq : myBranches.includes(a.branchId))),
    [churchWide, actionItems, hasHq, myBranches],
  );

  const upcomingList = useMemo(
    () => [...visibleMeetings].filter((m) => m.status === 'Scheduled').sort((a, b) => a.date.localeCompare(b.date)),
    [visibleMeetings],
  );
  const minutesList = useMemo(
    () => [...visibleMeetings].sort((a, b) => b.date.localeCompare(a.date)),
    [visibleMeetings],
  );
  const sortedActions = useMemo(
    () => [...visibleActions].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [visibleActions],
  );

  const [notice, setNotice] = useState('');
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3000);
  };

  // Detail / Minutes modal
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedMeeting = useMemo(
    () => visibleMeetings.find((m) => m.id === selectedId) ?? null,
    [visibleMeetings, selectedId],
  );
  const [minuteDraft, setMinuteDraft] = useState({ agendaRef: '', summary: '', decision: '' });
  const [actionDraft, setActionDraft] = useState({ title: '', ownerName: user.name, dueDate: '' });

  // New meeting modal
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [mtgForm, setMtgForm] = useState({
    title: '',
    group: 'Branch Council' as MeetingGroup,
    date: '2027-01-12',
    time: '17:30',
    location: '',
    branchId: defaultBranch,
    chairperson: user.name,
    secretary: user.name,
    agendaText: '',
  });

  // Standalone new action item modal
  const [newActionOpen, setNewActionOpen] = useState(false);
  const [standaloneAction, setStandaloneAction] = useState({
    meetingId: visibleMeetings[0]?.id ?? '',
    title: '',
    ownerName: user.name,
    dueDate: '2027-01-15',
  });

  const handleCreateMeeting = () => {
    if (!mtgForm.title.trim() || !mtgForm.date) return;
    const agenda = mtgForm.agendaText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = addMeeting({
      title: mtgForm.title,
      group: mtgForm.group,
      date: mtgForm.date,
      time: mtgForm.time,
      location: mtgForm.location || 'Main office',
      branchId: mtgForm.branchId,
      chairperson: mtgForm.chairperson,
      secretary: mtgForm.secretary,
      agenda: agenda.length ? agenda : ['Opening prayer', 'Matters arising'],
    });
    setNewMeetingOpen(false);
    setMtgForm({ ...mtgForm, title: '', location: '', agendaText: '' });
    setSelectedId(created.id);
    flash(`Scheduled ${created.reference}.`);
  };

  const handleAddMinute = () => {
    if (!selectedMeeting || !minuteDraft.summary.trim()) return;
    addMinuteItem(selectedMeeting.id, {
      agendaRef: minuteDraft.agendaRef.trim() || String(selectedMeeting.minutes.length + 1),
      summary: minuteDraft.summary.trim(),
      decision: minuteDraft.decision.trim() || undefined,
    });
    setMinuteDraft({ agendaRef: '', summary: '', decision: '' });
    flash('Minute item added.');
  };

  const handleAddMeetingAction = () => {
    if (!selectedMeeting || !actionDraft.title.trim() || !actionDraft.dueDate) return;
    addActionItem({
      meetingId: selectedMeeting.id,
      meetingRef: selectedMeeting.reference,
      title: actionDraft.title,
      ownerName: actionDraft.ownerName || user.name,
      branchId: selectedMeeting.branchId,
      dueDate: actionDraft.dueDate,
    });
    setActionDraft({ title: '', ownerName: user.name, dueDate: '' });
    flash('Action item added.');
  };

  const handleCreateStandaloneAction = () => {
    const mtg = visibleMeetings.find((m) => m.id === standaloneAction.meetingId) ?? visibleMeetings[0];
    if (!mtg || !standaloneAction.title.trim() || !standaloneAction.dueDate) return;
    addActionItem({
      meetingId: mtg.id,
      meetingRef: mtg.reference,
      title: standaloneAction.title,
      ownerName: standaloneAction.ownerName || user.name,
      branchId: mtg.branchId,
      dueDate: standaloneAction.dueDate,
    });
    setNewActionOpen(false);
    setStandaloneAction({ ...standaloneAction, title: '' });
    flash('Action item created.');
  };

  const openActionsCount = visibleActions.filter((a) => a.status !== 'Done').length;
  const overdueActionsCount = visibleActions.filter((a) => {
    if (a.status === 'Done') return false;
    const d = daysUntil(a.dueDate);
    return d !== null && d < 0;
  }).length;

  return (
    <div className="space-y-6">
      {notice && (
        <div role="status" className="rounded-[12px] border border-[#CFE3B8] bg-[#F2F7E8] px-4 py-3 text-[13px] font-bold text-[#2D4705]">
          {notice}
        </div>
      )}

      {/* UPCOMING */}
      {section === 'upcoming' && (
        <ACard
          title="Upcoming meetings"
          action={
            <button type="button" onClick={() => setNewMeetingOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              Schedule meeting
            </button>
          }
        >
          {upcomingList.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <CalendarClock className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No upcoming meetings scheduled.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Meeting</th>
                    <th className="py-2.5 pr-4">Group</th>
                    <th className="py-2.5 pr-4">Location</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {upcomingList.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F7F8FB]">
                      <td className="py-3 pr-4 tabular-nums">
                        <p className="font-bold text-[#1B2A4E]">{m.date}</p>
                        <p className="text-[11.5px] text-[#5C636B]">{m.time}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#1B2A4E]">{m.title}</p>
                        <p className="font-mono text-[11px] text-[#5C636B]">{m.reference}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#363F48]">{m.group}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{m.location}</td>
                      <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(m.branchId)}</td>
                      <td className="py-3 pr-4"><MeetingStatusPill status={m.status} /></td>
                      <td className="py-3 text-right">
                        <button type="button" onClick={() => setSelectedId(m.id)} className={adminGhostBtn}>
                          <Eye className="h-3.5 w-3.5" />
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ACard>
      )}

      {/* MINUTES */}
      {section === 'minutes' && (
        <ACard
          title="Meeting minutes"
          action={
            <button type="button" onClick={() => setNewMeetingOpen(true)} className={adminPrimaryBtn}>
              <Plus className="h-4 w-4" />
              New meeting
            </button>
          }
        >
          <p className="mb-4 text-[12.5px] text-[#5C636B]">
            Sample data · Approved minutes are saved to the Document Vault automatically.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                  <th className="py-2.5 pr-4">Reference</th>
                  <th className="py-2.5 pr-4">Meeting</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Branch</th>
                  <th className="py-2.5 pr-4">Items</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0E6]">
                {minutesList.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8FB]">
                    <td className="py-3 pr-4 font-mono text-[12px] font-semibold text-[#1B2A4E]">{m.reference}</td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#1B2A4E]">{m.title}</p>
                      <p className="text-[11.5px] text-[#5C636B]">{m.group}</p>
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-[#5C636B]">{m.date}</td>
                    <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(m.branchId)}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold text-[#1B2A4E]">{m.minutes.length}</td>
                    <td className="py-3 pr-4"><MeetingStatusPill status={m.status} /></td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => setSelectedId(m.id)} className={adminGhostBtn}>
                          <Eye className="h-3.5 w-3.5" />
                          Minutes
                        </button>
                        {m.savedDocId && (
                          <Link to={`/admin/documents/${m.savedDocId}`} className="text-[12px] font-bold text-[#2B4373] hover:underline">
                            Vault
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ACard>
      )}

      {/* ACTION ITEMS */}
      {section === 'actions' && (
        <ACard
          title="Action items"
          action={
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-bold text-[#5C636B] tabular-nums">
                {openActionsCount} open{overdueActionsCount > 0 ? ` · ${overdueActionsCount} overdue` : ''}
              </span>
              <button
                type="button"
                disabled={visibleMeetings.length === 0}
                onClick={() => {
                  setStandaloneAction({
                    meetingId: visibleMeetings[0]?.id ?? '',
                    title: '',
                    ownerName: user.name,
                    dueDate: '2027-01-15',
                  });
                  setNewActionOpen(true);
                }}
                className={adminPrimaryBtn}
              >
                <Plus className="h-4 w-4" />
                Add item
              </button>
            </div>
          }
        >
          {sortedActions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-[#5C636B]">
              <ListChecks className="h-7 w-7 text-[#8A919A]" />
              <p className="text-[13px] font-semibold">No action items recorded.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#DDE0E6] text-[11.5px] font-bold uppercase text-[#5C636B]">
                    <th className="py-2.5 pr-4">Action</th>
                    <th className="py-2.5 pr-4">Meeting</th>
                    <th className="py-2.5 pr-4">Owner</th>
                    <th className="py-2.5 pr-4">Branch</th>
                    <th className="py-2.5 pr-4">Due date</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE0E6]">
                  {sortedActions.map((a) => {
                    const d = daysUntil(a.dueDate);
                    const overdue = a.status !== 'Done' && d !== null && d < 0;
                    return (
                      <tr key={a.id} className="hover:bg-[#F7F8FB]">
                        <td className="py-3 pr-4 font-semibold text-[#1B2A4E]">{a.title}</td>
                        <td className="py-3 pr-4 font-mono text-[11.5px] text-[#5C636B]">{a.meetingRef}</td>
                        <td className="py-3 pr-4 text-[#363F48]">{a.ownerName}</td>
                        <td className="py-3 pr-4 text-[#5C636B]">{branchLabel(a.branchId)}</td>
                        <td className="py-3 pr-4 tabular-nums">
                          <span className={overdue ? 'font-bold text-[#8E241E]' : 'text-[#5C636B]'}>
                            {a.dueDate}
                          </span>
                          {overdue && d !== null && (
                            <span className="ml-2 rounded-full bg-[#FCECEB] px-2 py-0.5 text-[10.5px] font-bold text-[#8E241E]">
                              {Math.abs(d)}d overdue
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          <select
                            aria-label={`Status for ${a.title}`}
                            value={a.status}
                            onChange={(e) => {
                              setActionItemStatus(a.id, e.target.value as MeetingActionItem['status']);
                              flash('Action updated.');
                            }}
                            className="h-8 rounded-[8px] border border-[#DDE0E6] bg-white px-2 text-[12px] font-bold text-[#1B2A4E]"
                          >
                            <option value="Open">Open</option>
                            <option value="In progress">In progress</option>
                            <option value="Done">Done</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ACard>
      )}

      {/* Meeting Detail & Minutes Modal */}
      <Modal
        open={Boolean(selectedMeeting)}
        onClose={() => setSelectedId(null)}
        title={selectedMeeting ? `${selectedMeeting.title} · ${selectedMeeting.reference}` : 'Meeting'}
        size="lg"
      >
        {selectedMeeting && (
          <div className="space-y-5 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE0E6] pb-4">
              <div className="space-y-1 text-[#363F48]">
                <p className="font-semibold text-[#1B2A4E]">
                  {selectedMeeting.group} · {branchLabel(selectedMeeting.branchId)}
                </p>
                <p className="tabular-nums text-[12.5px] text-[#5C636B]">
                  {selectedMeeting.date} at {selectedMeeting.time} · {selectedMeeting.location}
                </p>
                <p className="text-[12.5px] text-[#5C636B]">
                  Chair: {selectedMeeting.chairperson} · Secretary: {selectedMeeting.secretary}
                </p>
              </div>
              <MeetingStatusPill status={selectedMeeting.status} />
            </div>

            {/* Agenda */}
            <div>
              <h3 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Agenda</h3>
              <ol className="list-decimal space-y-1 pl-5 text-[#363F48]">
                {selectedMeeting.agenda.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ol>
            </div>

            {/* Minutes */}
            <div className="border-t border-[#DDE0E6] pt-4">
              <h3 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Minutes & decisions</h3>
              {selectedMeeting.minutes.length === 0 ? (
                <p className="text-[12.5px] text-[#5C636B]">No minutes recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#DDE0E6]">
                  {selectedMeeting.minutes.map((mi) => (
                    <li key={mi.id} className="py-2.5">
                      <p className="font-semibold text-[#1B2A4E]">Item {mi.agendaRef}: {mi.summary}</p>
                      {mi.decision && (
                        <p className="mt-1 text-[12px] font-semibold text-[#1F6B4A]">Decision: {mi.decision}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {selectedMeeting.status !== 'Approved in the system' && (
                <div className="mt-3 space-y-2 rounded-[10px] bg-[#F4F6FA] p-3">
                  <div className="grid gap-2 sm:grid-cols-[80px_1fr]">
                    <input
                      value={minuteDraft.agendaRef}
                      onChange={(e) => setMinuteDraft({ ...minuteDraft, agendaRef: e.target.value })}
                      placeholder="Item #"
                      className={adminInputCls}
                    />
                    <input
                      value={minuteDraft.summary}
                      onChange={(e) => setMinuteDraft({ ...minuteDraft, summary: e.target.value })}
                      placeholder="Discussion summary"
                      className={adminInputCls}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={minuteDraft.decision}
                      onChange={(e) => setMinuteDraft({ ...minuteDraft, decision: e.target.value })}
                      placeholder="Decision (optional)"
                      className={`${adminInputCls} min-w-[200px] flex-1`}
                    />
                    <button type="button" onClick={handleAddMinute} className={adminDarkBtn}>
                      Add note
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Linked Action items */}
            <div className="border-t border-[#DDE0E6] pt-4">
              <h3 className="mb-2 text-[13px] font-bold text-[#1B2A4E]">Action items</h3>
              <ul className="space-y-1.5">
                {visibleActions
                  .filter((a) => a.meetingId === selectedMeeting.id)
                  .map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                      <span className="font-semibold text-[#1B2A4E]">{a.title}</span>
                      <span className="tabular-nums text-[#5C636B]">
                        {a.ownerName} · Due {a.dueDate} ({a.status})
                      </span>
                    </li>
                  ))}
              </ul>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_140px_130px_auto]">
                <input
                  value={actionDraft.title}
                  onChange={(e) => setActionDraft({ ...actionDraft, title: e.target.value })}
                  placeholder="New action item"
                  className={adminInputCls}
                />
                <input
                  value={actionDraft.ownerName}
                  onChange={(e) => setActionDraft({ ...actionDraft, ownerName: e.target.value })}
                  placeholder="Owner"
                  className={adminInputCls}
                />
                <input
                  type="date"
                  value={actionDraft.dueDate}
                  onChange={(e) => setActionDraft({ ...actionDraft, dueDate: e.target.value })}
                  className={adminInputCls}
                />
                <button type="button" onClick={handleAddMeetingAction} className={adminGhostBtn}>
                  Add
                </button>
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DDE0E6] pt-4">
              <div>
                {selectedMeeting.approvedBy && (
                  <p className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#1F6B4A]">
                    <CheckCircle2 className="h-4 w-4" />
                    Approved in the system · {selectedMeeting.approvedBy} ({selectedMeeting.approvedAt})
                  </p>
                )}
                {selectedMeeting.savedDocId && (
                  <Link
                    to={`/admin/documents/${selectedMeeting.savedDocId}`}
                    className="ml-3 text-[12px] font-bold text-[#2B4373] hover:underline"
                  >
                    Open in Vault
                  </Link>
                )}
              </div>
              <div className="flex gap-2">
                {canApprove &&
                  selectedMeeting.status !== 'Approved in the system' &&
                  selectedMeeting.minutes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        approveMinutes(selectedMeeting.id, user, true);
                        flash('Minutes approved in the system and saved to Vault.');
                      }}
                      className={adminPrimaryBtn}
                    >
                      <FileCheck2 className="h-4 w-4" />
                      Approve & save to Vault
                    </button>
                  )}
                <button type="button" onClick={() => setSelectedId(null)} className={adminGhostBtn}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal open={newMeetingOpen} onClose={() => setNewMeetingOpen(false)} title="Schedule meeting" size="md">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Title</span>
            <input
              value={mtgForm.title}
              onChange={(e) => setMtgForm({ ...mtgForm, title: e.target.value })}
              placeholder="Meeting title"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Group</span>
              <select
                value={mtgForm.group}
                onChange={(e) => setMtgForm({ ...mtgForm, group: e.target.value as MeetingGroup })}
                className={adminInputCls}
              >
                {MEETING_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Branch</span>
              <select
                value={mtgForm.branchId}
                onChange={(e) => setMtgForm({ ...mtgForm, branchId: e.target.value as BranchId | 'hq' })}
                className={adminInputCls}
              >
                {(branchChoices.length ? branchChoices : [defaultBranch]).map((b) => (
                  <option key={b} value={b}>{branchLabel(b)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Date</span>
              <input
                type="date"
                value={mtgForm.date}
                onChange={(e) => setMtgForm({ ...mtgForm, date: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Time</span>
              <input
                type="time"
                value={mtgForm.time}
                onChange={(e) => setMtgForm({ ...mtgForm, time: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Location</span>
              <input
                value={mtgForm.location}
                onChange={(e) => setMtgForm({ ...mtgForm, location: e.target.value })}
                placeholder="Room"
                className={adminInputCls}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Agenda (one item per line)</span>
            <textarea
              rows={3}
              value={mtgForm.agendaText}
              onChange={(e) => setMtgForm({ ...mtgForm, agendaText: e.target.value })}
              placeholder={'Opening prayer\nReports\nAny other business'}
              className={`${adminInputCls} h-auto py-2.5`}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewMeetingOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!mtgForm.title.trim() || !mtgForm.date}
              onClick={handleCreateMeeting}
              className={adminPrimaryBtn}
            >
              Schedule
            </button>
          </div>
        </div>
      </Modal>

      {/* Standalone New Action Item Modal */}
      <Modal open={newActionOpen} onClose={() => setNewActionOpen(false)} title="Add action item" size="sm">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Meeting</span>
            <select
              value={standaloneAction.meetingId}
              onChange={(e) => setStandaloneAction({ ...standaloneAction, meetingId: e.target.value })}
              className={adminInputCls}
            >
              {visibleMeetings.map((m) => (
                <option key={m.id} value={m.id}>{m.reference} · {m.title}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Task</span>
            <input
              value={standaloneAction.title}
              onChange={(e) => setStandaloneAction({ ...standaloneAction, title: e.target.value })}
              placeholder="What needs to be done?"
              className={adminInputCls}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Owner</span>
              <input
                value={standaloneAction.ownerName}
                onChange={(e) => setStandaloneAction({ ...standaloneAction, ownerName: e.target.value })}
                className={adminInputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-bold text-[#1B2A4E]">Due date</span>
              <input
                type="date"
                value={standaloneAction.dueDate}
                onChange={(e) => setStandaloneAction({ ...standaloneAction, dueDate: e.target.value })}
                className={adminInputCls}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewActionOpen(false)} className={adminGhostBtn}>Cancel</button>
            <button
              type="button"
              disabled={!standaloneAction.title.trim() || !standaloneAction.dueDate}
              onClick={handleCreateStandaloneAction}
              className={adminPrimaryBtn}
            >
              Save
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
