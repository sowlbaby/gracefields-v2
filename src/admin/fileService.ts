import { HQ, getBranch } from '../settings/branches';
import { BranchId } from '../settings/types';
import { ALLOWED_FILE_TYPES, CARE_BLOCK_PATTERNS, CATEGORY_MAP, MAX_VAULT_FILE_BYTES } from './categories';
import { DocCategoryId, ScanStatus, VaultDocument, VaultFileType, VaultScopeKind } from './types';

/**
 * Shared private File Service (Phase 1).
 * Single place for validation, auto-naming, SHA-256-style fingerprinting,
 * virus scan gating, duplicate detection, and Care isolation.
 */

export interface FileValidationResult {
  ok: boolean;
  error?: string;
  fileType?: VaultFileType;
  ext?: string;
  mimeType?: string;
}

export function detectFileType(fileName: string, mimeType = ''): { fileType: VaultFileType; ext: string; mime: string } | null {
  const ext = (fileName.split('.').pop() ?? '').toLowerCase();
  const entries = Object.entries(ALLOWED_FILE_TYPES) as [VaultFileType, (typeof ALLOWED_FILE_TYPES)[VaultFileType]][];
  for (const [type, meta] of entries) {
    if (meta.exts.includes(ext) || (mimeType && meta.mimes.includes(mimeType))) {
      return {
        fileType: type,
        ext: ext || meta.exts[0],
        mime: mimeType || meta.mimes[0],
      };
    }
  }
  if (mimeType.startsWith('image/')) {
    return { fileType: 'image', ext: ext || 'jpg', mime: mimeType };
  }
  return null;
}

/** Shared validator delegated to by Finance attachments and Vault uploads alike. */
export function validateFileUpload(
  input: { name: string; size: number; type?: string },
  opts?: { maxBytes?: number; allowedTypes?: VaultFileType[] },
): FileValidationResult {
  const maxBytes = opts?.maxBytes ?? MAX_VAULT_FILE_BYTES;
  if (!input.name.trim()) {
    return { ok: false, error: 'Choose a file first.' };
  }
  if (/\.(exe|bat|cmd|sh|js|vbs|msi|apk|scr)$/i.test(input.name)) {
    return { ok: false, error: 'Executable files are not allowed.' };
  }
  const detected = detectFileType(input.name, input.type);
  if (!detected) {
    return { ok: false, error: 'Allowed: PDF, Word, Excel, PowerPoint or images.' };
  }
  if (opts?.allowedTypes && !opts.allowedTypes.includes(detected.fileType)) {
    const labels = opts.allowedTypes.map((t) => ALLOWED_FILE_TYPES[t].label).join(', ');
    return { ok: false, error: `Only ${labels} files are allowed here.` };
  }
  if (input.size <= 0) {
    return { ok: false, error: 'This file is empty.' };
  }
  if (input.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return { ok: false, error: `File is larger than ${mb} MB.` };
  }
  return {
    ok: true,
    fileType: detected.fileType,
    ext: detected.ext,
    mimeType: detected.mime,
  };
}

/** Explicit Care isolation: prayer, pastoral, welfare and safeguarding stay in Care. */
export function checkCareIsolation(text: string): { blocked: boolean; reason?: string } {
  const hit = CARE_BLOCK_PATTERNS.find((rx) => rx.test(text));
  if (hit) {
    return {
      blocked: true,
      reason: 'Prayer, pastoral, welfare and safeguarding files belong in Care, never in the Document Vault.',
    };
  }
  return { blocked: false };
}

const slugWord = (s: string) =>
  s
    .replace(/\(.*?\)/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');

export function scopeSlug(scope: VaultScopeKind, branchId?: BranchId): string {
  if (scope === 'church') return 'Church';
  if (scope === 'hq') return HQ.code;
  if (branchId) {
    const b = getBranch(branchId);
    return b.name.startsWith('Branch ') ? `Branch${b.code.slice(1)}` : slugWord(b.name);
  }
  return 'Group';
}

/**
 * Automatic document filename (D4):
 * e.g. 2027-01-12_Minutes_Leadership_Ahodwo_v1.pdf
 */
export function buildAutoFileName(input: {
  documentDate: string;
  category: DocCategoryId;
  title: string;
  scope: VaultScopeKind;
  branchId?: BranchId;
  version: number;
  ext: string;
}): string {
  const date = input.documentDate.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const cat = slugWord(CATEGORY_MAP[input.category].label);
  const titlePart = slugWord(input.title) || 'Document';
  const where = scopeSlug(input.scope, input.branchId);
  const cleanExt = input.ext.replace(/^\./, '').toLowerCase() || 'pdf';
  return `${date}_${cat}_${titlePart}_${where}_v${Math.max(1, input.version)}.${cleanExt}`;
}

/** Deterministic hex digest for synchronous mock/fingerprint checks. */
export function syncFingerprint(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}${((h1 ^ h2) >>> 0).toString(16).padStart(8, '0')}`;
}

/** Simulated virus scan (blocks obvious test tokens like "eicar" or "virus"). */
export function runVirusScan(fileName: string): { status: ScanStatus; note: string } {
  if (/eicar|virus|malware|trojan/i.test(fileName)) {
    return { status: 'Blocked', note: 'Flagged by virus check. File locked and cannot be opened.' };
  }
  return { status: 'Clean', note: 'Checked and clean.' };
}

/** Warn about possible duplicates among docs the user can already see. */
export function findPossibleDuplicates(
  visibleExisting: VaultDocument[],
  candidate: { title: string; category: DocCategoryId; fingerprint?: string; branchId?: BranchId },
): VaultDocument[] {
  const titleNorm = candidate.title.trim().toLowerCase();
  return visibleExisting.filter((d) => {
    if (d.status === 'Bin') return false;
    if (candidate.fingerprint && d.fingerprint === candidate.fingerprint) return true;
    if (!titleNorm || titleNorm.length < 4) return false;
    const existingNorm = d.title.trim().toLowerCase();
    const sameCategory = d.category === candidate.category;
    const sameBranch = !candidate.branchId || d.branchId === candidate.branchId;
    return sameCategory && sameBranch && (existingNorm === titleNorm || existingNorm.includes(titleNorm) || titleNorm.includes(existingNorm));
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function daysUntil(dateStr: string | undefined, refDate = '2026-12-24'): number | null {
  if (!dateStr) return null;
  const ms = Date.parse(dateStr.slice(0, 10)) - Date.parse(refDate.slice(0, 10));
  return Math.round(ms / 86400000);
}

export function createLinkToken(seed: string): string {
  return `vlt_${syncFingerprint(seed).slice(0, 16)}`;
}
