import { BranchId } from '../settings/types';

export type AccessLevel = 'Everyone' | 'Internal' | 'Confidential' | 'Restricted';

export type VaultScopeKind = 'church' | 'hq' | 'branch' | 'group';

export type DocCategoryId =
  | 'governance'
  | 'meetings'
  | 'property'
  | 'finance'
  | 'legal'
  | 'church-records'
  | 'staff'
  | 'forms'
  | 'programmes'
  | 'media';

export type DocStatus = 'Approved' | 'Needs review' | 'Draft' | 'Archived' | 'Bin';

export type ScanStatus = 'Scanning' | 'Clean' | 'Blocked';

export type VaultFileType = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'image';

export interface VaultCategory {
  id: DocCategoryId;
  label: string;
  examples: string;
  defaultLevel: AccessLevel;
  defaultOwner: string;
  approverRole: string;
  reviewMonths: number;
  retentionRule: string;
  toConfirm?: boolean;
}

export interface PaperOriginalLocation {
  building: string;
  room: string;
  cabinet: string;
  folder: string;
  custodian: string;
}

export interface DocVersion {
  version: number;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  sizeBytes: number;
  fingerprint: string;
  note: string;
}

export interface DocLinkRef {
  id: string;
  kind: 'Meeting' | 'Asset' | 'Requisition' | 'Contract' | 'Event' | 'Record' | 'Compliance';
  label: string;
  ref: string;
  path?: string;
}

export interface DocActivityEntry {
  id: string;
  at: string;
  userId: string;
  userName: string;
  action: 'Uploaded' | 'Viewed' | 'Downloaded' | 'Shared' | 'Edited' | 'Moved' | 'Archived' | 'Restored' | 'Binned' | 'Requested approval' | 'Link created' | 'Link revoked' | 'Scan completed' | 'Scan blocked';
  detail?: string;
}

export interface DocApprovalRecord {
  id: string;
  at: string;
  byId: string;
  byName: string;
  roleLabel: string;
  decision: 'Approved in the system' | 'Returned';
  comment?: string;
}

export interface VaultViewLink {
  id: string;
  token: string;
  docId: string;
  version: number;
  createdBy: string;
  createdByName: string;
  recipientLabel: string;
  createdAt: string;
  expiresAt: string;
  requireCode?: boolean;
  allowDownload?: boolean;
  revokedAt?: string;
  revokedBy?: string;
  opens: string[];
}

export interface VaultDocument {
  id: string;
  title: string;
  fileName: string;
  category: DocCategoryId;
  fileType: VaultFileType;
  mimeType: string;
  sizeBytes: number;
  fingerprint: string;
  scope: VaultScopeKind;
  branchId?: BranchId;
  groupId?: string;
  accessLevel: AccessLevel;
  /** Role IDs allowed when accessLevel is 'Confidential'. */
  allowedRoles?: string[];
  /** User IDs explicitly allowed when accessLevel is 'Restricted' or directly shared. */
  allowedUserIds?: string[];
  /** User IDs explicitly shared with (populates "Shared with me"). */
  sharedWithUserIds?: string[];
  status: DocStatus;
  scanStatus: ScanStatus;
  scanNote?: string;
  version: number;
  versions: DocVersion[];
  ownerId: string;
  ownerName: string;
  documentDate: string;
  expiryDate?: string;
  reviewDueDate?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  /** Short searchable excerpt representing text inside the file. */
  bodyText: string;
  /** People mentioned inside the document (searchable). */
  peopleNames: string[];
  linkedRecord?: string;
  links: DocLinkRef[];
  paperOriginal?: PaperOriginalLocation;
  activity: DocActivityEntry[];
  /** Optional data URL for real image/PDF uploads created in session. */
  localPreviewUrl?: string;
  /** Marks mock seeded content. */
  sample?: boolean;
  /** D9: prevents archive/permanent deletion while under dispute or audit. */
  legalHold?: boolean;
  legalHoldReason?: string;
  /** D7: recorded approval decisions (never called a legal signature). */
  approvalTrail?: DocApprovalRecord[];
}

export interface SavedVaultSearch {
  id: string;
  name: string;
  query: string;
  category: DocCategoryId | 'all';
  branch: 'all' | 'church' | 'hq' | BranchId;
  level: AccessLevel | 'all';
  status: DocStatus | 'all';
  fileType: VaultFileType | 'all';
  expiry: 'all' | 'expiring-60' | 'expired';
  ownerId: string;
  createdBy: string;
}

export type AdminTabId =
  | 'overview'
  | 'documents'
  | 'assets'
  | 'bookings'
  | 'meetings'
  | 'requests'
  | 'records'
  | 'compliance';

export type LetterKind =
  | 'Reference'
  | 'Introduction'
  | 'Membership verification'
  | 'Visa support'
  | 'Baptism verification'
  | 'Transfer letter';

export type RequestStatus = 'Pending' | 'Approved in the system' | 'Issued' | 'Returned';

export interface LetterRequest {
  id: string;
  reference: string;
  kind: LetterKind;
  subjectName: string;
  addressedTo: string;
  purpose: string;
  branchId: BranchId;
  requestedBy: string;
  requestedAt: string;
  status: RequestStatus;
  approvedBy?: string;
  approvedAt?: string;
  returnReason?: string;
  lines: string[];
  savedDocId?: string;
}

export type CertificateKind =
  | 'Baptism'
  | 'Child dedication'
  | 'Encounter completion'
  | 'Church marriage record';

export interface CertificateRecord {
  id: string;
  reference: string;
  kind: CertificateKind;
  recipientName: string;
  eventDate: string;
  branchId: BranchId;
  issuedBy: string;
  issuedAt?: string;
  status: RequestStatus;
  officiant: string;
  note?: string;
  /** True for church marriage records: never a government certificate. */
  churchOnlyNotice?: boolean;
  savedDocId?: string;
}

export interface IncomingLetter {
  id: string;
  reference: string;
  fromOrg: string;
  subject: string;
  receivedDate: string;
  branchId: BranchId | 'hq';
  assignedTo: string;
  status: 'Open' | 'Replied' | 'Filed';
  dueDate?: string;
}

export interface GeneralRequest {
  id: string;
  reference: string;
  title: string;
  category: 'Keys' | 'Printing' | 'Stationery' | 'Signage' | 'Other';
  requestedBy: string;
  branchId: BranchId;
  requestedAt: string;
  status: 'Open' | 'In progress' | 'Done';
}

// === Phase 3: Meetings, Compliance Calendar & Contracts ===

export type MeetingGroup =
  | 'Leadership Board'
  | 'Pastors Council'
  | 'Branch Council'
  | 'Finance Committee'
  | 'Department Heads'
  | 'Building Committee';

export interface MeetingMinuteItem {
  id: string;
  agendaRef: string;
  summary: string;
  decision?: string;
}

export interface MeetingRecord {
  id: string;
  reference: string;
  title: string;
  group: MeetingGroup;
  date: string;
  time: string;
  location: string;
  branchId: BranchId | 'hq';
  chairperson: string;
  secretary: string;
  attendees: string[];
  agenda: string[];
  status: 'Scheduled' | 'Draft minutes' | 'Approved in the system';
  minutes: MeetingMinuteItem[];
  approvedBy?: string;
  approvedAt?: string;
  savedDocId?: string;
  sample?: boolean;
}

export interface MeetingActionItem {
  id: string;
  meetingId: string;
  meetingRef: string;
  title: string;
  ownerName: string;
  branchId: BranchId | 'hq';
  dueDate: string;
  status: 'Open' | 'In progress' | 'Done';
}

export type ComplianceKind =
  | 'Annual filing'
  | 'Insurance'
  | 'Licence'
  | 'Permit'
  | 'Safety inspection'
  | 'Tax & statutory'
  | 'Audit';

export interface ComplianceItem {
  id: string;
  reference: string;
  title: string;
  kind: ComplianceKind;
  issuer: string;
  branchId: BranchId | 'hq';
  ownerName: string;
  dueDate: string;
  reminderDays: number;
  frequency: 'Annual' | 'Bi-annual' | 'Quarterly' | 'One-off';
  status: 'Active' | 'Renewed' | 'Overdue';
  linkedDocId?: string;
  notes?: string;
  sample?: boolean;
}

export interface PolicyRecord {
  id: string;
  code: string;
  title: string;
  category: 'Governance' | 'Finance' | 'Safeguarding' | 'HR & Conduct' | 'Operations' | 'Data & Privacy';
  ownerName: string;
  version: string;
  approvedDate: string;
  nextReviewDate: string;
  status: 'Current' | 'Review due' | 'Draft';
  linkedDocId?: string;
  sample?: boolean;
}

export interface ContractRecord {
  id: string;
  reference: string;
  title: string;
  vendor: string;
  category: 'Lease' | 'Maintenance' | 'Security' | 'Utilities' | 'Equipment' | 'Services';
  branchId: BranchId | 'hq';
  ownerName: string;
  startDate: string;
  endDate: string;
  valueGhs: number;
  billingCycle: 'Monthly' | 'Quarterly' | 'Annual' | 'One-off';
  autoRenew: boolean;
  noticeDays: number;
  status: 'Active' | 'Expiring soon' | 'Expired' | 'Terminated';
  linkedDocId?: string;
  sample?: boolean;
}

// === Phase 4: Assets, Labels, Borrowing & Faults ===

export type AssetCategory =
  | 'Audio & Media'
  | 'Computing'
  | 'Furniture'
  | 'Instruments'
  | 'Vehicles'
  | 'Power & Facilities'
  | 'Kitchen & Events';

export type AssetCondition = 'Excellent' | 'Good' | 'Fair' | 'Needs repair' | 'Out of service';

export type AssetStatus = 'Available' | 'Borrowed' | 'In maintenance' | 'Disposed';

export interface AssetRecord {
  id: string;
  tag: string;
  name: string;
  category: AssetCategory;
  serialNo: string;
  branchId: BranchId | 'hq';
  location: string;
  custodian: string;
  purchaseDate: string;
  purchaseCostGhs: number;
  warrantyUntil?: string;
  condition: AssetCondition;
  status: AssetStatus;
  borrowable: boolean;
  notes?: string;
  sample?: boolean;
}

export interface AssetLoan {
  id: string;
  reference: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  branchId: BranchId | 'hq';
  borrowerName: string;
  borrowerPhone: string;
  department: string;
  purpose: string;
  borrowedAt: string;
  dueBack: string;
  returnedAt?: string;
  conditionOut: AssetCondition;
  conditionIn?: AssetCondition;
  approvedBy: string;
  status: 'Out' | 'Returned';
}

export interface AssetFault {
  id: string;
  reference: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  branchId: BranchId | 'hq';
  reportedBy: string;
  reportedAt: string;
  severity: 'Low' | 'Medium' | 'Urgent';
  issue: string;
  assignedVendor?: string;
  estimatedCostGhs?: number;
  status: 'Reported' | 'In repair' | 'Resolved';
  resolvedAt?: string;
}

// === Phase 5: Bookings, Stock Count, Supplies & Disposal ===

export type ResourceKind = 'Room' | 'Hall' | 'Vehicle' | 'Equipment';

export interface BookableResource {
  id: string;
  name: string;
  kind: ResourceKind;
  branchId: BranchId | 'hq';
  capacity?: number;
  notes?: string;
  active: boolean;
}

export interface BookingRecord {
  id: string;
  reference: string;
  resourceId: string;
  resourceName: string;
  resourceKind: ResourceKind;
  branchId: BranchId | 'hq';
  title: string;
  department: string;
  requestedBy: string;
  date: string;
  startTime: string;
  endTime: string;
  status: 'Pending' | 'Approved in the system' | 'Returned' | 'Cancelled';
  approvedBy?: string;
  returnReason?: string;
  sample?: boolean;
}

export interface StockCountEntry {
  assetId: string;
  assetTag: string;
  assetName: string;
  expectedLocation: string;
  outcome: 'Found' | 'Moved' | 'Missing' | 'Unchecked';
  note?: string;
}

export interface StockCountSession {
  id: string;
  reference: string;
  title: string;
  branchId: BranchId | 'hq';
  countDate: string;
  leadName: string;
  status: 'In progress' | 'Completed';
  entries: StockCountEntry[];
  sample?: boolean;
}

export interface SupplyItem {
  id: string;
  sku: string;
  name: string;
  category: 'Stationery' | 'Cleaning' | 'Communion' | 'Kitchen' | 'Printing' | 'Maintenance';
  branchId: BranchId | 'hq';
  quantity: number;
  unit: string;
  reorderLevel: number;
  lastUpdated: string;
  sample?: boolean;
}

export interface AssetDisposalRecord {
  id: string;
  reference: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  branchId: BranchId | 'hq';
  method: 'Sold' | 'Donated' | 'Scrapped' | 'Written off';
  reason: string;
  proceedsGhs: number;
  requestedBy: string;
  requestedAt: string;
  status: 'Pending' | 'Approved in the system' | 'Rejected';
  approvedBy?: string;
  decidedAt?: string;
  sample?: boolean;
}

// === Phase 6: Church Registers & Staff Files ===

export type RegisterKind = 'Baptism' | 'Marriage' | 'Child dedication' | 'Funeral';

export interface ChurchRegisterEntry {
  id: string;
  registerNo: string;
  kind: RegisterKind;
  subjectName: string;
  secondaryName?: string;
  eventDate: string;
  branchId: BranchId;
  officiant: string;
  witnesses?: string;
  location: string;
  notes?: string;
  /** Always true for Marriage: church record only, not a government certificate. */
  churchOnlyNotice?: boolean;
  sample?: boolean;
}

export interface StaffFileRecord {
  id: string;
  staffCode: string;
  fullName: string;
  roleTitle: string;
  branchId: BranchId | 'hq';
  employmentType: 'Full-time' | 'Part-time' | 'Bi-vocational' | 'Volunteer Lead';
  startDate: string;
  contractEnd?: string;
  nextReviewDate?: string;
  status: 'Active' | 'On leave' | 'Ended';
  itemsOnFile: string[];
  sample?: boolean;
}




