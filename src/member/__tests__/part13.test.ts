import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { accountOf, JOURNEY_STEPS, memberUser } from '../accounts';
import { documentsFor, docLink } from '../documents';
import { myRegs } from '../events';
import { memberTabOn, showsGiving } from '../useMemberApp';
import { myRequests } from '../../care/portal';
import { CareStore, PrayerRequest } from '../../care/types';
import { canOpen, ChatCtx, chatsFor, canStartDirect } from '../../comms/chat';
import { appKey, getDirectory } from '../../comms/directory';
import { sampleChat } from '../../comms/sample';
import { FinanceEntry, isGiftOf } from '../../data/financeData';
import { Registration } from '../../data/eventRegData';
import { USER_BY_ID } from '../../settings/people';
import { can } from '../../settings/resolver';
import { SEED_STATE } from '../../settings/seed';
import { createSettingsStore } from '../../settings/store';
import { DemoUser } from '../../settings/types';

/*
 * Member portal Part 13, checks 2 to 11, as repeatable tests (check 14). Checks 4, 5 and 6 are in
 * signin.test.ts and checkin.test.ts; check 7 is in the care tests. This file covers the rest and
 * points to those so the whole list is in one place.
 */

const yaw = accountOf('u-m-yaw')!;
const efua = accountOf('u-m-efua')!;
const kofi = accountOf('u-agyemang')!;
const nana = accountOf('u-m-nana')!;
const asApp = (userId: string): DemoUser => {
  const a = accountOf(userId)!;
  return { ...(USER_BY_ID as Record<string, DemoUser>)['u-agyemang'], id: a.userId, name: a.fullName, assignments: [] };
};

const request = (over: Partial<PrayerRequest>): PrayerRequest =>
  ({ kind: 'prayer', id: 'pr-x', ref: 'PR-1', branchId: 'ahodwo', category: 'Health', text: 'Please pray', privacy: 'pastors', nameInMeetings: false, createdAt: '2026-12-20T10:00:00Z', ...over }) as PrayerRequest;
const careWith = (requests: PrayerRequest[]) => ({ requests }) as unknown as CareStore;
const gift = (over: Partial<FinanceEntry>): FinanceEntry =>
  ({ id: 'e1', ledgerId: 'ahodwo', type: 'Income', date: '2026-12-20', category: 'Tithes', method: 'Cash', amount: 100, status: 'Posted', ...over }) as FinanceEntry;

describe('Part 13 check 2: two adults on one phone', () => {
  it('Yaw and Efua share a number but are separate people', () => {
    assert.equal(yaw.phone, efua.phone);
    assert.notEqual(yaw.personId, efua.personId);
  });

  it('neither can open the other’s prayer requests', () => {
    const store = careWith([request({ id: 'pr-efua', personId: efua.personId, personName: efua.fullName })]);
    assert.equal(myRequests(memberUser(efua), store).length, 1);
    assert.equal(myRequests(memberUser(yaw), store).length, 0);
  });

  it('neither sees the other’s giving', () => {
    const e = gift({ giverId: efua.personId, giverName: efua.fullName });
    assert.equal(isGiftOf(e, { id: efua.personId, fullName: efua.fullName }), true);
    assert.equal(isGiftOf(e, { id: yaw.personId, fullName: yaw.fullName }), false);
  });

  it('neither can open the other’s direct messages', () => {
    const dir = getDirectory();
    const ctx: ChatCtx = { dir, users: USER_BY_ID as Record<string, DemoUser>, now: '2026-12-23T12:00:00Z', store: sampleChat(), safeguardingLead: 'Mrs. Joyce Badu' };
    // A conversation Efua already has with Ama.
    const r = { id: 'dm-efua-ama', store: { ...ctx.store, dms: [...ctx.store.dms, { id: 'dm-efua-ama', from: appKey('u-m-efua'), to: appKey('u-m-ama'), at: ctx.now, status: 'accepted' as const }] } };
    const next = { ...ctx, store: r.store };
    assert.ok(canOpen(r.id, asApp('u-m-efua'), next));
    assert.equal(canOpen(r.id, asApp('u-m-yaw'), next), false);
    assert.ok(!chatsFor(asApp('u-m-yaw'), next).some((x) => x.chat.id === r.id));
  });
});

describe('Part 13 check 3: changing an id never returns another person’s data', () => {
  it('registrations are matched to the signed in person, whatever event id is asked for', () => {
    const regs = [{ id: 'r1', eventId: 'ev-camp', personId: efua.personId, bookedBy: efua.fullName, status: 'Confirmed' }] as unknown as Registration[];
    assert.equal(myRegs(regs, efua).length, 1);
    assert.equal(myRegs(regs, yaw).filter((r) => r.eventId === 'ev-camp').length, 0);
  });

  it('two people with the same full name never see each other’s bookings', () => {
    const twin = { ...efua, userId: 'u-twin', personId: 'p-twin' };
    const regs = [
      { id: 'r1', eventId: 'ev-camp', personId: efua.personId, status: 'Confirmed' },
      { id: 'r2', eventId: 'ev-camp', personId: 'p-child', bookedBy: efua.fullName, bookedById: efua.personId, status: 'Confirmed' },
    ] as unknown as Registration[];
    assert.deepEqual(myRegs(regs, efua).map((r) => r.id), ['r1', 'r2']);
    assert.equal(myRegs(regs, twin).length, 0);
  });

  it('documents come from the signed in person’s own list; another person’s document is not offered', () => {
    const mine = documentsFor(kofi, '2026', true, []).map((d) => d.id);
    const theirs = documentsFor(accountOf('u-m-akua')!, '2026', true, []).map((d) => d.id);
    assert.ok(theirs.includes('transfer-b3'));
    assert.ok(!mine.includes('transfer-b3'));
    // A link works for one opening only, for a few minutes.
    const link = docLink({ id: 'cert-encounter', kind: 'certificate', title: '', detail: '' }, 0);
    assert.equal(link.valid(link.expires + 1), false);
  });
});

describe('Part 13 check 8: a member never sees staff information', () => {
  it('the member role cannot open people records, follow up, the pathway board or care cases', () => {
    const user = memberUser(kofi);
    for (const r of ['people', 'visitors', 'assimilation', 'care', 'prayer', 'reports'] as const) {
      assert.equal(can(SEED_STATE, user, 'view', r, 'ahodwo').allowed, false, r);
    }
  });

  it('the journey shows friendly steps, never stalled or staff words', () => {
    assert.ok(JOURNEY_STEPS.every((s) => !/stall|overdue|risk|inactive|note/i.test(s)));
  });

  it('member pages do not load activity status, follow up tasks or staff case lists', () => {
    const dir = 'src/pages/member';
    const banned = /(followUp|activityStatus|assimilationData|care\/cases'.*\b(casesFor|caseList)|staffNotes)/;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.tsx'))) {
      const imports = readFileSync(`${dir}/${f}`, 'utf8').split('\n').filter((l) => l.startsWith('import'));
      assert.ok(!imports.some((l) => banned.test(l)), `${f} imports staff data`);
    }
  });
});

describe('Part 13 check 9: a 16 year old', () => {
  it('sees no giving and gets no giving statement, even when the branch shows giving', () => {
    assert.equal(nana.age, 16);
    assert.equal(showsGiving(nana, true), false);
    assert.equal(showsGiving(kofi, true), true);
    assert.equal(showsGiving(kofi, false), false);
    assert.ok(!documentsFor(nana, '2026', true, []).some((d) => d.kind === 'statement'));
  });

  it('cannot be sent a direct message by an adult who is not her parent (also in appChat.test.ts)', () => {
    const dir = getDirectory();
    const ctx: ChatCtx = { dir, users: USER_BY_ID as Record<string, DemoUser>, now: '2026-12-23T12:00:00Z', store: sampleChat(), safeguardingLead: 'Mrs. Joyce Badu' };
    assert.equal(canStartDirect(appKey('u-m-abena'), appKey('u-m-nana'), ctx).ok, false);
    assert.equal(canStartDirect(appKey('u-m-nana'), appKey('u-m-abena'), ctx).ok, false);
  });
});

describe('Part 13 check 10: giving and prayer are not kept on the phone', () => {
  it('the care and finance stores never write to browser storage', () => {
    const files = ['src/care', 'src/context/FinanceContext.tsx', 'src/components/finance/MyGivingCard.tsx', 'src/pages/member/GivingTab.tsx', 'src/pages/member/PrayerTab.tsx'].flatMap((p) =>
      p.endsWith('.tsx') || p.endsWith('.ts') ? [p] : readdirSync(p).filter((n) => /\.tsx?$/.test(n)).map((n) => `${p}/${n}`),
    );
    for (const f of files) assert.ok(!/(localStorage|sessionStorage|indexedDB)\s*\.\s*(setItem|open)/.test(readFileSync(f, 'utf8')), f);
  });

  it('the giving ledger stays in memory; only an unsent log waits on the phone, and sign out removes it', () => {
    const ledger = readdirSync('src/ledger').filter((n) => /\.tsx?$/.test(n) && n !== 'drafts.ts').map((n) => `src/ledger/${n}`);
    for (const f of [...ledger, 'src/pages/member/LedgerTab.tsx', 'src/pages/member/LogPayment.tsx', 'src/pages/member/givingUi.tsx']) assert.ok(!/(localStorage|sessionStorage|indexedDB)\s*\.\s*(setItem|open)/.test(readFileSync(f, 'utf8')), f);
    const drafts = readFileSync('src/ledger/drafts.ts', 'utf8');
    // One key, holding only unsent logs (never a screenshot), cleared once sent.
    assert.deepEqual([...drafts.matchAll(/localStorage\.setItem\((\w+)/g)].map((m) => m[1]), ['KEY']);
    assert.match(drafts, /Omit<LogInput, 'proof'>/);
    assert.match(drafts, /removeItem\(KEY\)/);
    assert.match(readFileSync('src/components/member/SignOutSheet.tsx', 'utf8'), /forgetDrafts\(\)/);
  });

  it('the session keeps only who is signed in; the offline cache holds only the app shell and built files', () => {
    const session = readFileSync('src/member/session.ts', 'utf8');
    const saved = session.match(/sessionStorage\.setItem\(KEY, JSON\.stringify\(([^;]+)\)\);/)?.[1] ?? '';
    assert.match(saved, /userId/);
    assert.doesNotMatch(saved, /pin|records|giving|prayer/i);
    const sw = readFileSync('public/sw.js', 'utf8');
    const shell = sw.match(/const SHELL = \[([^\]]+)\]/)?.[1] ?? '';
    assert.doesNotMatch(shell, /giving|prayer|document|api/i);
    // Only pages (the shell), built files, icons, drawings and the logo are ever put in the cache.
    assert.match(sw, /startsWith\('\/assets\/'\) \|\| url\.pathname\.startsWith\('\/icons\/'\) \|\| url\.pathname\.startsWith\('\/illustrations\/'\) \|\| url\.pathname\.startsWith\('\/brand\/'\)/);
  });
});

describe('Part 13 check 11: a feature off for a branch', () => {
  it('disappears for that branch’s members and its address does not open, and comes back when turned on', () => {
    const store = createSettingsStore(SEED_STATE);
    const actor = { name: 'Test Admin', device: 'node' };
    assert.equal(memberTabOn(store.get(), kofi, 'prayer'), true);
    // Prayer with what depends on it (members sending requests).
    store.stage('feature.portal.prayer', 'ahodwo', false, actor);
    store.stage('feature.prayer', 'ahodwo', false, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Test', actor });
    assert.equal(memberTabOn(store.get(), kofi, 'prayer'), false);
    // Pages that are part of the portal itself are never switched off.
    assert.equal(memberTabOn(store.get(), kofi, 'profile'), true);
    store.stage('feature.prayer', 'ahodwo', undefined, actor);
    store.stage('feature.portal.prayer', 'ahodwo', undefined, actor);
    store.publish({ draftIds: store.get().drafts.map((d) => d.id), reason: 'Back', actor });
    assert.equal(memberTabOn(store.get(), kofi, 'prayer'), true);
  });
});
