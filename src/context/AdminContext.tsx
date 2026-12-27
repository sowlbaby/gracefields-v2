import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { BranchId, DemoUser } from '../settings/types';
import { INITIAL_SAVED_SEARCHES, SAMPLE_DOCUMENTS } from '../admin/sampleDocs';
import {
  LETTER_TEMPLATES,
  SAMPLE_CERTIFICATES,
  SAMPLE_GENERAL_REQUESTS,
  SAMPLE_INCOMING_LETTERS,
  SAMPLE_LETTER_REQUESTS,
} from '../admin/requestsData';
import {
  SAMPLE_ACTION_ITEMS,
  SAMPLE_COMPLIANCE_ITEMS,
  SAMPLE_CONTRACTS,
  SAMPLE_MEETINGS,
  SAMPLE_POLICIES,
} from '../admin/phase3Data';
import {
  SAMPLE_ASSET_FAULTS,
  SAMPLE_ASSET_LOANS,
  SAMPLE_ASSETS,
} from '../admin/phase4Data';
import {
  SAMPLE_BOOKINGS,
  SAMPLE_DISPOSALS,
  SAMPLE_RESOURCES,
  SAMPLE_STOCK_COUNTS,
  SAMPLE_SUPPLIES,
} from '../admin/phase5Data';
import {
  SAMPLE_REGISTER_ENTRIES,
  SAMPLE_STAFF_FILES,
} from '../admin/phase6Data';
import {
  buildAutoFileName,
  createLinkToken,
  detectFileType,
  runVirusScan,
  syncFingerprint,
} from '../admin/fileService';
import {
  AccessLevel,
  AssetCategory,
  AssetCondition,
  AssetDisposalRecord,
  AssetFault,
  AssetLoan,
  AssetRecord,
  BookableResource,
  BookingRecord,
  CertificateKind,
  CertificateRecord,
  ChurchRegisterEntry,
  ComplianceItem,
  ContractRecord,
  DocActivityEntry,
  DocCategoryId,
  DocStatus,
  GeneralRequest,
  IncomingLetter,
  LetterKind,
  LetterRequest,
  MeetingActionItem,
  MeetingGroup,
  MeetingMinuteItem,
  MeetingRecord,
  PaperOriginalLocation,
  PolicyRecord,
  RegisterKind,
  SavedVaultSearch,
  StaffFileRecord,
  StockCountEntry,
  StockCountSession,
  SupplyItem,
  VaultDocument,
  VaultScopeKind,
  VaultViewLink,
} from '../admin/types';
import { getBranch } from '../settings/branches';

const STORAGE_KEY = 'gf_admin_vault_v6';

interface AdminStoreState {
  docs: VaultDocument[];
  links: VaultViewLink[];
  savedSearches: SavedVaultSearch[];
  letters: LetterRequest[];
  certificates: CertificateRecord[];
  incoming: IncomingLetter[];
  generalRequests: GeneralRequest[];
  meetings: MeetingRecord[];
  actionItems: MeetingActionItem[];
  compliance: ComplianceItem[];
  policies: PolicyRecord[];
  contracts: ContractRecord[];
  assets: AssetRecord[];
  loans: AssetLoan[];
  faults: AssetFault[];
  resources: BookableResource[];
  bookings: BookingRecord[];
  stockCounts: StockCountSession[];
  supplies: SupplyItem[];
  disposals: AssetDisposalRecord[];
  registers: ChurchRegisterEntry[];
  staffFiles: StaffFileRecord[];
}

export interface UploadDocInput {
  title: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  category: DocCategoryId;
  scope: VaultScopeKind;
  branchId?: BranchId;
  groupId?: string;
  accessLevel: AccessLevel;
  allowedRoles?: string[];
  allowedUserIds?: string[];
  documentDate: string;
  expiryDate?: string;
  tags: string[];
  bodyText: string;
  linkedRecord?: string;
  paperOriginal?: PaperOriginalLocation;
  localPreviewUrl?: string;
  ownerId: string;
  ownerName: string;
}

interface AdminContextValue {
  docs: VaultDocument[];
  links: VaultViewLink[];
  savedSearches: SavedVaultSearch[];
  letters: LetterRequest[];
  certificates: CertificateRecord[];
  incoming: IncomingLetter[];
  generalRequests: GeneralRequest[];
  uploadDoc: (input: UploadDocInput, actor: DemoUser) => VaultDocument;
  uploadNewVersion: (docId: string, meta: { originalFileName: string; sizeBytes: number; note: string }, actor: DemoUser) => void;
  restoreVersion: (docId: string, versionNumber: number, actor: DemoUser) => void;
  approveDoc: (docId: string, actor: DemoUser, comment?: string) => void;
  returnDoc: (docId: string, actor: DemoUser, comment: string) => void;
  toggleLegalHold: (docId: string, hold: boolean, reason: string, actor: DemoUser) => void;
  permanentlyDeleteDoc: (docId: string) => { ok: boolean; error?: string };
  logView: (docId: string, actor: DemoUser) => void;
  logDownload: (docId: string, actor: DemoUser) => void;
  setDocStatus: (docId: string, status: DocStatus, actor: DemoUser, detail?: string) => { ok: boolean; error?: string };
  shareDocWithUser: (docId: string, userId: string, userName: string, actor: DemoUser) => void;
  moveDocBranch: (docId: string, scope: VaultScopeKind, branchId: BranchId | undefined, actor: DemoUser) => void;
  updatePaperOriginal: (docId: string, paper: PaperOriginalLocation, actor: DemoUser) => void;
  createViewLink: (
    docId: string,
    recipientLabel: string,
    days: number,
    actor: DemoUser,
    opts?: { requireCode?: boolean; allowDownload?: boolean },
  ) => VaultViewLink;
  revokeViewLink: (linkId: string, actor: DemoUser) => void;
  saveSearch: (search: Omit<SavedVaultSearch, 'id' | 'createdBy'>, actor: DemoUser) => void;
  deleteSearch: (searchId: string) => void;
  // Part 7 Requests
  addLetterRequest: (input: { kind: LetterKind; subjectName: string; addressedTo: string; purpose: string; branchId: BranchId }, actor: DemoUser) => LetterRequest;
  decideLetter: (id: string, decision: 'Approved in the system' | 'Returned', actor: DemoUser, reason?: string) => void;
  issueLetter: (id: string, actor: DemoUser, saveToVault?: boolean) => void;
  addCertificate: (input: { kind: CertificateKind; recipientName: string; eventDate: string; branchId: BranchId; officiant: string }, actor: DemoUser) => CertificateRecord;
  decideCertificate: (id: string, decision: 'Approved in the system' | 'Returned', actor: DemoUser) => void;
  issueCertificate: (id: string, actor: DemoUser, saveToVault?: boolean) => void;
  addIncomingLetter: (input: { fromOrg: string; subject: string; branchId: BranchId | 'hq'; assignedTo: string; dueDate?: string }) => void;
  setIncomingStatus: (id: string, status: IncomingLetter['status']) => void;
  addGeneralRequest: (input: { title: string; category: GeneralRequest['category']; branchId: BranchId }, actor: DemoUser) => void;
  setGeneralStatus: (id: string, status: GeneralRequest['status']) => void;
  // Phase 3: Meetings, Compliance & Contracts
  meetings: MeetingRecord[];
  actionItems: MeetingActionItem[];
  compliance: ComplianceItem[];
  policies: PolicyRecord[];
  contracts: ContractRecord[];
  addMeeting: (input: {
    title: string;
    group: MeetingGroup;
    date: string;
    time: string;
    location: string;
    branchId: BranchId | 'hq';
    chairperson: string;
    secretary: string;
    agenda: string[];
  }) => MeetingRecord;
  addMinuteItem: (meetingId: string, item: Omit<MeetingMinuteItem, 'id'>) => void;
  approveMinutes: (meetingId: string, actor: DemoUser, saveToVault?: boolean) => void;
  addActionItem: (input: {
    meetingId: string;
    meetingRef: string;
    title: string;
    ownerName: string;
    branchId: BranchId | 'hq';
    dueDate: string;
  }) => void;
  setActionItemStatus: (id: string, status: MeetingActionItem['status']) => void;
  addComplianceItem: (input: Omit<ComplianceItem, 'id' | 'reference' | 'status'>) => void;
  markComplianceRenewed: (id: string, nextDueDate: string) => void;
  addPolicy: (input: Omit<PolicyRecord, 'id' | 'status'>) => void;
  markPolicyReviewed: (id: string, nextReviewDate: string) => void;
  addContract: (input: Omit<ContractRecord, 'id' | 'reference' | 'status'>) => void;
  updateContractStatus: (id: string, status: ContractRecord['status']) => void;
  // Phase 4: Assets, Borrowing & Faults
  assets: AssetRecord[];
  loans: AssetLoan[];
  faults: AssetFault[];
  addAsset: (input: Omit<AssetRecord, 'id' | 'tag' | 'status'>) => AssetRecord;
  updateAssetCondition: (id: string, condition: AssetCondition) => void;
  borrowAsset: (
    input: {
      assetId: string;
      borrowerName: string;
      borrowerPhone: string;
      department: string;
      purpose: string;
      dueBack: string;
    },
    actor: DemoUser,
  ) => { ok: boolean; error?: string };
  returnAsset: (loanId: string, conditionIn: AssetCondition) => void;
  reportFault: (
    input: {
      assetId: string;
      severity: AssetFault['severity'];
      issue: string;
      assignedVendor?: string;
      estimatedCostGhs?: number;
    },
    actor: DemoUser,
  ) => void;
  updateFaultStatus: (faultId: string, status: AssetFault['status']) => void;
  // Phase 5: Bookings, Stock Count, Supplies & Disposal
  resources: BookableResource[];
  bookings: BookingRecord[];
  stockCounts: StockCountSession[];
  supplies: SupplyItem[];
  disposals: AssetDisposalRecord[];
  addResource: (input: Omit<BookableResource, 'id' | 'active'>) => void;
  addBooking: (
    input: {
      resourceId: string;
      title: string;
      department: string;
      date: string;
      startTime: string;
      endTime: string;
    },
    actor: DemoUser,
  ) => { ok: boolean; error?: string; booking?: BookingRecord };
  decideBooking: (id: string, status: BookingRecord['status'], actor: DemoUser, reason?: string) => void;
  startStockCount: (input: { title: string; branchId: BranchId | 'hq' }, actor: DemoUser) => StockCountSession;
  setStockEntryOutcome: (sessionId: string, assetId: string, outcome: StockCountEntry['outcome'], note?: string) => void;
  completeStockCount: (sessionId: string) => void;
  adjustSupply: (id: string, delta: number) => void;
  addSupplyItem: (input: Omit<SupplyItem, 'id' | 'lastUpdated'>) => void;
  requestDisposal: (
    input: {
      assetId: string;
      method: AssetDisposalRecord['method'];
      reason: string;
      proceedsGhs: number;
    },
    actor: DemoUser,
  ) => void;
  decideDisposal: (id: string, decision: 'Approved in the system' | 'Rejected', actor: DemoUser) => void;
  // Phase 6: Church Registers & Staff Files
  registers: ChurchRegisterEntry[];
  staffFiles: StaffFileRecord[];
  addRegisterEntry: (input: Omit<ChurchRegisterEntry, 'id' | 'registerNo'>) => ChurchRegisterEntry;
  addStaffFile: (input: Omit<StaffFileRecord, 'id' | 'staffCode'>) => void;
  updateStaffStatus: (id: string, status: StaffFileRecord['status']) => void;
  resetDemoVault: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

function seedState(): AdminStoreState {
  return {
    docs: SAMPLE_DOCUMENTS,
    links: [],
    savedSearches: INITIAL_SAVED_SEARCHES,
    letters: SAMPLE_LETTER_REQUESTS,
    certificates: SAMPLE_CERTIFICATES,
    incoming: SAMPLE_INCOMING_LETTERS,
    generalRequests: SAMPLE_GENERAL_REQUESTS,
    meetings: SAMPLE_MEETINGS,
    actionItems: SAMPLE_ACTION_ITEMS,
    compliance: SAMPLE_COMPLIANCE_ITEMS,
    policies: SAMPLE_POLICIES,
    contracts: SAMPLE_CONTRACTS,
    assets: SAMPLE_ASSETS,
    loans: SAMPLE_ASSET_LOANS,
    faults: SAMPLE_ASSET_FAULTS,
    resources: SAMPLE_RESOURCES,
    bookings: SAMPLE_BOOKINGS,
    stockCounts: SAMPLE_STOCK_COUNTS,
    supplies: SAMPLE_SUPPLIES,
    disposals: SAMPLE_DISPOSALS,
    registers: SAMPLE_REGISTER_ENTRIES,
    staffFiles: SAMPLE_STAFF_FILES,
  };
}

function loadState(): AdminStoreState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem('gf_admin_vault_v5') ??
      window.localStorage.getItem('gf_admin_vault_v4') ??
      window.localStorage.getItem('gf_admin_vault_v3') ??
      window.localStorage.getItem('gf_admin_vault_v2') ??
      window.localStorage.getItem('gf_admin_vault_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdminStoreState>;
      if (Array.isArray(parsed.docs) && parsed.docs.length > 0) {
        return {
          docs: parsed.docs,
          links: Array.isArray(parsed.links) ? parsed.links : [],
          savedSearches: Array.isArray(parsed.savedSearches) ? parsed.savedSearches : INITIAL_SAVED_SEARCHES,
          letters: Array.isArray(parsed.letters) ? parsed.letters : SAMPLE_LETTER_REQUESTS,
          certificates: Array.isArray(parsed.certificates) ? parsed.certificates : SAMPLE_CERTIFICATES,
          incoming: Array.isArray(parsed.incoming) ? parsed.incoming : SAMPLE_INCOMING_LETTERS,
          generalRequests: Array.isArray(parsed.generalRequests) ? parsed.generalRequests : SAMPLE_GENERAL_REQUESTS,
          meetings: Array.isArray(parsed.meetings) ? parsed.meetings : SAMPLE_MEETINGS,
          actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : SAMPLE_ACTION_ITEMS,
          compliance: Array.isArray(parsed.compliance) ? parsed.compliance : SAMPLE_COMPLIANCE_ITEMS,
          policies: Array.isArray(parsed.policies) ? parsed.policies : SAMPLE_POLICIES,
          contracts: Array.isArray(parsed.contracts) ? parsed.contracts : SAMPLE_CONTRACTS,
          assets: Array.isArray(parsed.assets) ? parsed.assets : SAMPLE_ASSETS,
          loans: Array.isArray(parsed.loans) ? parsed.loans : SAMPLE_ASSET_LOANS,
          faults: Array.isArray(parsed.faults) ? parsed.faults : SAMPLE_ASSET_FAULTS,
          resources: Array.isArray(parsed.resources) ? parsed.resources : SAMPLE_RESOURCES,
          bookings: Array.isArray(parsed.bookings) ? parsed.bookings : SAMPLE_BOOKINGS,
          stockCounts: Array.isArray(parsed.stockCounts) ? parsed.stockCounts : SAMPLE_STOCK_COUNTS,
          registers: Array.isArray(parsed.registers) ? parsed.registers : SAMPLE_REGISTER_ENTRIES,
          staffFiles: Array.isArray(parsed.staffFiles) ? parsed.staffFiles : SAMPLE_STAFF_FILES,
          supplies: Array.isArray(parsed.supplies) ? parsed.supplies : SAMPLE_SUPPLIES,
          disposals: Array.isArray(parsed.disposals) ? parsed.disposals : SAMPLE_DISPOSALS,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return seedState();
}

function makeActivity(actor: DemoUser, action: DocActivityEntry['action'], detail?: string): DocActivityEntry {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    userId: actor.id,
    userName: actor.name,
    action,
    detail,
  };
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminStoreState>(loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const patchDoc = useCallback((docId: string, fn: (doc: VaultDocument) => VaultDocument) => {
    setState((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (d.id === docId ? fn(d) : d)),
    }));
  }, []);

  const uploadDoc = useCallback((input: UploadDocInput, actor: DemoUser): VaultDocument => {
    const now = new Date().toISOString();
    const detected = detectFileType(input.originalFileName, input.mimeType) ?? {
      fileType: 'pdf' as const,
      ext: 'pdf',
      mime: 'application/pdf',
    };
    const fileName = buildAutoFileName({
      documentDate: input.documentDate,
      category: input.category,
      title: input.title,
      scope: input.scope,
      branchId: input.branchId,
      version: 1,
      ext: detected.ext,
    });
    const scan = runVirusScan(input.originalFileName);
    const fingerprint = syncFingerprint(`${input.title}|${input.originalFileName}|${input.sizeBytes}|${input.documentDate}`);
    const newDoc: VaultDocument = {
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: input.title.trim(),
      fileName,
      category: input.category,
      fileType: detected.fileType,
      mimeType: detected.mime,
      sizeBytes: input.sizeBytes,
      fingerprint,
      scope: input.scope,
      branchId: input.branchId,
      groupId: input.groupId,
      accessLevel: input.accessLevel,
      allowedRoles:
        input.accessLevel === 'Confidential'
          ? input.allowedRoles?.length
            ? input.allowedRoles
            : ['general-overseer', 'head-admin', 'resident-pastor', 'branch-admin']
          : undefined,
      allowedUserIds:
        input.accessLevel === 'Restricted'
          ? [...new Set([actor.id, input.ownerId, ...(input.allowedUserIds ?? [])])]
          : input.allowedUserIds,
      sharedWithUserIds: [],
      status: 'Approved',
      scanStatus: scan.status,
      scanNote: scan.note,
      version: 1,
      versions: [
        {
          version: 1,
          fileName,
          uploadedBy: actor.name,
          uploadedAt: now,
          sizeBytes: input.sizeBytes,
          fingerprint,
          note: 'Initial upload',
        },
      ],
      ownerId: input.ownerId,
      ownerName: input.ownerName,
      documentDate: input.documentDate,
      expiryDate: input.expiryDate || undefined,
      createdAt: now,
      updatedAt: now,
      tags: input.tags,
      bodyText: input.bodyText.trim() || `${input.title.trim()} uploaded to Gracefields Document Vault.`,
      peopleNames: [input.ownerName],
      linkedRecord: input.linkedRecord || undefined,
      links: input.linkedRecord
        ? [{ id: `lnk-${Date.now()}`, kind: 'Record', label: input.linkedRecord, ref: input.linkedRecord }]
        : [],
      paperOriginal: input.paperOriginal,
      localPreviewUrl: input.localPreviewUrl,
      activity: [
        makeActivity(actor, 'Uploaded', `Uploaded ${fileName}`),
        {
          id: `act-scan-${Date.now()}`,
          at: now,
          userId: 'system',
          userName: 'File scanner',
          action: scan.status === 'Blocked' ? 'Scan blocked' : 'Scan completed',
          detail: scan.note,
        },
      ],
      sample: false,
    };
    setState((prev) => ({ ...prev, docs: [newDoc, ...prev.docs] }));
    return newDoc;
  }, []);

  const uploadNewVersion = useCallback(
    (docId: string, meta: { originalFileName: string; sizeBytes: number; note: string }, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => {
        const nextVersion = doc.version + 1;
        const ext = (meta.originalFileName.split('.').pop() ?? 'pdf').toLowerCase();
        const fileName = buildAutoFileName({
          documentDate: doc.documentDate,
          category: doc.category,
          title: doc.title,
          scope: doc.scope,
          branchId: doc.branchId,
          version: nextVersion,
          ext,
        });
        const scan = runVirusScan(meta.originalFileName);
        const fingerprint = syncFingerprint(`${doc.id}|v${nextVersion}|${meta.originalFileName}|${meta.sizeBytes}`);
        return {
          ...doc,
          version: nextVersion,
          fileName,
          sizeBytes: meta.sizeBytes,
          fingerprint,
          scanStatus: scan.status,
          scanNote: scan.note,
          updatedAt: now,
          versions: [
            {
              version: nextVersion,
              fileName,
              uploadedBy: actor.name,
              uploadedAt: now,
              sizeBytes: meta.sizeBytes,
              fingerprint,
              note: meta.note.trim() || `Revision v${nextVersion}`,
            },
            ...doc.versions,
          ],
          activity: [makeActivity(actor, 'Edited', `Uploaded version v${nextVersion}`), ...doc.activity],
        };
      });
    },
    [patchDoc],
  );

  // D6: Restoring an older version ALWAYS creates a new top version; history is immutable.
  const restoreVersion = useCallback(
    (docId: string, versionNumber: number, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => {
        const target = doc.versions.find((v) => v.version === versionNumber);
        if (!target) return doc;
        const nextVersion = doc.version + 1;
        const ext = (target.fileName.split('.').pop() ?? 'pdf').toLowerCase();
        const fileName = buildAutoFileName({
          documentDate: doc.documentDate,
          category: doc.category,
          title: doc.title,
          scope: doc.scope,
          branchId: doc.branchId,
          version: nextVersion,
          ext,
        });
        return {
          ...doc,
          version: nextVersion,
          fileName,
          sizeBytes: target.sizeBytes,
          fingerprint: target.fingerprint,
          updatedAt: now,
          versions: [
            {
              version: nextVersion,
              fileName,
              uploadedBy: actor.name,
              uploadedAt: now,
              sizeBytes: target.sizeBytes,
              fingerprint: target.fingerprint,
              note: `Restored from v${versionNumber}`,
            },
            ...doc.versions,
          ],
          activity: [makeActivity(actor, 'Restored', `Restored v${versionNumber} as v${nextVersion}`), ...doc.activity],
        };
      });
    },
    [patchDoc],
  );

  // D7: Record "Approved in the system" (never called a legal signature).
  const approveDoc = useCallback(
    (docId: string, actor: DemoUser, comment?: string) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => ({
        ...doc,
        status: 'Approved',
        updatedAt: now,
        approvalTrail: [
          {
            id: `apr-${Date.now()}`,
            at: now,
            byId: actor.id,
            byName: actor.name,
            roleLabel: actor.title,
            decision: 'Approved in the system',
            comment: comment?.trim() || undefined,
          },
          ...(doc.approvalTrail ?? []),
        ],
        activity: [
          makeActivity(actor, 'Edited', `Approved in the system${comment?.trim() ? `: ${comment.trim()}` : ''}`),
          ...doc.activity,
        ],
      }));
    },
    [patchDoc],
  );

  const returnDoc = useCallback(
    (docId: string, actor: DemoUser, comment: string) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => ({
        ...doc,
        status: 'Draft',
        updatedAt: now,
        approvalTrail: [
          {
            id: `apr-${Date.now()}`,
            at: now,
            byId: actor.id,
            byName: actor.name,
            roleLabel: actor.title,
            decision: 'Returned',
            comment: comment.trim(),
          },
          ...(doc.approvalTrail ?? []),
        ],
        activity: [makeActivity(actor, 'Edited', `Returned: ${comment.trim()}`), ...doc.activity],
      }));
    },
    [patchDoc],
  );

  // D9: Legal hold blocks archive or permanent deletion.
  const toggleLegalHold = useCallback(
    (docId: string, hold: boolean, reason: string, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => ({
        ...doc,
        legalHold: hold,
        legalHoldReason: hold ? reason.trim() || 'Held for review' : undefined,
        updatedAt: now,
        activity: [
          makeActivity(actor, 'Edited', hold ? `Legal hold placed: ${reason.trim() || 'Review'}` : 'Legal hold lifted'),
          ...doc.activity,
        ],
      }));
    },
    [patchDoc],
  );

  const permanentlyDeleteDoc = useCallback(
    (docId: string): { ok: boolean; error?: string } => {
      const target = state.docs.find((d) => d.id === docId);
      if (!target) return { ok: false, error: 'File not found.' };
      if (target.legalHold) return { ok: false, error: 'Cannot delete while on legal hold.' };
      if (target.status !== 'Bin') return { ok: false, error: 'Move file to Bin first.' };
      setState((prev) => ({
        ...prev,
        docs: prev.docs.filter((d) => d.id !== docId),
        links: prev.links.filter((l) => l.docId !== docId),
      }));
      return { ok: true };
    },
    [state.docs],
  );

  const logView = useCallback(
    (docId: string, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => {
        const latest = doc.activity[0];
        if (
          latest &&
          latest.action === 'Viewed' &&
          latest.userId === actor.id &&
          Date.parse(now) - Date.parse(latest.at) < 60_000
        ) {
          return doc;
        }
        return {
          ...doc,
          activity: [
            makeActivity(actor, 'Viewed', doc.accessLevel === 'Restricted' ? 'Restricted view logged' : undefined),
            ...doc.activity,
          ],
        };
      });
    },
    [patchDoc],
  );

  const logDownload = useCallback(
    (docId: string, actor: DemoUser) => {
      patchDoc(docId, (doc) => ({
        ...doc,
        activity: [
          makeActivity(
            actor,
            'Downloaded',
            doc.accessLevel === 'Confidential' || doc.accessLevel === 'Restricted'
              ? `Watermarked copy (${doc.fileName})`
              : doc.fileName,
          ),
          ...doc.activity,
        ],
      }));
    },
    [patchDoc],
  );

  const setDocStatus = useCallback(
    (docId: string, status: DocStatus, actor: DemoUser, detail?: string): { ok: boolean; error?: string } => {
      const target = state.docs.find((d) => d.id === docId);
      if (target?.legalHold && (status === 'Bin' || status === 'Archived')) {
        return { ok: false, error: 'Cannot archive or delete while on legal hold.' };
      }
      const now = new Date().toISOString();
      const actionMap: Record<DocStatus, DocActivityEntry['action']> = {
        Approved: 'Restored',
        'Needs review': 'Requested approval',
        Draft: 'Edited',
        Archived: 'Archived',
        Bin: 'Binned',
      };
      patchDoc(docId, (doc) => ({
        ...doc,
        status,
        updatedAt: now,
        activity: [makeActivity(actor, actionMap[status], detail ?? `Status changed to ${status}`), ...doc.activity],
      }));
      return { ok: true };
    },
    [patchDoc, state.docs],
  );

  const shareDocWithUser = useCallback(
    (docId: string, userId: string, userName: string, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => {
        const nextShared = [...new Set([...(doc.sharedWithUserIds ?? []), userId])];
        const nextAllowed =
          doc.accessLevel === 'Restricted' || doc.accessLevel === 'Confidential'
            ? [...new Set([...(doc.allowedUserIds ?? []), userId])]
            : doc.allowedUserIds;
        return {
          ...doc,
          sharedWithUserIds: nextShared,
          allowedUserIds: nextAllowed,
          updatedAt: now,
          activity: [makeActivity(actor, 'Shared', `Shared with ${userName}`), ...doc.activity],
        };
      });
    },
    [patchDoc],
  );

  const moveDocBranch = useCallback(
    (docId: string, scope: VaultScopeKind, branchId: BranchId | undefined, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => ({
        ...doc,
        scope,
        branchId: scope === 'branch' ? branchId : undefined,
        updatedAt: now,
        activity: [
          makeActivity(actor, 'Moved', `Moved to ${scope === 'branch' && branchId ? branchId : scope}`),
          ...doc.activity,
        ],
      }));
    },
    [patchDoc],
  );

  const updatePaperOriginal = useCallback(
    (docId: string, paper: PaperOriginalLocation, actor: DemoUser) => {
      const now = new Date().toISOString();
      patchDoc(docId, (doc) => ({
        ...doc,
        paperOriginal: paper,
        updatedAt: now,
        activity: [makeActivity(actor, 'Edited', `Paper original updated (${paper.building}, ${paper.cabinet})`), ...doc.activity],
      }));
    },
    [patchDoc],
  );

  const createViewLink = useCallback(
    (
      docId: string,
      recipientLabel: string,
      days: number,
      actor: DemoUser,
      opts?: { requireCode?: boolean; allowDownload?: boolean },
    ): VaultViewLink => {
      const now = new Date().toISOString();
      const doc = state.docs.find((d) => d.id === docId);
      const link: VaultViewLink = {
        id: `vl-${Date.now()}`,
        token: createLinkToken(`${docId}|${recipientLabel}|${now}`),
        docId,
        version: doc?.version ?? 1,
        createdBy: actor.id,
        createdByName: actor.name,
        recipientLabel: recipientLabel.trim() || 'Internal link',
        createdAt: now,
        expiresAt: new Date(Date.parse(now) + days * 86400000).toISOString(),
        requireCode: opts?.requireCode ?? false,
        allowDownload: opts?.allowDownload ?? false,
        opens: [],
      };
      setState((prev) => ({
        ...prev,
        links: [link, ...prev.links],
        docs: prev.docs.map((d) =>
          d.id === docId
            ? {
                ...d,
                activity: [
                  makeActivity(
                    actor,
                    'Link created',
                    `Expiring link (${days}d${link.requireCode ? ', code' : ''}) for ${link.recipientLabel}`,
                  ),
                  ...d.activity,
                ],
              }
            : d,
        ),
      }));
      return link;
    },
    [state.docs],
  );

  const revokeViewLink = useCallback((linkId: string, actor: DemoUser) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const hit = prev.links.find((l) => l.id === linkId);
      return {
        ...prev,
        links: prev.links.map((l) =>
          l.id === linkId ? { ...l, revokedAt: now, revokedBy: actor.name } : l,
        ),
        docs: hit
          ? prev.docs.map((d) =>
              d.id === hit.docId
                ? {
                    ...d,
                    activity: [makeActivity(actor, 'Link revoked', `Cancelled link for ${hit.recipientLabel}`), ...d.activity],
                  }
                : d,
            )
          : prev.docs,
      };
    });
  }, []);

  const saveSearch = useCallback((search: Omit<SavedVaultSearch, 'id' | 'createdBy'>, actor: DemoUser) => {
    const entry: SavedVaultSearch = {
      ...search,
      id: `ss-${Date.now()}`,
      createdBy: actor.id,
    };
    setState((prev) => ({ ...prev, savedSearches: [entry, ...prev.savedSearches] }));
  }, []);

  const deleteSearch = useCallback((searchId: string) => {
    setState((prev) => ({ ...prev, savedSearches: prev.savedSearches.filter((s) => s.id !== searchId) }));
  }, []);

  // === Part 7: Letters, Certificates, Incoming & General Requests ===

  const addLetterRequest = useCallback(
    (input: { kind: LetterKind; subjectName: string; addressedTo: string; purpose: string; branchId: BranchId }, actor: DemoUser): LetterRequest => {
      const seq = 42 + state.letters.length;
      const ref = `GFC-LTR-2026-00${seq}`;
      const branchLabel = getBranch(input.branchId).name;
      const req: LetterRequest = {
        id: `ltr-${Date.now()}`,
        reference: ref,
        kind: input.kind,
        subjectName: input.subjectName.trim(),
        addressedTo: input.addressedTo.trim(),
        purpose: input.purpose.trim(),
        branchId: input.branchId,
        requestedBy: actor.name,
        requestedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending',
        lines: LETTER_TEMPLATES[input.kind](input.subjectName.trim(), input.addressedTo.trim(), branchLabel, input.purpose.trim()),
      };
      setState((prev) => ({ ...prev, letters: [req, ...prev.letters] }));
      return req;
    },
    [state.letters.length],
  );

  const decideLetter = useCallback(
    (id: string, decision: 'Approved in the system' | 'Returned', actor: DemoUser, reason?: string) => {
      const today = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        letters: prev.letters.map((l) =>
          l.id === id
            ? {
                ...l,
                status: decision,
                approvedBy: decision === 'Approved in the system' ? actor.name : l.approvedBy,
                approvedAt: decision === 'Approved in the system' ? today : l.approvedAt,
                returnReason: decision === 'Returned' ? reason : undefined,
              }
            : l,
        ),
      }));
    },
    [],
  );

  const issueLetter = useCallback(
    (id: string, actor: DemoUser, saveToVault = true) => {
      const target = state.letters.find((l) => l.id === id);
      if (!target) return;
      let savedDocId: string | undefined;
      if (saveToVault) {
        const doc = uploadDoc(
          {
            title: `${target.kind} - ${target.subjectName}`,
            originalFileName: `${target.reference}.pdf`,
            mimeType: 'application/pdf',
            sizeBytes: 148 * 1024,
            category: 'church-records',
            scope: 'branch',
            branchId: target.branchId,
            accessLevel: 'Confidential',
            documentDate: new Date().toISOString().slice(0, 10),
            tags: ['letter', target.kind.toLowerCase(), target.reference.toLowerCase()],
            bodyText: target.lines.join(' '),
            linkedRecord: target.reference,
            ownerId: actor.id,
            ownerName: actor.name,
          },
          actor,
        );
        savedDocId = doc.id;
      }
      setState((prev) => ({
        ...prev,
        letters: prev.letters.map((l) =>
          l.id === id ? { ...l, status: 'Issued', savedDocId: savedDocId ?? l.savedDocId } : l,
        ),
      }));
    },
    [state.letters, uploadDoc],
  );

  const addCertificate = useCallback(
    (input: { kind: CertificateKind; recipientName: string; eventDate: string; branchId: BranchId; officiant: string }, actor: DemoUser): CertificateRecord => {
      const prefix =
        input.kind === 'Baptism'
          ? 'BAP'
          : input.kind === 'Child dedication'
            ? 'DED'
            : input.kind === 'Encounter completion'
              ? 'ENC'
              : 'MAR';
      const cert: CertificateRecord = {
        id: `cert-${Date.now()}`,
        reference: `GFC-${prefix}-2026-0${120 + state.certificates.length}`,
        kind: input.kind,
        recipientName: input.recipientName.trim(),
        eventDate: input.eventDate,
        branchId: input.branchId,
        issuedBy: actor.name,
        status: 'Pending',
        officiant: input.officiant.trim(),
        churchOnlyNotice: input.kind === 'Church marriage record',
        note: input.kind === 'Church marriage record' ? 'Church ceremony record only — not a government marriage certificate.' : undefined,
      };
      setState((prev) => ({ ...prev, certificates: [cert, ...prev.certificates] }));
      return cert;
    },
    [state.certificates.length],
  );

  const decideCertificate = useCallback(
    (id: string, decision: 'Approved in the system' | 'Returned', actor: DemoUser) => {
      setState((prev) => ({
        ...prev,
        certificates: prev.certificates.map((c) =>
          c.id === id ? { ...c, status: decision, issuedBy: decision === 'Approved in the system' ? actor.name : c.issuedBy } : c,
        ),
      }));
    },
    [],
  );

  const issueCertificate = useCallback(
    (id: string, actor: DemoUser, saveToVault = true) => {
      const target = state.certificates.find((c) => c.id === id);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      let savedDocId: string | undefined;
      if (saveToVault) {
        const doc = uploadDoc(
          {
            title: `${target.kind} Certificate - ${target.recipientName}`,
            originalFileName: `${target.reference}.pdf`,
            mimeType: 'application/pdf',
            sizeBytes: 182 * 1024,
            category: 'church-records',
            scope: 'branch',
            branchId: target.branchId,
            accessLevel: 'Confidential',
            documentDate: target.eventDate,
            tags: ['certificate', target.kind.toLowerCase(), target.reference.toLowerCase()],
            bodyText: `${target.kind} certificate issued to ${target.recipientName} on ${today}. Officiant: ${target.officiant}.${target.churchOnlyNotice ? ' Church ceremony record only — not a government marriage certificate.' : ''}`,
            linkedRecord: target.reference,
            ownerId: actor.id,
            ownerName: actor.name,
          },
          actor,
        );
        savedDocId = doc.id;
      }
      setState((prev) => ({
        ...prev,
        certificates: prev.certificates.map((c) =>
          c.id === id ? { ...c, status: 'Issued', issuedAt: today, savedDocId: savedDocId ?? c.savedDocId } : c,
        ),
      }));
    },
    [state.certificates, uploadDoc],
  );

  const addIncomingLetter = useCallback(
    (input: { fromOrg: string; subject: string; branchId: BranchId | 'hq'; assignedTo: string; dueDate?: string }) => {
      const item: IncomingLetter = {
        id: `inc-${Date.now()}`,
        reference: `IN-2026-0${85 + state.incoming.length}`,
        fromOrg: input.fromOrg.trim(),
        subject: input.subject.trim(),
        receivedDate: new Date().toISOString().slice(0, 10),
        branchId: input.branchId,
        assignedTo: input.assignedTo.trim(),
        status: 'Open',
        dueDate: input.dueDate || undefined,
      };
      setState((prev) => ({ ...prev, incoming: [item, ...prev.incoming] }));
    },
    [state.incoming.length],
  );

  const setIncomingStatus = useCallback((id: string, status: IncomingLetter['status']) => {
    setState((prev) => ({
      ...prev,
      incoming: prev.incoming.map((x) => (x.id === id ? { ...x, status } : x)),
    }));
  }, []);

  const addGeneralRequest = useCallback(
    (input: { title: string; category: GeneralRequest['category']; branchId: BranchId }, actor: DemoUser) => {
      const item: GeneralRequest = {
        id: `gen-${Date.now()}`,
        reference: `REQ-2026-${115 + state.generalRequests.length}`,
        title: input.title.trim(),
        category: input.category,
        requestedBy: actor.name,
        branchId: input.branchId,
        requestedAt: new Date().toISOString().slice(0, 10),
        status: 'Open',
      };
      setState((prev) => ({ ...prev, generalRequests: [item, ...prev.generalRequests] }));
    },
    [state.generalRequests.length],
  );

  const setGeneralStatus = useCallback((id: string, status: GeneralRequest['status']) => {
    setState((prev) => ({
      ...prev,
      generalRequests: prev.generalRequests.map((x) => (x.id === id ? { ...x, status } : x)),
    }));
  }, []);

  // === Phase 3: Meetings, Compliance Calendar & Contracts ===

  const addMeeting = useCallback(
    (input: {
      title: string;
      group: MeetingGroup;
      date: string;
      time: string;
      location: string;
      branchId: BranchId | 'hq';
      chairperson: string;
      secretary: string;
      agenda: string[];
    }): MeetingRecord => {
      const mtg: MeetingRecord = {
        id: `mtg-${Date.now()}`,
        reference: `GFC-MTG-2027-0${10 + state.meetings.length}`,
        title: input.title.trim(),
        group: input.group,
        date: input.date,
        time: input.time,
        location: input.location.trim(),
        branchId: input.branchId,
        chairperson: input.chairperson.trim(),
        secretary: input.secretary.trim(),
        attendees: [input.chairperson.trim(), input.secretary.trim()].filter(Boolean),
        agenda: input.agenda.filter((a) => a.trim().length > 0),
        status: 'Scheduled',
        minutes: [],
      };
      setState((prev) => ({ ...prev, meetings: [mtg, ...prev.meetings] }));
      return mtg;
    },
    [state.meetings.length],
  );

  const addMinuteItem = useCallback((meetingId: string, item: Omit<MeetingMinuteItem, 'id'>) => {
    const entry: MeetingMinuteItem = {
      ...item,
      id: `min-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              status: m.status === 'Scheduled' ? 'Draft minutes' : m.status,
              minutes: [...m.minutes, entry],
            }
          : m,
      ),
    }));
  }, []);

  const approveMinutes = useCallback(
    (meetingId: string, actor: DemoUser, saveToVault = true) => {
      const target = state.meetings.find((m) => m.id === meetingId);
      if (!target) return;
      const today = new Date().toISOString().slice(0, 10);
      let savedDocId: string | undefined;
      if (saveToVault) {
        const doc = uploadDoc(
          {
            title: `${target.title} - Minutes`,
            originalFileName: `${target.reference}-minutes.pdf`,
            mimeType: 'application/pdf',
            sizeBytes: 164 * 1024,
            category: 'meetings',
            scope: target.branchId === 'hq' ? 'hq' : 'branch',
            branchId: target.branchId === 'hq' ? undefined : target.branchId,
            accessLevel: 'Internal',
            documentDate: target.date,
            tags: ['minutes', target.group.toLowerCase(), target.reference.toLowerCase()],
            bodyText: target.minutes.map((mi) => `${mi.agendaRef}. ${mi.summary}${mi.decision ? ` Decision: ${mi.decision}` : ''}`).join(' '),
            linkedRecord: target.reference,
            ownerId: actor.id,
            ownerName: actor.name,
          },
          actor,
        );
        savedDocId = doc.id;
      }
      setState((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === meetingId
            ? {
                ...m,
                status: 'Approved in the system',
                approvedBy: actor.name,
                approvedAt: today,
                savedDocId: savedDocId ?? m.savedDocId,
              }
            : m,
        ),
      }));
    },
    [state.meetings, uploadDoc],
  );

  const addActionItem = useCallback(
    (input: {
      meetingId: string;
      meetingRef: string;
      title: string;
      ownerName: string;
      branchId: BranchId | 'hq';
      dueDate: string;
    }) => {
      const item: MeetingActionItem = {
        id: `act-${Date.now()}`,
        ...input,
        title: input.title.trim(),
        ownerName: input.ownerName.trim(),
        status: 'Open',
      };
      setState((prev) => ({ ...prev, actionItems: [item, ...prev.actionItems] }));
    },
    [],
  );

  const setActionItemStatus = useCallback((id: string, status: MeetingActionItem['status']) => {
    setState((prev) => ({
      ...prev,
      actionItems: prev.actionItems.map((a) => (a.id === id ? { ...a, status } : a)),
    }));
  }, []);

  const addComplianceItem = useCallback(
    (input: Omit<ComplianceItem, 'id' | 'reference' | 'status'>) => {
      const item: ComplianceItem = {
        ...input,
        id: `cmp-${Date.now()}`,
        reference: `CMP-2027-0${10 + state.compliance.length}`,
        status: 'Active',
      };
      setState((prev) => ({ ...prev, compliance: [item, ...prev.compliance] }));
    },
    [state.compliance.length],
  );

  const markComplianceRenewed = useCallback((id: string, nextDueDate: string) => {
    setState((prev) => ({
      ...prev,
      compliance: prev.compliance.map((c) =>
        c.id === id ? { ...c, status: 'Renewed', dueDate: nextDueDate } : c,
      ),
    }));
  }, []);

  const addPolicy = useCallback((input: Omit<PolicyRecord, 'id' | 'status'>) => {
    const item: PolicyRecord = {
      ...input,
      id: `pol-${Date.now()}`,
      status: 'Current',
    };
    setState((prev) => ({ ...prev, policies: [item, ...prev.policies] }));
  }, []);

  const markPolicyReviewed = useCallback((id: string, nextReviewDate: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) =>
        p.id === id ? { ...p, status: 'Current', approvedDate: today, nextReviewDate } : p,
      ),
    }));
  }, []);

  const addContract = useCallback(
    (input: Omit<ContractRecord, 'id' | 'reference' | 'status'>) => {
      const item: ContractRecord = {
        ...input,
        id: `ctr-${Date.now()}`,
        reference: `GFC-CTR-2027-0${10 + state.contracts.length}`,
        status: 'Active',
      };
      setState((prev) => ({ ...prev, contracts: [item, ...prev.contracts] }));
    },
    [state.contracts.length],
  );

  const updateContractStatus = useCallback((id: string, status: ContractRecord['status']) => {
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
  }, []);

  // === Phase 4: Assets, Labels, Borrowing & Faults ===

  const addAsset = useCallback(
    (input: Omit<AssetRecord, 'id' | 'tag' | 'status'>): AssetRecord => {
      const prefixMap: Record<AssetCategory, string> = {
        'Audio & Media': 'AUD',
        Computing: 'CMP',
        Furniture: 'FUR',
        Instruments: 'INS',
        Vehicles: 'VEH',
        'Power & Facilities': 'PWR',
        'Kitchen & Events': 'KIT',
      };
      const seq = String(30 + state.assets.length).padStart(3, '0');
      const asset: AssetRecord = {
        ...input,
        id: `ast-${Date.now()}`,
        tag: `GFC-${prefixMap[input.category]}-${seq}`,
        status: 'Available',
      };
      setState((prev) => ({ ...prev, assets: [asset, ...prev.assets] }));
      return asset;
    },
    [state.assets.length],
  );

  const updateAssetCondition = useCallback((id: string, condition: AssetCondition) => {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, condition } : a)),
    }));
  }, []);

  const borrowAsset = useCallback(
    (
      input: {
        assetId: string;
        borrowerName: string;
        borrowerPhone: string;
        department: string;
        purpose: string;
        dueBack: string;
      },
      actor: DemoUser,
    ): { ok: boolean; error?: string } => {
      const target = state.assets.find((a) => a.id === input.assetId);
      if (!target) return { ok: false, error: 'Asset not found.' };
      if (!target.borrowable) return { ok: false, error: 'This item is not marked as borrowable.' };
      if (target.status !== 'Available') return { ok: false, error: `Item is currently ${target.status.toLowerCase()}.` };

      const loan: AssetLoan = {
        id: `ln-${Date.now()}`,
        reference: `GFC-LN-2027-0${10 + state.loans.length}`,
        assetId: target.id,
        assetTag: target.tag,
        assetName: target.name,
        branchId: target.branchId,
        borrowerName: input.borrowerName.trim(),
        borrowerPhone: input.borrowerPhone.trim(),
        department: input.department.trim(),
        purpose: input.purpose.trim(),
        borrowedAt: new Date().toISOString().slice(0, 10),
        dueBack: input.dueBack,
        conditionOut: target.condition,
        approvedBy: actor.name,
        status: 'Out',
      };
      setState((prev) => ({
        ...prev,
        loans: [loan, ...prev.loans],
        assets: prev.assets.map((a) => (a.id === target.id ? { ...a, status: 'Borrowed' } : a)),
      }));
      return { ok: true };
    },
    [state.assets, state.loans.length],
  );

  const returnAsset = useCallback((loanId: string, conditionIn: AssetCondition) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const loan = prev.loans.find((l) => l.id === loanId);
      if (!loan) return prev;
      return {
        ...prev,
        loans: prev.loans.map((l) =>
          l.id === loanId ? { ...l, status: 'Returned', returnedAt: today, conditionIn } : l,
        ),
        assets: prev.assets.map((a) =>
          a.id === loan.assetId
            ? {
                ...a,
                condition: conditionIn,
                status: conditionIn === 'Needs repair' || conditionIn === 'Out of service' ? 'In maintenance' : 'Available',
              }
            : a,
        ),
      };
    });
  }, []);

  const reportFault = useCallback(
    (
      input: {
        assetId: string;
        severity: AssetFault['severity'];
        issue: string;
        assignedVendor?: string;
        estimatedCostGhs?: number;
      },
      actor: DemoUser,
    ) => {
      const target = state.assets.find((a) => a.id === input.assetId);
      if (!target) return;
      const fault: AssetFault = {
        id: `flt-${Date.now()}`,
        reference: `GFC-FLT-2027-0${10 + state.faults.length}`,
        assetId: target.id,
        assetTag: target.tag,
        assetName: target.name,
        branchId: target.branchId,
        reportedBy: actor.name,
        reportedAt: new Date().toISOString().slice(0, 10),
        severity: input.severity,
        issue: input.issue.trim(),
        assignedVendor: input.assignedVendor?.trim() || undefined,
        estimatedCostGhs: input.estimatedCostGhs,
        status: 'Reported',
      };
      setState((prev) => ({
        ...prev,
        faults: [fault, ...prev.faults],
        assets: prev.assets.map((a) =>
          a.id === target.id ? { ...a, condition: 'Needs repair', status: 'In maintenance' } : a,
        ),
      }));
    },
    [state.assets, state.faults.length],
  );

  const updateFaultStatus = useCallback((faultId: string, status: AssetFault['status']) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const hit = prev.faults.find((f) => f.id === faultId);
      if (!hit) return prev;
      return {
        ...prev,
        faults: prev.faults.map((f) =>
          f.id === faultId ? { ...f, status, resolvedAt: status === 'Resolved' ? today : undefined } : f,
        ),
        assets:
          status === 'Resolved'
            ? prev.assets.map((a) =>
                a.id === hit.assetId ? { ...a, status: 'Available', condition: 'Good' } : a,
              )
            : prev.assets,
      };
    });
  }, []);

  // === Phase 5: Bookings, Stock Count, Supplies & Disposal ===

  const addResource = useCallback((input: Omit<BookableResource, 'id' | 'active'>) => {
    const res: BookableResource = {
      ...input,
      id: `res-${Date.now()}`,
      active: true,
    };
    setState((prev) => ({ ...prev, resources: [...prev.resources, res] }));
  }, []);

  const addBooking = useCallback(
    (
      input: {
        resourceId: string;
        title: string;
        department: string;
        date: string;
        startTime: string;
        endTime: string;
      },
      actor: DemoUser,
    ): { ok: boolean; error?: string; booking?: BookingRecord } => {
      const resource = state.resources.find((r) => r.id === input.resourceId);
      if (!resource) return { ok: false, error: 'Room or item not found.' };
      if (input.endTime <= input.startTime) {
        return { ok: false, error: 'End time must be after start time.' };
      }
      const clash = state.bookings.find(
        (b) =>
          b.resourceId === input.resourceId &&
          b.date === input.date &&
          (b.status === 'Pending' || b.status === 'Approved in the system') &&
          input.startTime < b.endTime &&
          input.endTime > b.startTime,
      );
      if (clash) {
        return {
          ok: false,
          error: `Clash with "${clash.title}" (${clash.startTime}–${clash.endTime}).`,
        };
      }
      const booking: BookingRecord = {
        id: `bkg-${Date.now()}`,
        reference: `GFC-BKG-2027-0${10 + state.bookings.length}`,
        resourceId: resource.id,
        resourceName: resource.name,
        resourceKind: resource.kind,
        branchId: resource.branchId,
        title: input.title.trim(),
        department: input.department.trim() || 'General',
        requestedBy: actor.name,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        status: 'Pending',
      };
      setState((prev) => ({ ...prev, bookings: [booking, ...prev.bookings] }));
      return { ok: true, booking };
    },
    [state.bookings, state.resources],
  );

  const decideBooking = useCallback(
    (id: string, status: BookingRecord['status'], actor: DemoUser, reason?: string) => {
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === id
            ? {
                ...b,
                status,
                approvedBy: status === 'Approved in the system' ? actor.name : b.approvedBy,
                returnReason: status === 'Returned' ? reason : b.returnReason,
              }
            : b,
        ),
      }));
    },
    [],
  );

  const startStockCount = useCallback(
    (input: { title: string; branchId: BranchId | 'hq' }, actor: DemoUser): StockCountSession => {
      const entries: StockCountEntry[] = state.assets
        .filter((a) => a.branchId === input.branchId && a.status !== 'Disposed')
        .map((a) => ({
          assetId: a.id,
          assetTag: a.tag,
          assetName: a.name,
          expectedLocation: a.location,
          outcome: 'Unchecked',
        }));
      const session: StockCountSession = {
        id: `stk-${Date.now()}`,
        reference: `GFC-STK-2027-0${10 + state.stockCounts.length}`,
        title: input.title.trim(),
        branchId: input.branchId,
        countDate: new Date().toISOString().slice(0, 10),
        leadName: actor.name,
        status: 'In progress',
        entries,
      };
      setState((prev) => ({ ...prev, stockCounts: [session, ...prev.stockCounts] }));
      return session;
    },
    [state.assets, state.stockCounts.length],
  );

  const setStockEntryOutcome = useCallback(
    (sessionId: string, assetId: string, outcome: StockCountEntry['outcome'], note?: string) => {
      setState((prev) => ({
        ...prev,
        stockCounts: prev.stockCounts.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                entries: s.entries.map((e) =>
                  e.assetId === assetId ? { ...e, outcome, note: note ?? e.note } : e,
                ),
              }
            : s,
        ),
      }));
    },
    [],
  );

  const completeStockCount = useCallback((sessionId: string) => {
    setState((prev) => ({
      ...prev,
      stockCounts: prev.stockCounts.map((s) =>
        s.id === sessionId ? { ...s, status: 'Completed' } : s,
      ),
    }));
  }, []);

  const adjustSupply = useCallback((id: string, delta: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      supplies: prev.supplies.map((s) =>
        s.id === id ? { ...s, quantity: Math.max(0, s.quantity + delta), lastUpdated: today } : s,
      ),
    }));
  }, []);

  const addSupplyItem = useCallback((input: Omit<SupplyItem, 'id' | 'lastUpdated'>) => {
    const item: SupplyItem = {
      ...input,
      id: `sup-${Date.now()}`,
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, supplies: [item, ...prev.supplies] }));
  }, []);

  const requestDisposal = useCallback(
    (
      input: {
        assetId: string;
        method: AssetDisposalRecord['method'];
        reason: string;
        proceedsGhs: number;
      },
      actor: DemoUser,
    ) => {
      const target = state.assets.find((a) => a.id === input.assetId);
      if (!target) return;
      const record: AssetDisposalRecord = {
        id: `dsp-${Date.now()}`,
        reference: `GFC-DSP-2027-0${10 + state.disposals.length}`,
        assetId: target.id,
        assetTag: target.tag,
        assetName: target.name,
        branchId: target.branchId,
        method: input.method,
        reason: input.reason.trim(),
        proceedsGhs: Math.max(0, input.proceedsGhs),
        requestedBy: actor.name,
        requestedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending',
      };
      setState((prev) => ({ ...prev, disposals: [record, ...prev.disposals] }));
    },
    [state.assets, state.disposals.length],
  );

  const decideDisposal = useCallback(
    (id: string, decision: 'Approved in the system' | 'Rejected', actor: DemoUser) => {
      const today = new Date().toISOString().slice(0, 10);
      setState((prev) => {
        const hit = prev.disposals.find((d) => d.id === id);
        if (!hit) return prev;
        return {
          ...prev,
          disposals: prev.disposals.map((d) =>
            d.id === id
              ? { ...d, status: decision, approvedBy: actor.name, decidedAt: today }
              : d,
          ),
          assets:
            decision === 'Approved in the system'
              ? prev.assets.map((a) =>
                  a.id === hit.assetId ? { ...a, status: 'Disposed', borrowable: false } : a,
                )
              : prev.assets,
        };
      });
    },
    [],
  );

  // === Phase 6: Church Registers & Staff Files ===

  const addRegisterEntry = useCallback(
    (input: Omit<ChurchRegisterEntry, 'id' | 'registerNo'>): ChurchRegisterEntry => {
      const prefixMap: Record<RegisterKind, string> = {
        Baptism: 'BAP',
        Marriage: 'MAR',
        'Child dedication': 'DED',
        Funeral: 'FUN',
      };
      const entry: ChurchRegisterEntry = {
        ...input,
        id: `reg-${Date.now()}`,
        registerNo: `${prefixMap[input.kind]}-2027-0${120 + state.registers.length}`,
        churchOnlyNotice: input.kind === 'Marriage' ? true : input.churchOnlyNotice,
        notes:
          input.kind === 'Marriage'
            ? input.notes?.trim() || 'Church ceremony record only — not a government marriage certificate.'
            : input.notes?.trim() || undefined,
      };
      setState((prev) => ({ ...prev, registers: [entry, ...prev.registers] }));
      return entry;
    },
    [state.registers.length],
  );

  const addStaffFile = useCallback(
    (input: Omit<StaffFileRecord, 'id' | 'staffCode'>) => {
      const file: StaffFileRecord = {
        ...input,
        id: `stf-${Date.now()}`,
        staffCode: `GFC-STF-0${20 + state.staffFiles.length}`,
      };
      setState((prev) => ({ ...prev, staffFiles: [file, ...prev.staffFiles] }));
    },
    [state.staffFiles.length],
  );

  const updateStaffStatus = useCallback((id: string, status: StaffFileRecord['status']) => {
    setState((prev) => ({
      ...prev,
      staffFiles: prev.staffFiles.map((s) => (s.id === id ? { ...s, status } : s)),
    }));
  }, []);

  const resetDemoVault = useCallback(() => {
    setState(seedState());
  }, []);

  return (
    <AdminContext.Provider
      value={{
        docs: state.docs,
        links: state.links,
        savedSearches: state.savedSearches,
        letters: state.letters,
        certificates: state.certificates,
        incoming: state.incoming,
        generalRequests: state.generalRequests,
        meetings: state.meetings,
        actionItems: state.actionItems,
        compliance: state.compliance,
        policies: state.policies,
        contracts: state.contracts,
        assets: state.assets,
        loans: state.loans,
        faults: state.faults,
        resources: state.resources,
        bookings: state.bookings,
        stockCounts: state.stockCounts,
        supplies: state.supplies,
        disposals: state.disposals,
        registers: state.registers,
        staffFiles: state.staffFiles,
        uploadDoc,
        uploadNewVersion,
        restoreVersion,
        approveDoc,
        returnDoc,
        toggleLegalHold,
        permanentlyDeleteDoc,
        logView,
        logDownload,
        setDocStatus,
        shareDocWithUser,
        moveDocBranch,
        updatePaperOriginal,
        createViewLink,
        revokeViewLink,
        saveSearch,
        deleteSearch,
        addLetterRequest,
        decideLetter,
        issueLetter,
        addCertificate,
        decideCertificate,
        issueCertificate,
        addIncomingLetter,
        setIncomingStatus,
        addGeneralRequest,
        setGeneralStatus,
        addMeeting,
        addMinuteItem,
        approveMinutes,
        addActionItem,
        setActionItemStatus,
        addComplianceItem,
        markComplianceRenewed,
        addPolicy,
        markPolicyReviewed,
        addContract,
        updateContractStatus,
        addAsset,
        updateAssetCondition,
        borrowAsset,
        returnAsset,
        reportFault,
        updateFaultStatus,
        addResource,
        addBooking,
        decideBooking,
        startStockCount,
        setStockEntryOutcome,
        completeStockCount,
        adjustSupply,
        addSupplyItem,
        requestDisposal,
        decideDisposal,
        addRegisterEntry,
        addStaffFile,
        updateStaffStatus,
        resetDemoVault,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
