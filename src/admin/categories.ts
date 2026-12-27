import { AccessLevel, DocCategoryId, VaultCategory, VaultFileType } from './types';

export const MAX_VAULT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_FILE_TYPES: Record<
  VaultFileType,
  { label: string; exts: string[]; mimes: string[] }
> = {
  pdf: {
    label: 'PDF',
    exts: ['pdf'],
    mimes: ['application/pdf'],
  },
  docx: {
    label: 'Word',
    exts: ['doc', 'docx'],
    mimes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  },
  xlsx: {
    label: 'Excel',
    exts: ['xls', 'xlsx'],
    mimes: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  },
  pptx: {
    label: 'PowerPoint',
    exts: ['ppt', 'pptx'],
    mimes: [
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
  },
  image: {
    label: 'Image',
    exts: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
    mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  },
};

export const ACCEPT_ATTRIBUTE =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,application/pdf,image/*';

/**
 * Default Vault Categories (D1).
 * Editable in Settings later; suggested retention rules carry toConfirm: true.
 */
export const VAULT_CATEGORIES: VaultCategory[] = [
  {
    id: 'governance',
    label: 'Governance',
    examples: 'Constitution, registration, policies, board papers',
    defaultLevel: 'Internal',
    defaultOwner: 'Head of Administration',
    approverRole: 'General Overseer',
    reviewMonths: 12,
    retentionRule: 'Keep permanently',
  },
  {
    id: 'meetings',
    label: 'Meetings',
    examples: 'Agendas, minutes, reports',
    defaultLevel: 'Internal',
    defaultOwner: 'Church Secretary',
    approverRole: 'Resident Pastor',
    reviewMonths: 12,
    retentionRule: '7 years',
    toConfirm: true,
  },
  {
    id: 'property',
    label: 'Property',
    examples: 'Land documents, building plans, permits, leases',
    defaultLevel: 'Confidential',
    defaultOwner: 'Head of Administration',
    approverRole: 'General Overseer',
    reviewMonths: 12,
    retentionRule: 'Keep permanently',
  },
  {
    id: 'finance',
    label: 'Finance',
    examples: 'Audited accounts, cashbooks, bank letters, receipts',
    defaultLevel: 'Confidential',
    defaultOwner: 'Church Treasurer',
    approverRole: 'General Overseer',
    reviewMonths: 12,
    retentionRule: '7 years after audit',
    toConfirm: true,
  },
  {
    id: 'legal',
    label: 'Legal',
    examples: 'Contracts, agreements, insurance',
    defaultLevel: 'Confidential',
    defaultOwner: 'Head of Administration',
    approverRole: 'General Overseer',
    reviewMonths: 6,
    retentionRule: '10 years after expiry',
    toConfirm: true,
  },
  {
    id: 'church-records',
    label: 'Church records',
    examples: 'Baptism, marriage, dedication, certificates',
    defaultLevel: 'Confidential',
    defaultOwner: 'Church Secretary',
    approverRole: 'Resident Pastor',
    reviewMonths: 24,
    retentionRule: 'Keep permanently',
  },
  {
    id: 'staff',
    label: 'Staff',
    examples: 'Contracts, appointment letters, reviews',
    defaultLevel: 'Restricted',
    defaultOwner: 'Head of Administration',
    approverRole: 'General Overseer',
    reviewMonths: 12,
    retentionRule: '7 years after exit',
    toConfirm: true,
  },
  {
    id: 'forms',
    label: 'Forms',
    examples: 'Membership, visitor, requisition, welfare',
    defaultLevel: 'Everyone',
    defaultOwner: 'Church Secretary',
    approverRole: 'Head of Administration',
    reviewMonths: 12,
    retentionRule: '3 years',
    toConfirm: true,
  },
  {
    id: 'programmes',
    label: 'Programmes',
    examples: 'Calendars, service schedules, event plans',
    defaultLevel: 'Everyone',
    defaultOwner: 'Church Secretary',
    approverRole: 'Resident Pastor',
    reviewMonths: 6,
    retentionRule: '2 years',
    toConfirm: true,
  },
  {
    id: 'media',
    label: 'Media',
    examples: 'Logo, approved photos, brand files',
    defaultLevel: 'Everyone',
    defaultOwner: 'Head of Media',
    approverRole: 'Head of Administration',
    reviewMonths: 12,
    retentionRule: 'Keep while active',
    toConfirm: true,
  },
];

export const CATEGORY_MAP: Record<DocCategoryId, VaultCategory> = Object.fromEntries(
  VAULT_CATEGORIES.map((c) => [c.id, c]),
) as Record<DocCategoryId, VaultCategory>;

export const ACCESS_LEVEL_INFO: Record<
  AccessLevel,
  { short: string; help: string; bg: string; text: string; border: string; watermark: boolean }
> = {
  Everyone: {
    short: 'Everyone',
    help: 'All signed-in members in scope.',
    bg: 'bg-[#EEF5E1]',
    text: 'text-[#2D4705]',
    border: 'border-[#C8DF96]',
    watermark: false,
  },
  Internal: {
    short: 'Internal',
    help: 'Staff and leaders in scope.',
    bg: 'bg-[#E8ECF5]',
    text: 'text-[#1B2A4E]',
    border: 'border-[#C9D2E6]',
    watermark: false,
  },
  Confidential: {
    short: 'Confidential',
    help: 'Named roles only. Previews are watermarked.',
    bg: 'bg-[#FFF4E0]',
    text: 'text-[#7D4B0A]',
    border: 'border-[#EBD0A2]',
    watermark: true,
  },
  Restricted: {
    short: 'Restricted',
    help: 'Named people only. Every view is logged and watermarked.',
    bg: 'bg-[#FCECEB]',
    text: 'text-[#8E241E]',
    border: 'border-[#E8B8B5]',
    watermark: true,
  },
};

/** Terms that indicate Care/pastoral/welfare/safeguarding records that must NEVER enter the Vault. */
export const CARE_BLOCK_PATTERNS: RegExp[] = [
  /\bsafeguarding\b/i,
  /\bpastoral\s+(note|case|journal|counsell?ing)\b/i,
  /\bcounsell?ing\s+(note|record|file|session)\b/i,
  /\bprayer\s+request\b/i,
  /\bwelfare\s+(case|file|assessment|aid\s+record)\b/i,
  /\bchild\s+protection\b/i,
  /\babuse\s+report\b/i,
];
