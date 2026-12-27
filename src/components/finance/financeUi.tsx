import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileBarChart,
  Globe,
  Landmark,
  LayoutGrid,
  Lock,
  ReceiptText,
  HandCoins,
  ClipboardCheck,
  ListChecks,
  MessageSquareText,
  MoreHorizontal,
  Gauge,
  Building,
  WifiOff,
  CalendarCheck,
  Library,
  RotateCcw,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { FinanceEntry, LEDGERS, LevelView, Method } from '../../data/financeData';
import { useAuthRole } from '../../context/AuthRoleContext';
import { UserRoleId } from '../../types';
import { financeAccess, financeRole } from './financeAccess';
import { HeroArt } from '../layout/HeroArt';

/* ---------------- hero ---------------- */

type Section = 'overview' | 'collections' | 'ledgers' | 'pledges' | 'requisitions' | 'reports' | 'monthly' | 'money' | 'reconcile' | 'periods' | 'reversals' | 'library' | 'receipts' | 'budgets' | 'projects';
/** Everyday sections sit in the bar; less frequent ones go under More so the bar fits on one row. */
const SECTIONS: { label: string; path: string; icon: typeof LayoutGrid; kind: Section; more?: boolean }[] = [
  { label: 'Overview', path: '/finance', icon: LayoutGrid, kind: 'overview' },
  { label: 'Collections', path: '/finance/collections', icon: ClipboardList, kind: 'collections' },
  { label: 'Income', path: '/finance/income', icon: ArrowDownRight, kind: 'ledgers' },
  { label: 'Expenses', path: '/finance/expenses', icon: ReceiptText, kind: 'ledgers' },
  { label: 'Weekly', path: '/finance/reports', icon: FileBarChart, kind: 'reports' },
  { label: 'Monthly', path: '/finance/monthly', icon: CalendarCheck, kind: 'monthly' },
  { label: 'Transfers', path: '/finance/transfers', icon: ArrowLeftRight, kind: 'money' },
  { label: 'Pledges', path: '/finance/pledges', icon: HandCoins, kind: 'pledges' },
  { label: 'Requisitions', path: '/finance/requisitions', icon: ClipboardCheck, kind: 'requisitions' },
  { label: 'Reconcile', path: '/finance/reconcile', icon: ListChecks, kind: 'reconcile', more: true },
  { label: 'Periods', path: '/finance/periods', icon: CalendarRange, kind: 'periods', more: true },
  { label: 'Reversals', path: '/finance/reversals', icon: RotateCcw, kind: 'reversals', more: true },
  { label: 'Library', path: '/finance/library', icon: Library, kind: 'library', more: true },
  { label: 'Receipts', path: '/finance/receipts', icon: MessageSquareText, kind: 'receipts', more: true },
  { label: 'Budgets', path: '/finance/budgets', icon: Gauge, kind: 'budgets', more: true },
  { label: 'Projects', path: '/finance/projects', icon: Building, kind: 'projects', more: true },
];

/** Which finance sections a role can open; the pages enforce the same rules. */
export function sectionAllowed(roleId: UserRoleId, k: Section) {
  const access = financeAccess(roleId);
  if (!access) return false;
  if (access.consolidatedOnly) return k === 'monthly';
  if (access.requisitionsOnly) return k === 'requisitions';
  if (access.countOnly) return k === 'collections';
  if (access.summaryOnly) return k === 'overview' || k === 'requisitions';
  if (access.statusOnly) return k === 'overview' || k === 'reports';
  if (financeRole(roleId).isHeadAdmin) return ['overview', 'reports', 'monthly', 'periods', 'library', 'requisitions', 'projects'].includes(k);
  // Projects and investments: leadership overview and HQ Treasury only.
  if (k === 'projects') return financeRole(roleId).isGO || financeRole(roleId).isChurchTreasurer;
  const churchWide = access.views.includes('church');
  if ((k === 'monthly' || k === 'receipts') && !churchWide) return false;
  return true;
}

const sectionActive = (path: string, pathname: string) =>
  path === '/finance' ? pathname === '/finance' : pathname.startsWith(path) || (path === '/finance/transfers' && pathname.startsWith('/finance/remittances'));

function FinanceSubNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { roleId } = useAuthRole();
  const [open, setOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const shown = SECTIONS.filter((s) => sectionAllowed(roleId, s.kind));
  // Few sections: show them all in the bar.
  const main = shown.length <= 9 ? shown : shown.filter((s) => !s.more);
  const extra = shown.filter((s) => !main.includes(s));
  const activeExtra = extra.find((s) => sectionActive(s.path, pathname));

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => moreRef.current && !moreRef.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pill = (active: boolean) =>
    `inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors ${active ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'}`;
  return (
    <nav aria-label="Finance module sections" className="flex max-w-full items-center gap-1 rounded-full bg-white/10 p-1 sm:inline-flex">
      <div className="flex min-w-0 overflow-x-auto gf-no-scrollbar">
        {main.map((s) => (
          <button key={s.path} type="button" onClick={() => navigate(s.path)} className={pill(sectionActive(s.path, pathname))} aria-current={sectionActive(s.path, pathname) ? 'page' : undefined}>
            <s.icon className="h-4 w-4" />
            {s.label}
          </button>
        ))}
      </div>
      {extra.length > 0 && (
        <div className="relative shrink-0" ref={moreRef}>
          <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={pill(!!activeExtra)}>
            {activeExtra ? <activeExtra.icon className="h-4 w-4" /> : <MoreHorizontal className="h-4 w-4" />}
            {activeExtra ? activeExtra.label : 'More'}
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {open && (
            <div role="menu" aria-label="More finance sections" className="absolute right-0 z-40 mt-2 w-52 rounded-2xl bg-white p-1.5 shadow-[0_14px_36px_rgba(27,42,78,0.18)]">
              {extra.map((s) => (
                <button
                  key={s.path}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    navigate(s.path);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold ${sectionActive(s.path, pathname) ? 'bg-[#EEF1F6] text-[#1B2A4E]' : 'text-[#363F48] hover:bg-[#F7F8FB]'}`}
                >
                  <s.icon className="h-4 w-4 text-[#2B4373]" />
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/14';
export const heroPrimaryButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]';

export function FinanceHeroCard({
  title,
  subtitle,
  chip,
  status,
  tooltip,
  actions,
  toolbar,
  overlapBelow = false,
}: {
  title: string;
  subtitle: string;
  chip?: string;
  status?: ReactNode;
  tooltip?: string;
  actions?: ReactNode;
  /** Ledger chip or level switcher, shown under the subtitle. */
  toolbar?: ReactNode;
  overlapBelow?: boolean;
}) {
  return (
    <>
    <OfflineBanner />
    <section className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${overlapBelow ? 'pb-16' : 'pb-7'}`}>
      <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <HeroArt />
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <HeroTitle title={title} />
            {chip && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">{chip}</span>}
            {status}
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
          {toolbar && <div className="pt-3">{toolbar}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      <div className="mt-6">
        <FinanceSubNav />
      </div>
    </section>
    </>
  );
}

/* ---------------- level switcher ---------------- */

export const levelName = (v: LevelView) => (v === 'church' ? 'Church wide' : LEDGERS.find((l) => l.id === v)!.name);

function LevelIcon({ v, className }: { v: LevelView; className?: string }) {
  if (v === 'church') return <Globe className={className} />;
  if (v === 'hq') return <Building2 className={className} />;
  return <Landmark className={className} />;
}

/** "Church wide | HQ Central | branch picker" pill. Branches sit in a dropdown so the pill stays short on phones. */
export function LevelSwitcher({ views, value, onChange }: { views: LevelView[]; value: LevelView; onChange: (v: LevelView) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const branches = views.filter((v) => v !== 'church' && v !== 'hq');
  const branchActive = (branches as LevelView[]).includes(value);
  const seg = (active: boolean) =>
    `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold transition-colors sm:px-3.5 sm:text-[12.5px] [&>svg:first-child]:hidden sm:[&>svg:first-child]:block ${
      active ? 'bg-[#1B2A4E] text-white' : 'text-[#1B2A4E] hover:bg-[#F2F4F8]'
    }`;

  return (
    <div ref={ref} className="relative inline-flex max-w-full rounded-full border border-[#DDE0E6] bg-white p-1" role="group" aria-label="Finance level">
      {views.includes('church') && (
        <button type="button" aria-pressed={value === 'church'} onClick={() => onChange('church')} className={seg(value === 'church')}>
          <Globe className="h-4 w-4" />
          Church wide
        </button>
      )}
      {views.includes('hq') && (
        <button type="button" aria-pressed={value === 'hq'} onClick={() => onChange('hq')} className={seg(value === 'hq')}>
          <Building2 className="h-4 w-4" />
          HQ Central
        </button>
      )}
      {branches.length > 0 && (
        <button type="button" aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((o) => !o)} className={seg(branchActive)}>
          <Landmark className="h-4 w-4" />
          <span className="max-w-[120px] truncate">{branchActive ? levelName(value) : 'Branch'}</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      )}
      {open && (
        <div role="listbox" aria-label="Branch ledger" className="absolute top-full right-0 z-30 mt-2 w-56 rounded-2xl border border-[#DDE0E6] bg-white p-1.5 shadow-lg">
          {branches.map((b) => (
            <button
              key={b}
              type="button"
              role="option"
              aria-selected={value === b}
              onClick={() => {
                onChange(b);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F2F4F8]"
            >
              {levelName(b)}
              {value === b && <Check className="h-4 w-4 text-[#2B4373]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Read-only ledger chip for roles fixed to one ledger. */
export function LedgerChip({ v }: { v: LevelView }) {
  return (
    <span className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E]">
      <LevelIcon v={v} className="h-4 w-4 text-[#2B4373]" />
      {levelName(v)}
      <Lock className="h-3.5 w-3.5 text-[#8A919A]" aria-label="Fixed to your ledger" />
    </span>
  );
}

/* ---------------- cards ---------------- */

export function FinCard({ title, action, children, className = '', tooltip }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; tooltip?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-[#DDE0E6] bg-white p-6 ${className}`}>
      {title && (
        <>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#1B2A4E]">
              {title}
              {tooltip && <InfoTooltip text={tooltip} />}
            </h3>
            {action}
          </div>
          <div className="-mx-6 my-4 h-px bg-[#EEF1F6]" />
        </>
      )}
      {children}
    </section>
  );
}

export function CardLink({ children, onClick, disabledReason }: { children: ReactNode; onClick?: () => void; disabledReason?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!!disabledReason}
      title={disabledReason}
      className="text-[12.5px] font-bold text-[#2B4373] hover:underline disabled:cursor-not-allowed disabled:text-[#8A919A] disabled:no-underline"
    >
      {children}
    </button>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="pt-8 text-[18px] font-bold text-[#1B2A4E]">{children}</h2>;
}

/** Release tag on the navy hero. */
export function HeroPhaseChip({ phase }: { phase: 2 | 3 }) {
  return <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white/85">Phase {phase}</span>;
}

export function PhaseChip({ phase }: { phase: 2 | 3 }) {
  return <span className="rounded-full bg-[#ECEEF2] px-2 py-0.5 text-[10.5px] font-bold text-[#5C636B]">Phase {phase}</span>;
}

/** Shown where data exists but this role may not see it. */
export function Restricted({ label = 'Restricted' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#8A919A]" title="Not visible for your role">
      <Lock className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export function TrendChip({ now, prev, invert = false, label }: { now: number; prev: number; invert?: boolean; label: string }) {
  if (!prev) return <span className="text-[11.5px] font-semibold text-[#8A919A]">No prior data</span>;
  const pct = ((now - prev) / Math.abs(prev)) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11.5px] font-semibold text-[#5C636B]" title={label}>
      <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold ${good ? 'bg-[#3BA776]/12 text-[#246E4C]' : 'bg-[#E5534B]/12 text-[#B03A33]'}`}>
        <Icon className="h-3 w-3" />
        {Math.abs(pct).toFixed(0)}%
      </span>
      {label}
    </span>
  );
}

export function KpiTile({ icon, value, label, trend, float = false }: { icon: ReactNode; value: ReactNode; label: string; trend?: ReactNode; float?: boolean }) {
  // The same figure card as every other module: icon square, big number, label underneath.
  const size = typeof value === 'string' && value.length > 12 ? 'text-[20px]' : typeof value === 'string' && value.length > 9 ? 'text-[24px]' : 'text-[28px]';
  return (
    <div className={`gf-card flex min-w-0 items-center gap-3.5 p-4 sm:p-5 ${float ? 'gf-card-float' : ''}`}>
      <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#E8ECF5] text-[#1B2A4E] sm:flex [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
      <div className="min-w-0">
        <p className={`${size} font-extrabold leading-none break-words tabular-nums text-[#1B2A4E]`}>{value}</p>
        <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{label}</p>
        {trend && <div className="mt-1.5">{trend}</div>}
      </div>
    </div>
  );
}

/* ---------------- methods ---------------- */

export function MethodIcon({ method, className = 'h-4 w-4' }: { method: Method; className?: string }) {
  const Icon = method === 'Cash' ? Banknote : method === 'MoMo' ? Smartphone : method === 'POS' ? CreditCard : method === 'Bank transfer' ? Landmark : Globe;
  return (
    <span title={method} className="inline-flex">
      <Icon className={className} aria-label={method} />
    </span>
  );
}

export const MethodWallet = Wallet;

/* ---------------- report stepper ---------------- */

const STEPS = ['Draft', 'Submitted', 'Checked by Admin', 'Approved', 'Locked'] as const;

/** stepIndex: 0 Draft ... 4 Locked. HQ Central has no admin check, so it skips that step. */
export function ReportStepper({ stepIndex, hq = false, returned = false }: { stepIndex: number; hq?: boolean; returned?: boolean }) {
  const steps = STEPS.filter((s) => !(hq && s === 'Checked by Admin'));
  const idx = hq && stepIndex >= 2 ? stepIndex - 1 : stepIndex;
  return (
    <ol className="flex w-full items-start" aria-label="Report progress">
      {steps.map((s, i) => {
        const done = i < idx || (i === idx && s === 'Locked');
        const current = i === idx && !done;
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={`absolute top-3.5 right-1/2 h-0.5 w-full ${i <= idx ? 'bg-[#2B4373]' : 'bg-[#DDE0E6]'}`} aria-hidden="true" />}
            <span
              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${
                done ? 'bg-[#2B4373] text-white' : current ? (returned ? 'bg-[#F0A23B] text-[#1B2A4E]' : 'bg-[#A6CE39] text-[#1B2A4E]') : 'border border-[#DDE0E6] bg-white text-[#8A919A]'
              }`}
              aria-current={current ? 'step' : undefined}
            >
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className={`mt-1.5 px-0.5 text-[11px] leading-tight font-semibold ${current ? 'text-[#1B2A4E]' : 'text-[#5C636B]'}`}>
              {current && returned ? 'Returned' : s}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- toast ---------------- */

export function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  const show = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };
  return [toast, show] as const;
}

/** Income green, expense red, transfers neutral blue (they are neither). */
export function EntryTypePill({ e }: { e: Pick<FinanceEntry, 'type' | 'direction'> }) {
  const cls = e.type === 'Income' ? 'bg-[#3BA776]/12 text-[#246E4C]' : e.type === 'Expense' ? 'bg-[#E5534B]/12 text-[#B03A33]' : 'bg-[#2B4373]/10 text-[#2B4373]';
  const label = e.type === 'Transfer' ? (e.direction === 'in' ? 'Transfer in' : 'Transfer out') : e.type;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>{label}</span>;
}

/** KPI tiles: a swipe row on phones, a grid from tablet up. */
export function KpiRow({ children, float = true }: { children: ReactNode; float?: boolean }) {
  return (
    <div
      className={`relative z-10 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 xl:grid-cols-4 [&>*]:w-[76%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto ${float ? 'gf-metric-row sm:px-4' : ''}`}
      aria-label="Key figures"
    >
      {children}
    </div>
  );
}

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** Shown on every finance page while the device has no connection. */
export function OfflineBanner() {
  if (useOnline()) return null;
  return (
    <p role="status" className="mb-3 flex items-start gap-2 rounded-2xl bg-[#F0A23B]/15 px-4 py-3 text-[12.5px] font-semibold text-[#8A5A12]">
      <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
      You are offline. Figures shown may be out of date and nothing can be submitted until you reconnect.
    </p>
  );
}
