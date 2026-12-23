import { useMemo, useState } from 'react';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  BRANCHES,
  DELIVERY_STEPS,
  SAMPLE_RECENT_ACTIVITY,
} from '../data/mockData';
import {
  ColumnDef,
  DataTable,
  FormField,
  KpiCard,
  Modal,
  SampleDataBadge,
  StatusPill,
  inputBaseClasses,
} from '../components/ui';
import { SampleTableRow } from '../types';

type TableDemoState = 'populated' | 'loading' | 'empty' | 'error';

export function StepOverviewPage() {
  const { role, selectedBranchId, setSelectedBranchId, searchQuery } =
    useAuthRole();

  const [tableState, setTableState] = useState<TableDemoState>('populated');
  const [modalOpen, setModalOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formBranch, setFormBranch] = useState('ahodwo');
  const [formSaved, setFormSaved] = useState(false);

  const activeBranch =
    BRANCHES.find((b) => b.id === selectedBranchId) ?? BRANCHES[0];

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_RECENT_ACTIVITY.filter((row) => {
      const matchesBranch =
        selectedBranchId === 'all' ||
        row.branch.toLowerCase() === activeBranch.name.toLowerCase();
      const matchesQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.branch.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q);
      return matchesBranch && matchesQuery;
    });
  }, [activeBranch.name, searchQuery, selectedBranchId]);

  const columns: ColumnDef<SampleTableRow>[] = [
    {
      key: 'name',
      header: 'Person',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#1B2A4E]">{row.name}</p>
          <p className="text-xs text-[#5C636B] tabular-nums">{row.phone}</p>
        </div>
      ),
    },
    {
      key: 'branch',
      header: 'Branch',
      render: (row) => <span className="text-[#363F48]">{row.branch}</span>,
    },
    {
      key: 'category',
      header: 'Stage / group',
      render: (row) => <span className="text-[#5C636B]">{row.category}</span>,
    },
    {
      key: 'lastSeen',
      header: 'Last seen',
      align: 'right',
      render: (row) => (
        <span className="whitespace-nowrap text-[#5C636B]">{row.lastSeen}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (row) => (
        <StatusPill label={row.status} variant={row.statusVariant} />
      ),
    },
  ];

  const handleSaveSample = (e: React.FormEvent) => {
    e.preventDefault();
    setFormSaved(true);
    window.setTimeout(() => {
      setFormSaved(false);
      setModalOpen(false);
      setFormName('');
      setFormPhone('');
    }, 900);
  };

  return (
    <div className="space-y-6">
      {/* Header row with role summary, branch scope filter, Sample data tag */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-[#1B2A4E] sm:text-2xl">
              App Shell &amp; Theme Preview
            </h2>
            <SampleDataBadge />
          </div>
          <p className="mt-1 text-sm text-[#5C636B]">
            Viewing as <strong className="font-semibold text-[#1B2A4E]">{role.label}</strong> — {role.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="branch-scope-filter"
              className="text-xs font-semibold text-[#5C636B] whitespace-nowrap"
            >
              Branch
            </label>
            <select
              id="branch-scope-filter"
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="h-10 rounded-[8px] border border-[#DDE0E6] bg-white px-3 text-sm font-medium text-[#1B2A4E] focus:border-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#1B2A4E]/20"
            >
              {BRANCHES.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] bg-[#A6CE39] px-4 py-2 text-sm font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Test modal form
          </button>
        </div>
      </div>

      {/* Top 3 KPI cards (mirrors XFIT reference layout) */}
      <section aria-label="Key sample metrics" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          icon={<Users className="h-6 w-6" />}
          value={activeBranch.membersCount.toLocaleString()}
          label="Registered members"
          helper={`${activeBranch.activeRate}% active in last 90 days`}
          iconBg="navy"
        />
        <KpiCard
          icon={<CalendarCheck className="h-6 w-6" />}
          value={activeBranch.avgSundayAttendance.toLocaleString()}
          label="Avg Sunday attendance"
          helper={activeBranch.name}
          iconBg="blue"
        />
        <KpiCard
          icon={selectedBranchId === 'all' ? <Wallet className="h-6 w-6" /> : <Building2 className="h-6 w-6" />}
          value={selectedBranchId === 'all' ? 'GHS 184,650' : activeBranch.code}
          label={selectedBranchId === 'all' ? 'Income this month' : 'Branch code'}
          helper={activeBranch.residentPastor}
          iconBg="accent"
        />
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left 2 cols: Reusable DataTable + State Switcher */}
        <section className="space-y-4 xl:col-span-2">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-bold text-[#1B2A4E]">
                Reusable table component
              </h3>
              <p className="text-xs text-[#5C636B]">
                Toggle states below to verify loading, empty, and error handling.
              </p>
            </div>
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-[#DDE0E6] bg-white p-1"
              role="group"
              aria-label="Table preview state"
            >
              {(['populated', 'loading', 'empty', 'error'] as TableDemoState[]).map(
                (state) => {
                  const active = tableState === state;
                  return (
                    <button
                      key={state}
                      type="button"
                      onClick={() => setTableState(state)}
                      className={`rounded-[6px] px-3 py-1.5 text-xs font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E] ${
                        active
                          ? 'bg-[#1B2A4E] text-white'
                          : 'text-[#5C636B] hover:bg-[#F2F3F7] hover:text-[#1B2A4E]'
                      }`}
                    >
                      {state}
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <DataTable
            caption="Sample records preview"
            columns={columns}
            rows={tableState === 'empty' ? [] : filteredRows}
            rowKey={(row) => row.id}
            isLoading={tableState === 'loading'}
            error={
              tableState === 'error'
                ? 'Unable to reach sample directory service. Check connection and try again.'
                : null
            }
            onRetry={() => setTableState('populated')}
            emptyTitle="No matching records"
            emptyDescription="Switch the branch filter, clear your search query, or restore populated sample rows."
            emptyAction={
              <button
                type="button"
                onClick={() => {
                  setTableState('populated');
                  setSelectedBranchId('all');
                }}
                className="rounded-[8px] bg-[#A6CE39] px-4 py-2 text-sm font-bold text-[#1B2A4E] hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
              >
                Show sample records
              </button>
            }
          />
        </section>

        {/* Right col: Brand Tokens + Delivery Roadmap */}
        <aside className="space-y-4">
          <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-5">
            <h3 className="text-base font-bold text-[#1B2A4E]">
              Build sequence
            </h3>
            <p className="mt-0.5 text-xs text-[#5C636B]">
              Pausing after each step for your review.
            </p>
            <ul className="mt-4 space-y-2.5">
              {DELIVERY_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex items-start justify-between gap-3 border-b border-[#DDE0E6] pb-2.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                        item.step === 1
                          ? 'bg-[#A6CE39] text-[#1B2A4E]'
                          : 'bg-[#F2F3F7] text-[#5C636B]'
                      }`}
                    >
                      {item.step}
                    </span>
                    <span
                      className={`text-sm ${
                        item.step === 1
                          ? 'font-bold text-[#1B2A4E]'
                          : 'font-medium text-[#363F48]'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  <StatusPill
                    label={item.status}
                    variant={
                      item.step === 1
                        ? 'active'
                        : item.step === 2
                          ? 'info'
                          : 'neutral'
                    }
                  />
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[12px] border border-[#DDE0E6] bg-white p-5">
            <h3 className="text-base font-bold text-[#1B2A4E]">
              Brand palette &amp; status pills
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-[8px] border border-[#DDE0E6] bg-[#1B2A4E] p-2.5 text-white">
                <p className="text-[11px] font-bold">Primary</p>
                <p className="text-[10px] opacity-80 tabular-nums">#1B2A4E</p>
              </div>
              <div className="rounded-[8px] border border-[#DDE0E6] bg-[#2B4373] p-2.5 text-white">
                <p className="text-[11px] font-bold">Secondary</p>
                <p className="text-[10px] opacity-80 tabular-nums">#2B4373</p>
              </div>
              <div className="rounded-[8px] border border-[#96BC2F] bg-[#A6CE39] p-2.5 text-[#1B2A4E]">
                <p className="text-[11px] font-bold">Accent</p>
                <p className="text-[10px] tabular-nums">#A6CE39</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <StatusPill label="Active" variant="active" />
              <StatusPill label="Accent" variant="accent" />
              <StatusPill label="Due today" variant="warning" />
              <StatusPill label="Overdue" variant="danger" />
              <StatusPill label="Pastoral" variant="info" />
              <StatusPill label="Draft" variant="neutral" />
            </div>
          </div>
        </aside>
      </div>

      {/* Reusable Modal + FormField demo */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Quick record modal preview"
        description="Reusable Modal and FormField components ready for People, Visitors, Finance and Service Planning."
        footer={
          formSaved ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F5E1A]">
              <CheckCircle2 className="h-4 w-4" />
              Sample form validated
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] rounded-[8px] border border-[#DDE0E6] bg-white px-4 py-2 text-sm font-semibold text-[#363F48] hover:bg-[#F2F3F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="sample-modal-form"
                className="min-h-[40px] rounded-[8px] bg-[#A6CE39] px-4 py-2 text-sm font-bold text-[#1B2A4E] hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
              >
                Save preview
              </button>
            </>
          )
        }
      >
        <form id="sample-modal-form" onSubmit={handleSaveSample} className="space-y-4">
          <FormField id="sample-name" label="Full name" required helper="Ghanaian naming example: Ama Owusu">
            <input
              id="sample-name"
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Efua Mensah"
              className={inputBaseClasses}
            />
          </FormField>
          <FormField id="sample-phone" label="Phone number" required helper="Format: 024 000 0000">
            <input
              id="sample-phone"
              type="tel"
              required
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="024 000 0000"
              className={inputBaseClasses}
            />
          </FormField>
          <FormField id="sample-branch" label="Home branch" required>
            <select
              id="sample-branch"
              value={formBranch}
              onChange={(e) => setFormBranch(e.target.value)}
              className={inputBaseClasses}
            >
              {BRANCHES.filter((b) => b.id !== 'all').map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} — {branch.location}
                </option>
              ))}
            </select>
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
