import { getDataset } from '../analytics/generate';
import { activityOn, ageOn, buildIndex } from '../analytics/summaries';
import { STAGES } from '../analytics/types';
import { activityRule } from '../settings/processes';
import { SEED_STATE } from '../settings/seed';
import { APerson } from '../analytics/types';
import { USER_BY_ID } from '../settings/people';
import { BranchId, DemoUser } from '../settings/types';
import { Consent, CONSENT_CHANNELS, PURPOSES, Recipient } from './types';

/**
 * Who the service can reach: everyone in the church records today, plus staff users.
 * Sample data: phone numbers are in the test range 020 000 xxxx and emails use example.org.
 * SERVER: read from the people, consents and users tables.
 */

function hash(key: string, n: number): number {
  let h = 2166136261 ^ n;
  for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

const testPhone = (n: number) => `020 000 ${String(n % 10000).padStart(4, '0')}`;

/** The user's own groups in the sample records (Settings uses older group ids). */
export const GROUP_ALIAS: Record<string, string> = { 'g-media': 'ag-ahodwo-media', 'hc-nhyiaeso-3': 'ag-ahodwo-hc-9' };
export const groupIdOf = (id: string) => GROUP_ALIAS[id] ?? id;

function consentOf(i: number): Consent {
  const c = {} as Consent;
  for (const ch of CONSENT_CHANNELS) {
    c[ch] = {} as Consent[typeof ch];
    for (const p of PURPOSES) c[ch][p] = hash(`consent-${ch}-${p}`, i) > (ch === 'email' ? 0.1 : 0.05);
  }
  return c;
}

export interface Directory {
  today: string;
  all: Recipient[];
  byKey: Map<string, Recipient>;
  groups: { id: string; name: string; branchId: BranchId; kind: string; members: string[]; leaders: string[] }[];
  consent: Map<string, Consent>;
  /** The person record behind each member user (the member persona). */
  personOfUser: Record<string, string>;
}

let cached: Directory | null = null;

export function getDirectory(): Directory {
  if (cached) return cached;
  const ds = getDataset();
  const today = ds.today;
  const groupsOf = new Map<number, string[]>();
  for (const g of ds.groups) for (const i of [...g.members, ...g.leaders]) groupsOf.set(i, [...new Set([...(groupsOf.get(i) ?? []), g.id])]);
  const ownerOf = new Map(ds.visitors.map((v) => [v.person, v.owner]));
  const stageOf = new Map(ds.visitors.map((v) => [v.person, [...STAGES].reverse().find((s) => v.stages[s.id] && v.stages[s.id]! <= today)?.label ?? 'First time visitor']));
  const status = activityOn(buildIndex(ds), today, activityRule(SEED_STATE));
  const current = (p: APerson) => {
    const span = [...p.branches].reverse().find((b) => b.from <= today);
    return span?.branchId as BranchId | undefined;
  };
  const all: Recipient[] = [];
  const consent = new Map<string, Consent>();
  for (const p of ds.people) {
    if (p.exit === 'left' || p.exit === 'relocated') continue;
    const branchId = current(p);
    if (!branchId) continue;
    const key = `p:${p.i}`;
    const age = hash('dob-unconfirmed', p.i) < 0.01 ? null : ageOn(p.dob, today);
    const noPhone = hash('no-phone', p.i) < 0.04 || (age !== null && age < 13);
    // About 1 in 40 shares a phone with the person before them (a household phone).
    const shared = hash('shared-phone', p.i) < 0.025 && p.i > 0;
    all.push({
      key,
      name: p.name,
      firstName: p.name.split(' ')[0],
      branchId,
      age,
      phone: noPhone ? null : testPhone(shared ? p.i - 1 : p.i),
      phoneBad: !noPhone && hash('bad-phone', p.i) < 0.01,
      email: hash('email', p.i) < 0.45 && (age === null || age >= 13) ? `${p.name.toLowerCase().replace(/[^a-z]+/g, '.')}.${p.i}@example.org` : null,
      emailBad: hash('bad-email', p.i) < 0.01,
      hasApp: hash('app', p.i) < 0.35 && (age === null || age >= 13),
      deceased: p.exit === 'deceased',
      paused: hash('paused', p.i) < 0.003,
      groups: groupsOf.get(p.i) ?? [],
      kind: p.member.length ? 'member' : 'visitor',
      owner: ownerOf.get(p.i),
      birthday: age === null ? undefined : p.dob.slice(5),
      stage: stageOf.get(p.i),
      status: p.member.length ? (status.get(p.i) as Recipient['status']) : undefined,
    });
    consent.set(key, consentOf(p.i));
  }
  for (const u of Object.values(USER_BY_ID) as DemoUser[]) {
    if (!u.assignments.length || u.assignments.every((a) => a.roleId === 'member')) continue;
    const key = `u:${u.id}`;
    const n = 9000 + Object.keys(USER_BY_ID).indexOf(u.id);
    all.push({ key, name: u.name, firstName: u.name.replace(/^(Rev\.|Mr\.|Mrs\.|Ms\.|Bro\.)\s+/, '').split(' ')[0], branchId: (u.assignments[0].branchId as BranchId | 'hq' | undefined) ?? 'hq', age: 40, phone: testPhone(n), email: `${u.id.slice(2)}@gracefieldschapel.org`, hasApp: true, deceased: false, paused: false, groups: u.assignments.flatMap((a) => a.groupIds ?? []).map(groupIdOf), kind: 'staff', userId: u.id });
    consent.set(key, consentOf(n));
  }
  const groups = ds.groups.map((g) => ({ id: g.id, name: g.name, branchId: g.branchId, kind: g.kind, members: g.members.map((i) => `p:${i}`), leaders: g.leaders.map((i) => `p:${i}`) }));
  // The member persona: an adult member of an Ahodwo homecell.
  // The Member persona leads nothing, so they see what an ordinary member sees.
  const leads = new Set(groups.flatMap((g) => g.leaders));
  const member = all.find((r) => r.kind === 'member' && r.branchId === 'ahodwo' && (r.age ?? 0) >= 25 && !leads.has(r.key) && r.groups.some((g) => g.startsWith('ag-ahodwo-hc-')));
  cached = { today, all, byKey: new Map(all.map((r) => [r.key, r])), groups, consent, personOfUser: member ? { 'u-agyemang': member.key } : {} };
  return cached;
}
