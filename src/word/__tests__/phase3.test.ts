import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FEATURE_MAP } from '../../settings/features';
import { isFeatureOn } from '../../settings/resolver';
import { SEED_STATE } from '../../settings/seed';
import { addDaysIso, DevotionalItem, getWordMgmtState, todayIso, WordMgmtState } from '../management';
import { finishStep, toggleIn, WordMe } from '../me';
import { wrapLines } from '../share';
import {
  amenShown,
  blankWords,
  canOpenDay,
  devotionalFor,
  firstLetters,
  memoryVerseFor,
  phrasesOf,
  practiceWayFor,
  readingFor,
  shuffledFor,
  wordToday,
} from '../today';

const seed = () => getWordMgmtState();
const today = todayIso();
const withDevs = (s: WordMgmtState, devs: DevotionalItem[]): WordMgmtState => ({ ...s, devotionals: devs });

describe('Daily Word Phase 3: Today page, devotional, memory verse, Home card, share', () => {
  it('can be switched on in Settings but stays off by default', () => {
    assert.equal(FEATURE_MAP.dailyWord.release, 'now');
    assert.equal(FEATURE_MAP.dailyWord.defaultOn, false);
    assert.equal(isFeatureOn(SEED_STATE, 'dailyWord', 'ahodwo'), false);
  });

  it('goes live at 4:00 AM Accra time', () => {
    assert.equal(wordToday(new Date('2026-12-27T03:59:00Z')), '2026-12-26');
    assert.equal(wordToday(new Date('2026-12-27T04:00:00Z')), '2026-12-27');
  });

  it('hides future days', () => {
    assert.equal(canOpenDay('2026-12-27', '2026-12-27'), true);
    assert.equal(canOpenDay('2026-12-20', '2026-12-27'), true);
    assert.equal(canOpenDay('2026-12-28', '2026-12-27'), false);
    assert.equal(canOpenDay('not-a-date', '2026-12-27'), false);
  });

  it('shows only devotionals approved by someone other than the writer', () => {
    const s = seed();
    const d = devotionalFor(s, today);
    assert.ok(d && !d.reserve);
    assert.equal(d.item.id, 'dev-1');
    // The same item approved only by its own writer is not shown; the reserve fills the day.
    const self = { ...d.item, approvals: [{ byId: d.item.authorId, byName: d.item.writer, at: '', decision: 'Approved' as const }] };
    const out = devotionalFor(withDevs(s, [self, ...s.devotionals.filter((x) => x.id !== 'dev-1')]), today);
    assert.ok(out?.reserve);
    // Drafts and items waiting for approval never show on their date.
    const waiting = s.devotionals.find((x) => x.id === 'dev-4')!;
    assert.notEqual(devotionalFor(s, waiting.date!)?.item.id, 'dev-4');
  });

  it('fills an empty day with a reserve devotional, the same one for everyone that day', () => {
    const s = seed();
    const empty = addDaysIso(today, 40);
    const a = devotionalFor(s, empty);
    const b = devotionalFor(s, empty);
    assert.ok(a?.reserve);
    assert.equal(a.item.status, 'Reserve');
    assert.equal(a.item.id, b?.item.id);
    assert.equal(devotionalFor(withDevs(s, []), empty), null);
  });

  it('shows a branch devotional first, and the church one to other branches', () => {
    const s = seed();
    const church = devotionalFor(s, today)!.item;
    const branch = { ...church, id: 'dev-branch', audience: { kind: 'branch' as const, branchId: 'ahodwo' } };
    const t = withDevs(s, [...s.devotionals, branch]);
    assert.equal(devotionalFor(t, today, 'ahodwo')?.item.id, 'dev-branch');
    assert.equal(devotionalFor(t, today, 'branch-1')?.item.id, church.id);
  });

  it('picks the running memory verse and practises it a new way each weekday', () => {
    const s = seed();
    assert.equal(memoryVerseFor(s, today)?.id, 'mv-1');
    // mv-2 starts next week but still needs approval, so mv-1 carries on.
    assert.equal(memoryVerseFor(s, addDaysIso(today, 8))?.id, 'mv-1');
    assert.equal(memoryVerseFor(s, addDaysIso(today, -1)), null);
    assert.deepEqual(
      ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map(practiceWayFor),
      ['read', 'listen', 'fill', 'letters', 'arrange', 'say', 'review'],
    );
  });

  it('practice covers words but never changes the verse', () => {
    const text = 'The LORD is my shepherd; I shall not want.';
    const words = blankWords(text);
    assert.equal(words.map((w) => w.word).join(' '), text);
    assert.ok(words.some((w) => w.hidden));
    assert.equal(firstLetters(text), 'T L i m s; I s n w.');
    const phrases = phrasesOf(text);
    assert.equal(phrases.join(' '), text);
    const mixed = shuffledFor(phrases, '2027-01-01');
    assert.deepEqual([...mixed].sort(), [...phrases].sort());
    assert.notDeepEqual(mixed, phrases);
  });

  it('links the reading to a chapter in the Bible reader', () => {
    assert.deepEqual(readingFor(seed(), today), { label: 'Psalms 23', chapterId: 'PSA.23' });
  });

  it('shows an Amen total only from 5 people', () => {
    assert.equal(amenShown(4), null);
    assert.equal(amenShown(5), 5);
  });

  it('keeps progress moving forward and per person', () => {
    let me: WordMe = { days: {}, amen: [], saved: [], plans: [] };
    me = finishStep(me, today, 'read');
    me = finishStep(me, today, 'bible');
    me = finishStep(me, today, 'read');
    assert.deepEqual(me.days[today], { read: true, bible: true });
    assert.deepEqual(toggleIn(toggleIn([], 'dev-1'), 'dev-1'), []);
  });

  it('wraps the whole verse on the share picture without shortening it', () => {
    const text = 'For God so loved the world that he gave his one and only Son';
    const lines = wrapLines(text, 100, (s) => s.length * 6);
    assert.equal(lines.join(' '), text);
    assert.ok(lines.every((l) => l.length * 6 <= 100 || !l.includes(' ')));
  });
});
