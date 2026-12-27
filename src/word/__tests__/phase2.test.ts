import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CHAINS } from '../../settings/approvals';
import {
  addDaysIso,
  canPublishDevotional,
  cloneFromLastYearAsDraft,
  countDaysReadyAhead,
  countWords,
  decideDevotional,
  decideMemoryVerse,
  fillDateFromReserve,
  getCalendarDayMarks,
  getWordMgmtState,
  isMessageLengthInRange,
  moveDevotionalDate,
  submitDevotionalForApproval,
  todayIso,
  validateDevotionalForSubmit,
} from '../management';

describe('Daily Word Phase 2: Management calendar, writing, approvals, and reserve', () => {
  it('registers Daily Word approval chains in Settings approvals', () => {
    const ids = DEFAULT_CHAINS.map((c) => c.id);
    assert.ok(ids.includes('devotional-publish'));
    assert.ok(ids.includes('devotional-twi'));
    assert.ok(ids.includes('reading-plan'));
  });

  it('defaults memory verse cadence to weekly and warns when fewer than 14 days are ready', () => {
    const state = getWordMgmtState();
    assert.equal(state.memoryCadence, 'weekly');
    const readyAhead = countDaysReadyAhead(state, todayIso());
    assert.ok(readyAhead < 14, `Expected seed state to trigger < 14 day warning, got ${readyAhead}`);
  });

  it('Part 8 check 3: blocks self-approval and enforces return notes and external approval before publishing', () => {
    const state = getWordMgmtState();
    const draft = state.devotionals.find((d) => d.status === 'Draft')!;
    assert.equal(canPublishDevotional(draft), false);

    const selfApprove = decideDevotional(draft, draft.authorId, 'Same Author', 'Approved');
    assert.equal(selfApprove.ok, false);

    const noNoteReturn = decideDevotional(draft, 'other-pastor', 'Rev. Other', 'Returned', '');
    assert.equal(noNoteReturn.ok, false);

    const returned = decideDevotional(draft, 'other-pastor', 'Rev. Other', 'Returned', 'Shorten paragraph two.');
    assert.equal(returned.ok, true);
    if (returned.ok) assert.equal(returned.item.status, 'Returned');

    const approved = decideDevotional(draft, 'other-pastor', 'Rev. Other', 'Approved');
    assert.equal(approved.ok, true);
    if (approved.ok) assert.equal(canPublishDevotional(approved.item), true);
  });

  it('requires source and permission for attached media before submitting for approval', () => {
    const state = getWordMgmtState();
    const base = state.devotionals[0];
    const missingPerm = { ...base, audio: { source: 'Studio recording', permission: '' } };
    assert.ok(validateDevotionalForSubmit(missingPerm)?.includes('permission'));

    const withPerm = {
      ...base,
      audio: { source: 'Studio recording', permission: 'Owned by Gracefields Chapel' },
    };
    const res = submitDevotionalForApproval(withPerm);
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.item.status, 'Needs approval');
  });

  it('prevents self-approval on memory verses', () => {
    const state = getWordMgmtState();
    const mv = state.memoryVerses.find((v) => v.status === 'Needs approval')!;
    const selfRes = decideMemoryVerse(mv, mv.authorId, 'Author', 'Approved');
    assert.equal(selfRes.ok, false);
    const otherRes = decideMemoryVerse(mv, 'other-reviewer', 'Pastor', 'Approved');
    assert.equal(otherRes.ok, true);
  });

  it('supports moving dates, filling from reserve, and cloning from last year as Draft only', () => {
    const state = getWordMgmtState();
    const emptyDate = addDaysIso(todayIso(), 20);
    const filled = fillDateFromReserve(state, emptyDate);
    assert.equal(filled.ok, true);
    if (filled.ok) {
      assert.equal(filled.placed.date, emptyDate);
      assert.equal(filled.placed.status, 'Scheduled');
      const marks = getCalendarDayMarks(filled.state, emptyDate);
      assert.equal(marks.devotionalReady, true);

      const moved = moveDevotionalDate(filled.placed, addDaysIso(todayIso(), 21));
      assert.equal(moved.date, addDaysIso(todayIso(), 21));
    }

    const cloned = cloneFromLastYearAsDraft(state.devotionals[0], addDaysIso(todayIso(), 30), 'u-new');
    assert.equal(cloned.status, 'Draft');
    assert.equal(cloned.approvals.length, 0);
    assert.equal(canPublishDevotional(cloned), false);
  });

  it('guides devotional message length between 200 and 350 words', () => {
    const shortMsg = 'One short sentence.';
    assert.equal(isMessageLengthInRange(shortMsg), false);
    const rightMsg = Array(240).fill('grace').join(' ');
    assert.equal(countWords(rightMsg), 240);
    assert.equal(isMessageLengthInRange(rightMsg), true);
  });
});
