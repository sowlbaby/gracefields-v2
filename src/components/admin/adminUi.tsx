import { ComponentType, ReactNode } from 'react';
import {
  Archive,
  Award,
  Baby,
  BookOpen,
  Boxes,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  Clock,
  DoorOpen,
  Droplets,
  FileBadge,
  FileClock,
  FileQuestion,
  Files,
  FileSignature,
  FileSpreadsheet,
  FileText,
  FileUser,
  Flower2,
  FolderLock,
  Globe,
  HandHelping,
  Heart,
  IdCard,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Lock,
  Mail,
  MailCheck,
  Package,
  Presentation,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UsersRound,
  Wrench,
} from 'lucide-react';
import { ACCESS_LEVEL_INFO } from '../../admin/categories';
import { AccessLevel, DocStatus, ScanStatus, VaultFileType, VaultScopeKind } from '../../admin/types';
import { HQ, getBranch } from '../../settings/branches';
import { BranchId } from '../../settings/types';

export const ADMIN_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Archive,
  Award,
  Baby,
  BookOpen,
  Boxes,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  Clock,
  DoorOpen,
  Droplets,
  FileBadge,
  FileClock,
  FileQuestion,
  Files,
  FileSignature,
  FileText,
  FileUser,
  Flower2,
  FolderLock,
  HandHelping,
  Heart,
  IdCard,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Mail,
  MailCheck,
  Package,
  Scale,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UsersRound,
  Wrench,
};

export function AdminIcon({ name, className = 'h-4 w-4' }: { name: string; className?: string }) {
  const Icon = ADMIN_ICONS[name] ?? LayoutDashboard;
  return <Icon className={className} />;
}

/**
 * Part 1 card rule: flat white card, 1px solid #DDE0E6, 16px radius, 24px padding.
 * Solid colours only. No shadows, no accent strips, no nested boxes.
 */
export function ACard({
  title,
  action,
  children,
  className = '',
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[16px] border border-[#DDE0E6] bg-white p-6 ${className}`}>
      {title && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold text-[#1B2A4E]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Level badge (D3: icon and text, never colour alone). */
export function LevelBadge({ level }: { level: AccessLevel }) {
  const meta = ACCESS_LEVEL_INFO[level];
  const Icon =
    level === 'Everyone'
      ? Globe
      : level === 'Internal'
        ? Building2
        : level === 'Confidential'
          ? Lock
          : ShieldAlert;
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-bold ${meta.bg} ${meta.text} ${meta.border}`}
      title={meta.help}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {meta.short}
    </span>
  );
}

export function FileTypeBadge({ type, size = 'md' }: { type: VaultFileType; size?: 'sm' | 'md' | 'lg' }) {
  const map: Record<VaultFileType, { Icon: typeof FileText; bg: string; fg: string; label: string }> = {
    pdf: { Icon: FileText, bg: 'bg-[#FCECEB]', fg: 'text-[#B42318]', label: 'PDF' },
    docx: { Icon: FileText, bg: 'bg-[#E8ECF5]', fg: 'text-[#1B2A4E]', label: 'Word' },
    xlsx: { Icon: FileSpreadsheet, bg: 'bg-[#EAF5EF]', fg: 'text-[#1F6B4A]', label: 'Excel' },
    pptx: { Icon: Presentation, bg: 'bg-[#FFF4E0]', fg: 'text-[#945B12]', label: 'PPT' },
    image: { Icon: ImageIcon, bg: 'bg-[#EEF5E1]', fg: 'text-[#3F5D0A]', label: 'Image' },
  };
  const m = map[type];
  const Icon = m.Icon;
  const dim = size === 'lg' ? 'h-12 w-12 rounded-[14px]' : size === 'sm' ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[12px]';
  const iconDim = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${dim} ${m.bg} ${m.fg}`} title={m.label}>
      <Icon className={iconDim} aria-hidden="true" />
      <span className="sr-only">{m.label}</span>
    </span>
  );
}

export function DocStatusTag({ status }: { status: DocStatus }) {
  const map: Record<DocStatus, string> = {
    Approved: 'bg-[#EAF5EF] text-[#1F6B4A]',
    'Needs review': 'bg-[#FFF4E0] text-[#7D4B0A]',
    Draft: 'bg-[#F2F4F8] text-[#5C636B]',
    Archived: 'bg-[#E8ECF5] text-[#2B4373]',
    Bin: 'bg-[#FCECEB] text-[#8E241E]',
  };
  return (
    <span className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold ${map[status]}`}>
      {status}
    </span>
  );
}

export function ScanBadge({ status }: { status: ScanStatus }) {
  if (status === 'Clean') return null;
  if (status === 'Scanning') {
    return (
      <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#FFF4E0] px-2.5 text-[11px] font-bold text-[#7D4B0A]">
        <Clock className="h-3 w-3" />
        Scanning
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#FCECEB] px-2.5 text-[11px] font-bold text-[#8E241E]">
      <ShieldAlert className="h-3 w-3" />
      Blocked
    </span>
  );
}

export function formatVaultScope(scope: VaultScopeKind, branchId?: BranchId): string {
  if (scope === 'church') return 'Church wide';
  if (scope === 'hq') return HQ.name;
  if (scope === 'branch' && branchId) return getBranch(branchId).name;
  return 'Group';
}

export const adminPrimaryBtn =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#A6CE39] px-4 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F] disabled:cursor-not-allowed disabled:opacity-50';
export const adminDarkBtn =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#1B2A4E] px-4 text-[13px] font-bold text-white transition-colors hover:bg-[#2B4373] disabled:cursor-not-allowed disabled:opacity-50';
export const adminGhostBtn =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-semibold text-[#1B2A4E] transition-colors hover:bg-[#F4F6FA] disabled:cursor-not-allowed disabled:opacity-50';
export const adminInputCls =
  'h-10 w-full rounded-[10px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] font-medium text-[#1B2A4E] placeholder:text-[#8A919A] focus:border-[#2B4373] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';

export function AdminSoonPage({ title, icon }: { title: string; icon?: string }) {
  return (
    <ACard>
      <div className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#E8ECF5] text-[#1B2A4E]">
            <AdminIcon name={icon ?? 'Clock'} className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-bold text-[#1B2A4E]">{title}</h1>
              <span className="inline-flex h-6 items-center rounded-full bg-[#ECEEF2] px-2.5 text-[11px] font-bold text-[#5C636B]">
                Soon
              </span>
            </div>
            <p className="mt-0.5 text-[13px] text-[#5C636B]">Ready in a coming update.</p>
          </div>
        </div>
      </div>
    </ACard>
  );
}
