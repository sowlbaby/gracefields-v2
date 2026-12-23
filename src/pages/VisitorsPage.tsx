import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Kanban,
  List,
  MessageCircle,
  Phone,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  INITIAL_VISITORS,
  OUTCOME_OPTIONS,
  VisitorContactLog,
  VisitorStage,
  VisitorTask,
} from '../data/visitorsData';
import { BRANCHES } from '../data/mockData';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  FormField,
  GfFormSection,
  Modal,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';

type ViewMode = 'board' | 'list';
type ChannelType = VisitorContactLog['channel'];

const COLUMNS: { id: VisitorStage; label: string; tint: string }[] = [
  { id: 'new', label: 'New visitors', tint: 'bg-[#E8ECF5]' },
  { id: 'in_progress', label: 'In follow up', tint: 'bg-[#F0A23B]/[0.14]' },
  { id: 'completed', label: 'Completed', tint: 'bg-[#3BA776]/[0.12]' },
];

function slaVariant(status: VisitorTask['slaStatus']) {
  if (status === 'Overdue') return 'danger' as const;
  if (status === 'Due today') return 'warning' as const;
  if (status === 'Closed') return 'active' as const;
  return 'info' as const;
}

function waLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `233${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

export function VisitorsPage() {
  const { searchQuery } = useAuthRole();
  const [visitors, setVisitors] = useState<VisitorTask[]>(INITIAL_VISITORS);
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [branchFilter, setBranchFilter] = useState('all');

  // Task detail modal state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [logChannel, setLogChannel] = useState<ChannelType>('Call');
  const [logOutcome, setLogOutcome] = useState<string>('Reached');
  const [logNote, setLogNote] = useState<string>('');

  // Add visitor modal state
  const [addOpen, setAddOpen] = useState(false);
  const [vName, setVName] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vLocality, setVLocality] = useState('');
  const [vBranch, setVBranch] = useState('ahodwo');
  const [vPrayer, setVPrayer] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visitors.filter((v) => {
      if (branchFilter !== 'all' && v.branchId !== branchFilter) return false;
      if (
        q &&
        !(
          v.fullName.toLowerCase().includes(q) ||
          v.phone.includes(q) ||
          v.locality.toLowerCase().includes(q) ||
          v.owner.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [branchFilter, searchQuery, visitors]);

  const activeTask = useMemo(
    () => visitors.find((v) => v.id === selectedId) ?? null,
    [selectedId, visitors],
  );

  const overdueCount = filtered.filter((v) => v.slaStatus === 'Overdue').length;
  const reachedCount = filtered.filter((v) =>
    v.contacts.some(
      (c) =>
        c.outcome === 'Reached' || c.outcome === 'Interested in membership',
    ),
  ).length;
  const reachedRate =
    filtered.length > 0 ? Math.round((reachedCount / filtered.length) * 100) : 0;

  const handleLogContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    const entry: VisitorContactLog = {
      id: `c-${Date.now()}`,
      date: '22 Dec 2026',
      channel: logChannel,
      outcome: logOutcome,
      note: logNote.trim() || `${logChannel} logged: ${logOutcome}`,
      by: 'Efua Mensah',
    };

    const closesTask =
      logOutcome === 'Interested in membership' ||
      logOutcome === 'Attends another church' ||
      logOutcome === 'Not interested';

    setVisitors((prev) =>
      prev.map((v) => {
        if (v.id !== activeTask.id) return v;
        const nextContacts = [entry, ...v.contacts];
        const nextStage: VisitorStage =
          closesTask || nextContacts.length >= 3 ? 'completed' : 'in_progress';
        return {
          ...v,
          contacts: nextContacts,
          stage: nextStage,
          slaStatus: nextStage === 'completed' ? 'Closed' : 'On track',
        };
      }),
    );
    setLogNote('');
  };

  const handleAddVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vPhone.trim()) return;
    const branchObj = BRANCHES.find((b) => b.id === vBranch) ?? BRANCHES[1];
    const initials = vName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase() ?? '')
      .join('');
    const newVisitor: VisitorTask = {
      id: `v-${Date.now()}`,
      fullName: vName.trim(),
      initials: initials || 'NV',
      phone: vPhone.trim(),
      branchId: branchObj.id,
      branchName: branchObj.name,
      locality: vLocality.trim() || 'Kumasi',
      visitsCount: 1,
      heardHow: 'Walk-in',
      owner: 'Efua Mensah',
      stage: 'new',
      slaStatus: 'On track',
      firstVisitDate: '22 Dec 2026',
      consent: true,
      prayerRequest: vPrayer.trim() || undefined,
      contacts: [],
    };
    setVisitors((prev) => [newVisitor, ...prev]);
    setAddOpen(false);
    setVName('');
    setVPhone('');
    setVLocality('');
    setVPrayer('');
  };

  return (
    <div className="space-y-6">
      {/* === Hero Band + Overlapping KPI Cards === */}
      <section aria-label="Visitors overview">
        <div className="gf-hero-gradient rounded-[28px] px-6 pt-7 pb-20 text-white sm:px-9 sm:pt-8 sm:pb-24">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
                Visitors &amp; Follow up
              </h2>
              <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
                Sample data
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter by branch"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="h-10 cursor-pointer rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-[#A6CE39]"
              >
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id} className="text-[#1B2A4E]">
                    {b.name}
                  </option>
                ))}
              </select>

              <div
                role="group"
                aria-label="View mode"
                className="inline-flex items-center rounded-full bg-white/14 p-1"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('board')}
                  aria-label="Board view"
                  aria-pressed={viewMode === 'board'}
                  className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                    viewMode === 'board'
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" />
                  Board
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#A6CE39] text-[#1B2A4E]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E] transition-transform hover:-translate-y-0.5 hover:bg-[#96BC2F]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add visitor
              </button>
            </div>
          </div>
        </div>

        <div className="relative z-20 mx-2 -mt-12 grid grid-cols-1 gap-6 sm:mx-5 md:grid-cols-3">
          <div className="gf-card flex items-center gap-5 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#E8ECF5] text-[#1B2A4E]">
              <UserPlus className="h-6 w-6" />
            </span>
            <span className="h-11 w-px shrink-0 bg-[#E6EAF2]" />
            <div>
              <span className="tabular-nums text-[32px] font-bold leading-none text-[#1B2A4E]">
                {filtered.length}
              </span>
              <p className="mt-2 text-[13px] font-medium text-[#8A919A]">
                Visitors
              </p>
            </div>
          </div>

          <div className="gf-card flex items-center gap-5 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#E5534B]/[0.12] text-[#A42E27]">
              <Clock className="h-6 w-6" />
            </span>
            <span className="h-11 w-px shrink-0 bg-[#E6EAF2]" />
            <div>
              <div className="flex items-center gap-2.5">
                <span className="tabular-nums text-[32px] font-bold leading-none text-[#1B2A4E]">
                  {overdueCount}
                </span>
                <StatusPill label="72h SLA" variant="danger" />
              </div>
              <p className="mt-2 text-[13px] font-medium text-[#8A919A]">
                Overdue
              </p>
            </div>
          </div>

          <div className="gf-card flex items-center gap-5 p-6">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#F1F8E0] text-[#1B2A4E]">
              <Users className="h-6 w-6" />
            </span>
            <span className="h-11 w-px shrink-0 bg-[#E6EAF2]" />
            <div>
              <span className="tabular-nums text-[32px] font-bold leading-none text-[#1B2A4E]">
                {reachedRate}%
              </span>
              <p className="mt-2 text-[13px] font-medium text-[#8A919A]">
                Reached rate
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* === Board View (Fish Model 3-column kanban) === */}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = filtered.filter((v) => v.stage === col.id);
            return (
              <section key={col.id} className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
                    {col.label}
                  </h3>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums text-[#1B2A4E] ${col.tint}`}
                  >
                    {items.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {items.length === 0 ? (
                    <div className="rounded-[20px] bg-white/60 p-6 text-center text-[13px] text-[#8A919A]">
                      No visitors here
                    </div>
                  ) : (
                    items.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedId(v.id)}
                        className="gf-card gf-card-hover flex w-full flex-col gap-4 p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-xs font-bold text-white">
                              {v.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[15px] font-bold text-[#1B2A4E]">
                                {v.fullName}
                              </p>
                              <p className="truncate text-xs text-[#8A919A]">
                                {v.branchName} · {v.locality}
                              </p>
                            </div>
                          </div>
                          <StatusPill
                            label={v.slaStatus}
                            variant={slaVariant(v.slaStatus)}
                          />
                        </div>

                        <div className="flex items-center justify-between rounded-[12px] bg-[#F2F4F8] px-3.5 py-2.5 text-xs">
                          <span className="font-semibold text-[#363F48] tabular-nums">
                            {v.phone}
                          </span>
                          <span className="font-bold text-[#1B2A4E]">
                            {v.contacts.length}/3 contacts
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs text-[#8A919A]">
                          <span>Owner: {v.owner}</span>
                          <span className="font-bold text-[#1B2A4E]">
                            Visit {v.visitsCount}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* === List View (desktop table + mobile cards) === */
        <section className="gf-card p-6">
          <div className="hidden overflow-x-auto md:block gf-scroll">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-[13px] font-semibold text-[#8A919A]">
                  <th className="w-10 pb-3 pl-2">#</th>
                  <th className="pb-3">Visitor</th>
                  <th className="pb-3">Branch</th>
                  <th className="pb-3 text-right">Visits</th>
                  <th className="pb-3 text-right">Contacts</th>
                  <th className="pb-3">Owner</th>
                  <th className="pb-3 pr-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v, idx) => (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedId(v.id)}
                    className="h-14 cursor-pointer border-t border-[#F2F4F8] transition-colors hover:bg-[#F4F6FA]"
                  >
                    <td className="pl-2 text-[13px] font-bold tabular-nums text-[#8A919A]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td>
                      <p className="text-[14px] font-semibold text-[#1B2A4E]">
                        {v.fullName}
                      </p>
                      <p className="text-xs tabular-nums text-[#8A919A]">
                        {v.phone}
                      </p>
                    </td>
                    <td className="text-[14px] text-[#363F48]">
                      {v.branchName}
                    </td>
                    <td className="text-right text-[14px] font-bold tabular-nums text-[#1B2A4E]">
                      {v.visitsCount}
                    </td>
                    <td className="text-right text-[14px] tabular-nums text-[#363F48]">
                      {v.contacts.length}/3
                    </td>
                    <td className="text-[13px] text-[#8A919A]">{v.owner}</td>
                    <td className="pr-2 text-right">
                      <StatusPill
                        label={v.slaStatus}
                        variant={slaVariant(v.slaStatus)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold text-[#1B2A4E]">
                    {v.fullName}
                  </p>
                  <p className="text-xs text-[#8A919A]">
                    {v.branchName} · {v.contacts.length}/3 contacts
                  </p>
                </div>
                <StatusPill
                  label={v.slaStatus}
                  variant={slaVariant(v.slaStatus)}
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* === Follow Up Task Detail Modal === */}
      <Modal
        open={Boolean(activeTask)}
        onClose={() => setSelectedId(null)}
        size="lg"
        eyebrow="Fish Model Follow Up"
        icon={<Phone className="h-5 w-5" />}
        title={activeTask?.fullName ?? 'Follow up'}
        description={
          activeTask
            ? `${activeTask.branchName} · ${activeTask.locality} · Owner: ${activeTask.owner}`
            : undefined
        }
      >
        {activeTask && (
          <div className="space-y-6">
            {/* Call & WhatsApp quick action bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#F2F4F8] p-4">
              <div>
                <p className="text-xs font-semibold text-[#8A919A]">Phone</p>
                <p className="text-[15px] font-bold tabular-nums text-[#1B2A4E]">
                  {activeTask.phone}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <a
                  href={`tel:${activeTask.phone.replace(/\s+/g, '')}`}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1B2A4E] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#2B4373]"
                >
                  <Phone className="h-4 w-4" />
                  Call
                </a>
                <a
                  href={waLink(activeTask.phone)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#A6CE39] px-4 py-2 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </div>
            </div>

            {/* Fish Model 3-contact progress */}
            <div>
              <p className="mb-2.5 text-xs font-bold text-[#8A919A]">
                Fish Model progress
              </p>
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map((step) => {
                  const done = activeTask.contacts.length >= step;
                  return (
                    <div
                      key={step}
                      className={`flex items-center gap-2 rounded-[12px] px-3.5 py-2.5 text-xs font-bold ${
                        done
                          ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                          : 'bg-[#F2F4F8] text-[#8A919A]'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full ${
                          done
                            ? 'bg-[#A6CE39] text-[#1B2A4E]'
                            : 'bg-white text-[#8A919A]'
                        }`}
                      >
                        {done ? <Check className="h-3 w-3" strokeWidth={3} /> : step}
                      </span>
                      Contact {step}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Log Contact Form */}
            <form
              onSubmit={handleLogContact}
              className="space-y-4 rounded-[16px] bg-[#E8ECF5]/50 p-4"
            >
              <p className="text-[14px] font-bold text-[#1B2A4E]">
                Log contact outcome
              </p>
              <div className="flex flex-wrap gap-2">
                {(['Call', 'WhatsApp', 'Visit', 'In church'] as ChannelType[]).map(
                  (ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setLogChannel(ch)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        logChannel === ch
                          ? 'bg-[#1B2A4E] text-white'
                          : 'bg-white text-[#363F48]'
                      }`}
                    >
                      {ch}
                    </button>
                  ),
                )}
              </div>

              <FormField id="log-outcome" label="Outcome" required>
                <select
                  id="log-outcome"
                  value={logOutcome}
                  onChange={(e) => setLogOutcome(e.target.value)}
                  className={`${inputBaseClasses} bg-white`}
                >
                  {OUTCOME_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="log-note" label="Note">
                <textarea
                  id="log-note"
                  rows={2}
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="Summary of conversation..."
                  className={`${inputBaseClasses} bg-white`}
                />
              </FormField>

              <button
                type="submit"
                className="min-h-[42px] rounded-full bg-[#A6CE39] px-5 py-2 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                Save contact
              </button>
            </form>

            {/* Contact history */}
            <div>
              <p className="mb-3 text-[14px] font-bold text-[#1B2A4E]">
                Contact history ({activeTask.contacts.length})
              </p>
              {activeTask.contacts.length === 0 ? (
                <p className="rounded-[14px] bg-[#F2F4F8] p-4 text-[13px] text-[#8A919A]">
                  No contact attempts logged yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {activeTask.contacts.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-[14px] bg-[#F2F4F8] p-4 text-[13px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusPill label={c.channel} variant="info" />
                          <StatusPill label={c.outcome} variant="active" />
                        </div>
                        <span className="text-xs text-[#8A919A]">
                          {c.date} · {c.by}
                        </span>
                      </div>
                      <p className="mt-2 text-[#363F48]">{c.note}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* === Add Visitor Modal === */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Register visitor"
        eyebrow="Akwaaba Welcome Desk"
        icon={<UserPlus className="h-5 w-5" />}
        description="Hand off immediately to the Outreach follow up queue"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-full border border-[#E3E8F2] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#363F48] transition-colors hover:bg-[#F2F4F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-visitor-form"
              className="rounded-full bg-[#A6CE39] px-6 py-2.5 text-[13px] font-bold text-[#1B2A4E] shadow-[0_6px_16px_rgba(166,206,57,0.28)] transition-colors hover:bg-[#96BC2F]"
            >
              Save visitor
            </button>
          </>
        }
      >
        <form id="add-visitor-form" onSubmit={handleAddVisitor} className="space-y-4">
          <GfFormSection title="Visitor details">
            <FormField id="v-name" label="Full name" required>
              <input
                id="v-name"
                type="text"
                required
                placeholder="e.g. Kwabena Osei"
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="v-phone" label="Phone / WhatsApp" required>
                <input
                  id="v-phone"
                  type="tel"
                  required
                  placeholder="024 000 0000"
                  value={vPhone}
                  onChange={(e) => setVPhone(e.target.value)}
                  className={inputBaseClasses}
                />
              </FormField>
              <FormField id="v-branch" label="Branch">
                <select
                  id="v-branch"
                  value={vBranch}
                  onChange={(e) => setVBranch(e.target.value)}
                  className={inputBaseClasses}
                >
                  {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
            <FormField id="v-locality" label="Locality">
              <input
                id="v-locality"
                type="text"
                placeholder="e.g. Nhyiaeso"
                value={vLocality}
                onChange={(e) => setVLocality(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>
          </GfFormSection>

          <FormField id="v-prayer" label="Prayer request (optional)">
            <textarea
              id="v-prayer"
              rows={2}
              placeholder="Share how our pastors can pray..."
              value={vPrayer}
              onChange={(e) => setVPrayer(e.target.value)}
              className={inputBaseClasses}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
