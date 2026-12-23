import { ActivityStatus, MembershipStatus, PersonRecord } from '../../data/peopleData';
import { StatusVariant } from '../../types';

export const AVATAR_TONES: Record<PersonRecord['avatarTone'], string> = {
  navy: 'bg-[#1B2A4E] text-white',
  blue: 'bg-[#2B4373] text-white',
  accent: 'bg-[#A6CE39] text-[#1B2A4E]',
  tint: 'bg-[#E8ECF5] text-[#1B2A4E]',
};

export function activityStatusVariant(status: ActivityStatus): StatusVariant {
  if (status === 'Active') return 'active';
  if (status === 'At risk') return 'warning';
  if (status === 'Exempt') return 'info';
  return 'neutral';
}

export function membershipStatusVariant(status: MembershipStatus): StatusVariant {
  if (status === 'Member') return 'active';
  if (status === 'New Members Class') return 'info';
  if (status === 'Regular visitor') return 'accent';
  if (status === 'First time visitor') return 'warning';
  if (status === 'Deceased') return 'neutral';
  if (status === 'Relocated' || status === 'Transferred out' || status === 'Left church') {
    return 'danger';
  }
  return 'neutral';
}

export function displayNameWithTitle(person: Pick<PersonRecord, 'title' | 'fullName'>): string {
  return person.title ? `${person.title} ${person.fullName}` : person.fullName;
}

export function formatGhanaPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('233') && local.length >= 12) {
    local = `0${local.slice(3)}`;
  }
  if (local.length <= 3) return local;
  if (local.length <= 6) return `${local.slice(0, 3)} ${local.slice(3)}`;
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 10)}`;
}

export function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function toWhatsAppHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('233')
    ? digits
    : digits.startsWith('0')
      ? `233${digits.slice(1)}`
      : digits;
  return `https://wa.me/${intl}`;
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');
}

export function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

export function exportPeopleCsv(
  rows: PersonRecord[],
  includeContact: boolean,
): void {
  const headers = [
    'System ID',
    'Membership No',
    'Title',
    'Full Name',
    'Categories',
    'Branch',
    'Membership Status',
    'Activity Status',
    'Homecell',
    'Departments',
    'Joined Date',
    'Last Attended',
    ...(includeContact ? ['Phone', 'Email'] : []),
  ];

  const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escape).join(','),
    ...rows.map((p) =>
      [
        p.id,
        p.membershipNo || 'Pending',
        p.title ?? '',
        p.fullName,
        p.categories.join('; '),
        p.branchName,
        p.membershipStatus,
        p.status,
        p.homecell,
        p.departments.join('; '),
        p.joinedDate,
        p.lastAttended,
        ...(includeContact ? [p.phone, p.email] : []),
      ]
        .map(escape)
        .join(','),
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gracefields-people-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
