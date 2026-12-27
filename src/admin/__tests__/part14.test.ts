import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canRoleSeeAdmin,
  canSeeAdminModule,
  canViewDoc,
  needsWatermark,
  visibleDocs,
  visibleTabs,
  watermarkText,
} from '../access';
import {
  buildAutoFileName,
  checkCareIsolation,
  findPossibleDuplicates,
  runVirusScan,
  validateFileUpload,
} from '../fileService';
import { SAMPLE_DOCUMENTS } from '../sampleDocs';
import {
  checkLetterPrivacy,
  SAMPLE_CERTIFICATES,
  SAMPLE_LETTER_REQUESTS,
} from '../requestsData';
import { SAMPLE_ASSETS, SAMPLE_ASSET_LOANS } from '../phase4Data';
import { SAMPLE_BOOKINGS } from '../phase5Data';
import { SAMPLE_REGISTER_ENTRIES } from '../phase6Data';
import { MAX_VAULT_FILE_BYTES } from '../categories';
import { chainFor } from '../../settings/approvals';
import { SEED_STATE } from '../../settings/seed';
import { DEMO_USERS } from '../../settings/people';
import { ROLES } from '../../config/roles';
import { DemoUser } from '../../settings/types';

const byId = (id: string): DemoUser => {
  const u = DEMO_USERS.find((x) => x.id === id);
  assert.ok(u, `Demo user ${id} should exist`);
  return u;
};

describe('Administration & Document Vault — 13 Part 14 Verification Checks', () => {
  it('Check 1: Hard branch isolation (Branch 3 never sees or counts Branch 5 files)', () => {
    const branch3Sec = byId('u-ofori-m');
    const branch5Docs = SAMPLE_DOCUMENTS.filter((d) => d.scope === 'branch' && d.branchId === 'branch-5');
    assert.ok(branch5Docs.length > 0, 'Sample data should contain at least one Branch 5 file');

    const visibleToB3 = visibleDocs(branch3Sec, SAMPLE_DOCUMENTS);
    for (const d of branch5Docs) {
      assert.equal(canViewDoc(branch3Sec, d), false, `Branch 3 must NOT open ${d.id}`);
      assert.equal(visibleToB3.some((v) => v.id === d.id), false, `Branch 3 count/search must NOT include ${d.id}`);
    }
  });

  it('Check 2: Restricted documents are deny-by-default (named people only)', () => {
    const restricted = SAMPLE_DOCUMENTS.filter((d) => d.accessLevel === 'Restricted');
    assert.ok(restricted.length > 0, 'Sample data should contain Restricted documents');

    const dataSteward = byId('u-addo');
    const churchTreasurer = byId('u-adjei-k');
    for (const doc of restricted) {
      const allow = doc.allowedUserIds ?? [];
      if (!allow.includes(dataSteward.id) && doc.ownerId !== dataSteward.id) {
        assert.equal(canViewDoc(dataSteward, doc), false, `Unlisted Data Steward must NOT view Restricted ${doc.id}`);
      }
      if (!allow.includes(churchTreasurer.id) && doc.ownerId !== churchTreasurer.id) {
        assert.equal(canViewDoc(churchTreasurer, doc), false, `Unlisted Treasurer must NOT view Restricted ${doc.id}`);
      }
    }
  });

  it('Check 3: Care, pastoral, welfare and safeguarding files are blocked from Vault', () => {
    const blockedSamples = [
      'Safeguarding incident log',
      'Pastoral note for member',
      'Counselling session summary',
      'Sunday prayer request list',
      'Welfare case assessment',
      'Child protection report',
    ];
    for (const s of blockedSamples) {
      assert.equal(checkCareIsolation(s).blocked, true, `Should block: ${s}`);
    }
    assert.equal(checkCareIsolation('Leadership Board Minutes Q4').blocked, false);
  });

  it('Check 4: File upload validation enforces types and 25 MB limit', () => {
    assert.equal(validateFileUpload({ name: 'minutes.pdf', size: 1024 }).ok, true);
    assert.equal(validateFileUpload({ name: 'budget.xlsx', size: 2048 }).ok, true);
    assert.equal(validateFileUpload({ name: 'slides.pptx', size: 2048 }).ok, true);
    assert.equal(validateFileUpload({ name: 'letter.docx', size: 2048 }).ok, true);
    assert.equal(validateFileUpload({ name: 'scan.jpg', size: 4096 }).ok, true);

    assert.equal(validateFileUpload({ name: 'payload.exe', size: 512 }).ok, false);
    assert.equal(validateFileUpload({ name: 'script.js', size: 512 }).ok, false);
    assert.equal(validateFileUpload({ name: 'empty.pdf', size: 0 }).ok, false);
    assert.equal(validateFileUpload({ name: 'huge.pdf', size: MAX_VAULT_FILE_BYTES + 1 }).ok, false);
  });

  it('Check 5: Virus scan blocks infected test files before opening', () => {
    assert.equal(runVirusScan('eicar_test.pdf').status, 'Blocked');
    assert.equal(runVirusScan('invoice_virus_scan.docx').status, 'Blocked');
    assert.equal(runVirusScan('2027-01-12_Minutes_Board_Ahodwo_v1.pdf').status, 'Clean');
  });

  it('Check 6: Automatic filename formatting matches standard pattern', () => {
    const name = buildAutoFileName({
      documentDate: '2027-01-12',
      category: 'meetings',
      title: 'Leadership Board',
      scope: 'branch',
      branchId: 'ahodwo',
      version: 1,
      ext: 'pdf',
    });
    assert.match(name, /^2027-01-12_Meetings_LeadershipBoard_Ahodwo_v1\.pdf$/);
  });

  it('Check 7: Duplicate detection runs only inside visible documents', () => {
    const b3Sec = byId('u-ofori-m');
    const visibleToB3 = visibleDocs(b3Sec, SAMPLE_DOCUMENTS);
    const b5Only = SAMPLE_DOCUMENTS.find((d) => d.scope === 'branch' && d.branchId === 'branch-5');
    assert.ok(b5Only);
    const hits = findPossibleDuplicates(visibleToB3, {
      title: b5Only.title,
      category: b5Only.category,
      fingerprint: b5Only.fingerprint,
      branchId: 'branch-3',
    });
    assert.equal(hits.some((h) => h.id === b5Only.id), false, 'Duplicate check must not leak hidden Branch 5 file');
  });

  it('Check 8: Confidential and Restricted documents require watermarking with name & date', () => {
    const levels = ['Everyone', 'Internal', 'Confidential', 'Restricted'] as const;
    const expected: Record<(typeof levels)[number], boolean> = {
      Everyone: false,
      Internal: false,
      Confidential: true,
      Restricted: true,
    };
    const user = byId('u-badu');
    for (const lvl of levels) {
      const sample = { ...SAMPLE_DOCUMENTS[0], accessLevel: lvl };
      assert.equal(needsWatermark(sample), expected[lvl]);
      const wm = watermarkText(sample, user, '2026-12-27T05:00:00Z');
      assert.ok(wm.includes(lvl.toUpperCase()));
      assert.ok(wm.includes(user.name));
      assert.ok(wm.includes('2026-12-27'));
    }
  });

  it('Check 9: Letter privacy guard blocks giving figures, care notes, and activity status', () => {
    assert.equal(checkLetterPrivacy('He pays tithe faithfully').safe, false);
    assert.equal(checkLetterPrivacy('Offering of GHS 500 received').safe, false);
    assert.equal(checkLetterPrivacy('See pastoral note on file').safe, false);
    assert.equal(checkLetterPrivacy('Member has been inactive').safe, false);
    assert.equal(checkLetterPrivacy('Confirms registered membership for employment verification').safe, true);

    for (const req of SAMPLE_LETTER_REQUESTS) {
      const joined = req.lines.join(' ');
      assert.equal(checkLetterPrivacy(joined).safe, true, `Sample letter ${req.reference} leaked forbidden text`);
    }
  });

  it('Check 10: Marriage certificates & registers always carry church-record-only notice', () => {
    const marriageCerts = SAMPLE_CERTIFICATES.filter((c) => c.kind === 'Church marriage record');
    assert.ok(marriageCerts.length > 0);
    for (const c of marriageCerts) {
      assert.equal(c.churchOnlyNotice, true);
      assert.match(c.note ?? '', /not a government marriage certificate/i);
    }
    const marriageRegs = SAMPLE_REGISTER_ENTRIES.filter((r) => r.kind === 'Marriage');
    assert.ok(marriageRegs.length > 0);
    for (const r of marriageRegs) {
      assert.equal(r.churchOnlyNotice, true);
      assert.match(r.notes ?? '', /not a government marriage certificate/i);
    }
  });

  it('Check 11: Shared approval engine hosts all 5 Administration chains (disposal requires GO)', () => {
    const ids = ['vault-document', 'church-letter', 'certificate-issue', 'asset-disposal', 'facility-booking'] as const;
    for (const id of ids) {
      const { chain } = chainFor(SEED_STATE, id);
      assert.equal(chain.id, id);
      assert.ok(chain.steps.length >= 1, `Chain ${id} must have steps`);
    }
    const { chain: disposal } = chainFor(SEED_STATE, 'asset-disposal');
    assert.equal(disposal.churchOnly, true);
    assert.equal(disposal.steps[0].position, 'general-overseer');
  });

  it('Check 12: Asset tags are unique, loans link to real assets, and bookings have no clashes', () => {
    const tags = SAMPLE_ASSETS.map((a) => a.tag);
    assert.equal(new Set(tags).size, tags.length, 'Asset tags must be unique');

    const assetIds = new Set(SAMPLE_ASSETS.map((a) => a.id));
    for (const ln of SAMPLE_ASSET_LOANS) {
      assert.equal(assetIds.has(ln.assetId), true, `Loan ${ln.reference} references missing asset ${ln.assetId}`);
    }

    const activeBookings = SAMPLE_BOOKINGS.filter((b) => b.status !== 'Cancelled' && b.status !== 'Returned');
    for (let i = 0; i < activeBookings.length; i++) {
      for (let j = i + 1; j < activeBookings.length; j++) {
        const a = activeBookings[i];
        const b = activeBookings[j];
        if (a.resourceId === b.resourceId && a.date === b.date) {
          const overlaps = a.startTime < b.endTime && b.startTime < a.endTime;
          assert.equal(overlaps, false, `Booking clash between ${a.reference} and ${b.reference}`);
        }
      }
    }
  });

  it('Check 13: Administration is strictly restricted to leadership and office admin roles', () => {
    const member: DemoUser = {
      id: 'u-test-member',
      name: 'Test Member',
      initials: 'TM',
      title: 'Member',
      assignments: [{ roleId: 'member', scope: 'own-branch', branchId: 'ahodwo', start: '2026-01-01' }],
      twoFactor: false,
      status: 'Active',
      lastActive: '2026-12-27T00:00:00Z',
    };
    assert.equal(canSeeAdminModule(member), false);
    assert.deepEqual(visibleTabs(member), []);

    const usher = byId('u-danso');
    assert.equal(canSeeAdminModule(usher), false);
    assert.deepEqual(visibleTabs(usher), []);

    const treasurer = byId('u-owusu-k');
    assert.equal(canSeeAdminModule(treasurer), false);
    assert.deepEqual(visibleTabs(treasurer), []);

    const hod = byId('u-tetteh');
    assert.equal(canSeeAdminModule(hod), false);

    const go = byId('u-asante');
    assert.equal(canSeeAdminModule(go), true);
    assert.equal(visibleTabs(go).includes('records'), true);
    assert.equal(visibleTabs(go).includes('compliance'), true);

    const headAdmin = byId('u-badu');
    assert.equal(canSeeAdminModule(headAdmin), true);

    const secretary = byId('u-osei');
    assert.equal(canSeeAdminModule(secretary), true);

    const pastor = byId('u-mensah-d');
    assert.equal(canSeeAdminModule(pastor), true);

    // Sidebar navIds match canRoleSeeAdmin for every single portal role.
    const allowed = new Set(['leadership', 'head-admin', 'admin', 'pastor']);
    for (const r of ROLES) {
      const hasNav = r.navIds.includes('administration');
      assert.equal(hasNav, allowed.has(r.id), `Sidebar mismatch for role ${r.id}`);
      assert.equal(canRoleSeeAdmin(r.id), allowed.has(r.id), `Gate mismatch for role ${r.id}`);
    }
  });
});
