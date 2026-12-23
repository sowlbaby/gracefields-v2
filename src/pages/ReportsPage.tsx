import { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompare,
  GitMerge,
  HeartHandshake,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { BRANCHES } from '../data/mockData';
import { Modal, StatusPill } from '../components/ui';

interface ReportCardItem {
  id: string;
  title: string;
  category: string;
  frequency: string;
  summary: string;
  icon: typeof Users;
  tint: string;
}

const DATE_RANGES = [
  'Last 7 days',
  'Last 30 days',
  'Quarter (Q4)',
  'Year to date',
];

const REPORT_LIBRARY: ReportCardItem[] = [
  {
    id: 'rep-membership',
    title: 'Membership register',
    category: 'People',
    frequency: 'On demand',
    summary: 'Complete roster by branch, status, and contact consent.',
    icon: Users,
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
  },
  {
    id: 'rep-worship',
    title: 'Worship attendance',
    category: 'Attendance',
    frequency: 'Weekly',
    summary: 'Sunday and midweek counts across capture methods.',
    icon: BarChart3,
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
  },
  {
    id: 'rep-small-group',
    title: 'Small group attendance',
    category: 'Attendance',
    frequency: 'Weekly',
    summary: 'Homecell, Bible study, and department roll calls.',
    icon: Users,
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
  },
  {
    id: 'rep-absentees',
    title: 'Absentees & trends',
    category: 'Pastoral',
    frequency: 'Weekly',
    summary: 'Members missing consecutive services and follow up status.',
    icon: UserCheck,
    tint: 'bg-[#F0A23B]/15 text-[#9A5B06]',
  },
  {
    id: 'rep-visitors',
    title: 'First-time visitors',
    category: 'Outreach',
    frequency: 'Weekly',
    summary: 'New and returning guests with source and branch split.',
    icon: UserPlus,
    tint: 'bg-[#F1F8E0] text-[#3BA776]',
  },
  {
    id: 'rep-followup',
    title: 'Follow up completion',
    category: 'Outreach',
    frequency: 'Weekly',
    summary: 'Fish Model 3-contact completion and 72h SLA compliance.',
    icon: CheckCircle2,
    tint: 'bg-[#3BA776]/12 text-[#237550]',
  },
  {
    id: 'rep-assimilation',
    title: 'Assimilation pipeline',
    category: 'Discipleship',
    frequency: 'Monthly',
    summary: 'Counts and stalled flags across all 7 pathway stages.',
    icon: GitMerge,
    tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
  },
  {
    id: 'rep-finance',
    title: 'Branch income & expenditure',
    category: 'Finance',
    frequency: 'Weekly',
    summary: '7 income and 14 expense categories by payment channel.',
    icon: Wallet,
    tint: 'bg-[#F1F8E0] text-[#1B2A4E]',
  },
  {
    id: 'rep-recon',
    title: 'Reconciliation status',
    category: 'Finance',
    frequency: 'Monthly',
    summary: 'Matched and unmatched MoMo, POS, and bank statement lines.',
    icon: GitCompare,
    tint: 'bg-[#E8ECF5] text-[#2B4373]',
  },
  {
    id: 'rep-pastoral',
    title: 'Pastoral summary counts',
    category: 'Confidential',
    frequency: 'Monthly',
    summary: 'Aggregate request and care counts without private details.',
    icon: HeartHandshake,
    tint: 'bg-[#E5534B]/12 text-[#B42318]',
  },
];

export function ReportsPage() {
  const [branchId, setBranchId] = useState('all');
  const [dateRange, setDateRange] = useState(DATE_RANGES[1]);
  const [exportModal, setExportModal] = useState<{
    report: ReportCardItem;
    format: 'PDF' | 'Excel';
  } | null>(null);

  const selectedBranch =
    BRANCHES.find((b) => b.id === branchId)?.name || 'All 9 locations';

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
                  Reports Library
                </h2>
                <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
                  Sample data
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-white/75">
                Standard church reports filtered by branch and period
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter reports by branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="gf-select-hero min-h-[42px] rounded-full border border-white/15 bg-white/12 pl-4 pr-10 text-[13px] font-semibold text-white outline-none transition-colors hover:bg-white/18 focus:border-[#A6CE39] focus:ring-4 focus:ring-[#A6CE39]/25"
            >
              {BRANCHES.map((b) => (
                <option
                  key={b.id}
                  value={b.id}
                  className="bg-white text-[#1B2A4E]"
                >
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter reports by date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="gf-select-hero min-h-[42px] rounded-full border border-white/15 bg-white/12 pl-4 pr-10 text-[13px] font-semibold text-white outline-none transition-colors hover:bg-white/18 focus:border-[#A6CE39] focus:ring-4 focus:ring-[#A6CE39]/25"
            >
              {DATE_RANGES.map((range) => (
                <option
                  key={range}
                  value={range}
                  className="bg-white text-[#1B2A4E]"
                >
                  {range}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {REPORT_LIBRARY.map((report) => {
          const Icon = report.icon;
          return (
            <article
              key={report.id}
              className="gf-card gf-card-hover flex flex-col justify-between gap-5 p-6"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${report.tint}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <StatusPill
                    label={report.frequency}
                    variant={
                      report.category === 'Confidential' ? 'danger' : 'info'
                    }
                  />
                </div>
                <h3 className="mt-4 text-[16px] font-semibold text-[#1B2A4E]">
                  {report.title}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#8A919A]">
                  {report.summary}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setExportModal({ report, format: 'PDF' })}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1B2A4E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#2B4373]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => setExportModal({ report, format: 'Excel' })}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-xs font-bold text-[#1B2A4E] transition-colors hover:bg-[#97be2f]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={Boolean(exportModal)}
        onClose={() => setExportModal(null)}
        title="Export prepared"
        eyebrow="Reports Library"
        icon={<Download className="h-5 w-5" />}
        description="Sample preview export — no file downloaded"
      >
        {exportModal && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-[14px] bg-[#F1F8E0] p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#A6CE39] text-[#1B2A4E]">
                <Download className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-[#1B2A4E]">
                  {exportModal.report.title} ({exportModal.format})
                </p>
                <p className="text-xs text-[#5C636B]">
                  {selectedBranch} · {dateRange}
                </p>
              </div>
            </div>
            <p className="text-[13px] leading-relaxed text-[#5C636B]">
              In the live system, this generates a watermarked{' '}
              {exportModal.format} report scoped to your role permissions and
              logs the export in the audit trail.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setExportModal(null)}
                className="min-h-[42px] rounded-full bg-[#1B2A4E] px-6 text-[13px] font-bold text-white"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
