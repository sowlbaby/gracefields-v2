import { SEED_ACCESS } from './access';
import { SEED_APPROVALS } from './approvals';
import { SEED_PROCESSES } from './processes';
import { SEED_ORG } from './org';
import { SETTING_MAP } from './registry';
import { formatValue, snapshotOf, StoreState } from './store';
import { AuditEntry, Change, ScopeId, SettingValue, Snapshot, Version } from './types';
import { SEED_SYSTEM } from './system';

/**
 * Starting configuration: a short, believable history so inheritance, customised
 * branches and Restore can be seen straight away.
 */

interface SeedStep {
  at: string;
  by: string;
  device: string;
  reason: string;
  set: { key: string; scope: ScopeId; to: SettingValue }[];
}

const STEPS: SeedStep[] = [
  {
    at: '2025-06-01T09:00:00Z',
    by: 'Mrs. Joyce Badu',
    device: 'Chrome on Windows',
    reason: 'Branch 8 opened as a church plant with a smaller setup',
    set: [
      { key: 'feature.events', scope: 'branch-8', to: false },
      { key: 'feature.assimilation.threshing', scope: 'branch-8', to: false },
      { key: 'feature.finance.pledges', scope: 'branch-8', to: false },
      { key: 'feature.finance.requisitions', scope: 'branch-8', to: false },
      { key: 'feature.attendance.self', scope: 'branch-8', to: false },
      { key: 'feature.portal', scope: 'branch-8', to: false },
      { key: 'feature.communication.bulk', scope: 'branch-8', to: false },
    ],
  },
  {
    at: '2026-03-14T11:20:00Z',
    by: 'Mrs. Joyce Badu',
    device: 'Chrome on Windows',
    reason: 'Church plant setup for Tafo',
    set: [
      { key: 'feature.events', scope: 'branch-6', to: false },
      { key: 'feature.finance.pledges', scope: 'branch-6', to: false },
      { key: 'feature.children', scope: 'branch-6', to: false },
    ],
  },
  {
    at: '2026-08-02T15:05:00Z',
    by: 'Rev. Emmanuel Sarpong',
    device: 'Safari on iPhone',
    reason: "No children's teachers in Ejisu yet",
    set: [{ key: 'feature.children', scope: 'branch-7', to: false }],
  },
  {
    at: '2026-10-21T10:40:00Z',
    by: 'Rev. Ebenezer Frimpong',
    device: 'Chrome on Android',
    reason: 'Many members travel for work on alternate Sundays',
    set: [{ key: 'attendance.absentWorship', scope: 'branch-6', to: 3 }],
  },
  {
    at: '2026-11-12T08:15:00Z',
    by: 'Michael Ofori',
    device: 'Chrome on Windows',
    reason: 'Asokwa Outreach team can reach visitors within two days',
    set: [{ key: 'followUp.firstContactHours', scope: 'branch-3', to: 48 }],
  },
  {
    at: '2026-12-18T16:30:00Z',
    by: 'Mr. Nana Sarfo',
    device: 'Firefox on Ubuntu',
    reason: 'Year end targets agreed at the leadership retreat',
    set: [{ key: 'targets.followUp', scope: 'church', to: 85 }],
  },
  {
    at: '2025-02-10T10:00:00Z',
    by: 'Mr. Nana Sarfo',
    device: 'Firefox on Ubuntu',
    reason: 'First year targets from the planning meeting',
    set: [
      { key: 'targets.activeMembers', scope: 'church', to: 75 },
      { key: 'targets.checkIn', scope: 'church', to: 90 },
    ],
  },
  {
    at: '2025-09-15T13:30:00Z',
    by: 'Mrs. Joyce Badu',
    device: 'Chrome on Windows',
    reason: 'Church plant reports are often late while the treasurer is new',
    set: [{ key: 'targets.reportsOnTime', scope: 'branch-8', to: 90 }],
  },
  {
    at: '2026-01-12T09:10:00Z',
    by: 'Mr. Nana Sarfo',
    device: 'Firefox on Ubuntu',
    reason: 'Targets raised for 2026',
    set: [
      { key: 'targets.activeMembers', scope: 'church', to: 80 },
      { key: 'targets.checkIn', scope: 'church', to: 95 },
    ],
  },
  {
    at: '2026-02-03T17:45:00Z',
    by: 'Rev. Grace Twumasi',
    device: 'Chrome on Android',
    reason: 'Suame checks in by name at both doors now',
    set: [{ key: 'targets.checkIn', scope: 'branch-5', to: 97 }],
  },
  {
    at: '2026-04-22T11:05:00Z',
    by: 'Rev. Ebenezer Frimpong',
    device: 'Chrome on Android',
    reason: 'Realistic goal for a young church plant',
    set: [{ key: 'targets.activeMembers', scope: 'branch-6', to: 70 }],
  },
  {
    at: '2026-06-30T08:20:00Z',
    by: 'Mrs. Joyce Badu',
    device: 'Chrome on Windows',
    reason: 'Birthday SMS paused in Ejisu until member phone numbers are cleaned',
    set: [{ key: 'feature.communication.birthday', scope: 'branch-7', to: false }],
  },
  {
    at: '2026-09-09T14:00:00Z',
    by: 'Rev. Isaac Boateng',
    device: 'Safari on iPhone',
    reason: 'Students travel home at semester breaks',
    set: [{ key: 'targets.followUp', scope: 'branch-2', to: 80 }],
  },
  {
    at: '2026-12-02T10:30:00Z',
    by: 'Mrs. Joyce Badu',
    device: 'Chrome on Windows',
    reason: 'Ejisu member list cleaned; birthday SMS back on',
    set: [{ key: 'feature.communication.birthday', scope: 'branch-7', to: true }],
  },
];

function build(): StoreState {
  const snap: Snapshot = { church: {}, branch: {}, open: {} };
  const versions: Version[] = [
    { id: 'v1', n: 1, at: '2025-01-06T08:00:00Z', effectiveAt: '2025-01-06T08:00:00Z', status: 'live', by: 'Mr. Nana Sarfo', reason: 'Initial configuration', kind: 'publish', changes: [], snapshot: snapshotOf(snap) },
  ];
  const audit: AuditEntry[] = [];
  [...STEPS].sort((a, b) => a.at.localeCompare(b.at)).forEach((step, i) => {
    const changes: Change[] = step.set.map(({ key, scope, to }) => {
      const from = scope === 'church' ? snap.church[key] : snap.branch[scope]?.[key];
      if (scope === 'church') snap.church[key] = to;
      else snap.branch[scope] = { ...(snap.branch[scope] ?? {}), [key]: to };
      return { key, scope, from, to };
    });
    const n = i + 2;
    versions.unshift({ id: `v${n}`, n, at: step.at, effectiveAt: step.at, status: 'live', by: step.by, reason: step.reason, kind: 'publish', changes, snapshot: snapshotOf(snap) });
    changes.forEach((c, j) =>
      audit.unshift({ id: `a-seed-${n}-${j}`, at: step.at, by: step.by, what: SETTING_MAP[c.key].label, scope: c.scope, from: formatValue(c.from, SETTING_MAP[c.key]), to: formatValue(c.to, SETTING_MAP[c.key]), reason: step.reason, device: step.device, versionId: `v${n}` }),
    );
  });
  return { ...snapshotOf(snap), rev: 1, versions, audit, drafts: [], org: SEED_ORG, access: SEED_ACCESS, approvals: SEED_APPROVALS, processes: SEED_PROCESSES, system: SEED_SYSTEM };
}

export const SEED_STATE: StoreState = build();
