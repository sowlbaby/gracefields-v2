import { BranchId, ScopeId } from './types';

/**
 * The one branch registry. Every module should read branch names, codes and ids from here
 * (Phase 0 found 9 separate lists with three different id styles).
 */

export type BranchType = 'Main' | 'Branch' | 'Church plant' | 'International';
export type TemplateId = 'main' | 'standard' | 'small' | 'plant' | 'international';

export interface BranchAccountRef {
  kind: 'Bank' | 'MoMo';
  provider: string;
  name: string;
  /** Only the last 4 digits are ever stored on the client. */
  last4: string;
}

export interface BranchRecord {
  id: BranchId;
  code: string;
  name: string;
  type: BranchType;
  /** A new branch is 'Setting up' until it goes live (Settings > Branches > Add branch). */
  status: 'Active' | 'Inactive' | 'Setting up';
  template: TemplateId;
  location: string;
  address: string;
  ghanaPost: string;
  gps: string;
  phone: string;
  dateOpened: string;
  zone: string;
  capacity: number;
  members: number;
  accounts: BranchAccountRef[];
}

export const HQ = { id: 'hq' as const, code: 'HQ', name: 'HQ Central', location: 'Ahodwo, Kumasi' };

export const BRANCH_REGISTRY: BranchRecord[] = [
  { id: 'ahodwo', code: 'AH', name: 'Ahodwo (Main)', type: 'Main', status: 'Active', template: 'main', location: 'Nhyiaeso, Kumasi', address: 'Behind Chariset Hotel, Nhyiaeso', ghanaPost: 'AK-482-9104', gps: '6.6666, -1.6163', phone: '032 202 4410', dateOpened: '2010-08-22', zone: 'Metro Central', capacity: 1100, members: 920, accounts: [{ kind: 'Bank', provider: 'GCB Bank', name: 'Gracefields Chapel Main', last4: '4821' }, { kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Ahodwo Giving', last4: '8830' }] },
  { id: 'branch-1', code: 'B1', name: 'Branch 1', type: 'Branch', status: 'Active', template: 'standard', location: 'Santasi, Kumasi', address: 'Santasi Roundabout Road', ghanaPost: 'AK-512-2201', gps: '6.6481, -1.6442', phone: '024 410 2201', dateOpened: '2014-05-11', zone: 'South Metro', capacity: 380, members: 310, accounts: [{ kind: 'Bank', provider: 'Absa Bank', name: 'GFC Branch 1', last4: '1940' }, { kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Santasi', last4: '4412' }] },
  { id: 'branch-2', code: 'B2', name: 'Branch 2', type: 'Branch', status: 'Active', template: 'standard', location: 'Ayeduase, Kumasi', address: 'Ayeduase KNUST Gate', ghanaPost: 'AK-331-8812', gps: '6.6732, -1.5665', phone: '024 410 2202', dateOpened: '2016-02-14', zone: 'East Corridor', capacity: 350, members: 295, accounts: [{ kind: 'MoMo', provider: 'Telecel Cash', name: 'GFC Ayeduase', last4: '7731' }] },
  { id: 'branch-3', code: 'B3', name: 'Branch 3', type: 'Branch', status: 'Active', template: 'standard', location: 'Asokwa, Kumasi', address: 'Asokwa Interchange East', ghanaPost: 'AK-419-3302', gps: '6.6789, -1.6080', phone: '024 410 2203', dateOpened: '2017-09-03', zone: 'Metro Central', capacity: 320, members: 268, accounts: [{ kind: 'Bank', provider: 'Ecobank', name: 'GFC Asokwa', last4: '6012' }] },
  { id: 'branch-4', code: 'B4', name: 'Branch 4', type: 'Branch', status: 'Active', template: 'standard', location: 'Daban, Kumasi', address: 'Daban New Site Road', ghanaPost: 'AK-529-1120', gps: '6.6390, -1.6150', phone: '024 410 2204', dateOpened: '2019-01-20', zone: 'South Metro', capacity: 280, members: 234, accounts: [{ kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Daban', last4: '2290' }] },
  { id: 'branch-5', code: 'B5', name: 'Branch 5', type: 'Branch', status: 'Active', template: 'standard', location: 'Suame, Kumasi', address: 'Suame Magazine Junction', ghanaPost: 'AK-204-5591', gps: '6.7215, -1.6301', phone: '024 410 2205', dateOpened: '2020-07-05', zone: 'North Metro', capacity: 260, members: 220, accounts: [{ kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Suame', last4: '5108' }] },
  { id: 'branch-6', code: 'B6', name: 'Branch 6', type: 'Church plant', status: 'Active', template: 'plant', location: 'Tafo, Kumasi', address: 'Old Tafo Market Square', ghanaPost: 'AK-198-7742', gps: '6.7310, -1.6130', phone: '024 410 2206', dateOpened: '2023-03-12', zone: 'North Metro', capacity: 250, members: 215, accounts: [] },
  { id: 'branch-7', code: 'B7', name: 'Branch 7', type: 'Branch', status: 'Active', template: 'small', location: 'Ejisu', address: 'Ejisu Main Station Road', ghanaPost: 'AE-041-2280', gps: '6.7222, -1.4770', phone: '024 410 2207', dateOpened: '2021-11-14', zone: 'East Corridor', capacity: 240, members: 198, accounts: [{ kind: 'MoMo', provider: 'MTN MoMo', name: 'GFC Ejisu', last4: '6634' }] },
  { id: 'branch-8', code: 'B8', name: 'Branch 8', type: 'Church plant', status: 'Active', template: 'plant', location: 'Trede, Obuasi Road', address: 'Obuasi Highway, Trede', ghanaPost: 'AK-702-4418', gps: '6.5621, -1.6820', phone: '024 410 2208', dateOpened: '2025-06-01', zone: 'South Metro', capacity: 200, members: 180, accounts: [] },
];

export const BRANCH_IDS = BRANCH_REGISTRY.map((b) => b.id);

export const TEMPLATE_NAMES: Record<TemplateId, string> = {
  main: 'Main church',
  standard: 'Standard branch',
  small: 'Small branch',
  plant: 'Church plant',
  international: 'International',
};

export const getBranch = (id: BranchId) => BRANCH_REGISTRY.find((b) => b.id === id)!;

/** Branches added in Settings join the registry, so every module that reads it sees them. */
export function registerBranch(b: BranchRecord) {
  if (BRANCH_REGISTRY.some((x) => x.id === b.id)) return;
  BRANCH_REGISTRY.push(b);
  BRANCH_IDS.push(b.id);
}
export const nextBranchId = (): BranchId => `branch-${Math.max(0, ...BRANCH_REGISTRY.map((b) => Number(b.id.replace('branch-', '')) || 0)) + 1}`;

export function scopeName(scope: ScopeId): string {
  if (scope === 'church') return 'Church default';
  if (scope === 'hq') return HQ.name;
  return getBranch(scope).name;
}

/** Older modules key branches by display name ('Branch 3', 'Ahodwo (Main)'). */
export function branchIdFromName(name: string): BranchId | 'hq' | null {
  if (name === HQ.name) return 'hq';
  const hit = BRANCH_REGISTRY.find((b) => b.name === name || name.startsWith(b.name));
  return hit ? hit.id : null;
}

export const isBranchId = (s: string): s is BranchId => (BRANCH_IDS as string[]).includes(s);
