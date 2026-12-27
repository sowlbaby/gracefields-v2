import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FEATURE_MAP } from '../../settings/features';
import { isFeatureOn } from '../../settings/resolver';
import { SEED_STATE } from '../../settings/seed';
import { CANON, TOTAL_BOOKS, TOTAL_CHAPTERS, formatRef, parseStandardRef, parseUserRef } from '../canon';
import { importBibleChapters, validateBibleCorpus } from '../importer';
import { BIBLE_LICENCES, BLOCKED_VERSIONS, externalBibleAppUrl, isAllowedVersion, isBlockedVersion } from '../licences';
import { BUNDLED_CHAPTERS } from '../sampleBible';
import { searchBible } from '../search';
import { resolveVerseRef } from '../verseMapping';

describe('Daily Word Phase 1: Bible import, licence table, reader, and feature switch', () => {
  it('keeps dailyWord and its sub-features OFF by default until switched on per branch', () => {
    assert.equal(FEATURE_MAP.dailyWord.defaultOn, false);
    assert.equal(FEATURE_MAP['dailyWord.twi'].defaultOn, false);
    assert.equal(FEATURE_MAP['dailyWord.audio'].defaultOn, false);
    assert.equal(FEATURE_MAP['dailyWord.together'].defaultOn, false);
    assert.equal(FEATURE_MAP['dailyWord.questions'].defaultOn, false);
    assert.equal(isFeatureOn(SEED_STATE, 'dailyWord', 'ahodwo'), false);
    assert.equal(isFeatureOn(SEED_STATE, 'dailyWord', 'branch-1'), false);
  });

  it('defines the exact 66-book / 1,189-chapter canon with standard BOOK.CH.V codes', () => {
    assert.equal(CANON.length, TOTAL_BOOKS);
    assert.equal(CANON.length, 66);
    const totalChapters = CANON.reduce((sum, b) => sum + b.chapters, 0);
    assert.equal(totalChapters, TOTAL_CHAPTERS);
    assert.equal(totalChapters, 1189);
    assert.equal(CANON.filter((b) => b.testament === 'OT').length, 39);
    assert.equal(CANON.filter((b) => b.testament === 'NT').length, 27);

    const parsed = parseStandardRef('JHN.3.16');
    assert.ok(parsed);
    assert.equal(parsed.bookCode, 'JHN');
    assert.equal(parsed.chapter, 3);
    assert.equal(parsed.verse, 16);
    assert.equal(formatRef('JHN.3.16'), 'John 3:16');
    assert.equal(parseUserRef('Ps 23:1')?.bookCode, 'PSA');
    assert.equal(parseUserRef('1 Cor 13')?.chapter, 13);
  });

  it('maintains the licence table for BSB, KJV, and Biblica Open Asante Twi (CC BY-SA 4.0)', () => {
    assert.equal(BIBLE_LICENCES.BSB.licence, 'Public Domain (CC0 1.0)');
    assert.equal(BIBLE_LICENCES.BSB.isDefault, true);
    assert.ok(BIBLE_LICENCES.KJV.countryNote?.includes('United Kingdom'));
    assert.ok(BIBLE_LICENCES.TWI_OPEN.licence.includes('CC BY-SA 4.0'));
    assert.ok(BIBLE_LICENCES.TWI_OPEN.creditText.includes('Biblica® Open Asante Twi Contemporary Bible™'));
    assert.equal(BIBLE_LICENCES.TWI_OPEN.mustRemainUnchanged, true);
  });

  it('blocks copyrighted translations (NIV, NKJV, ESV, NLT, AMP, BSG Twi) from import', () => {
    for (const code of ['NIV', 'NKJV', 'ESV', 'NLT', 'AMP', 'BSG', 'BSG_TWI']) {
      assert.equal(isBlockedVersion(code), true, `${code} must be blocked`);
      assert.equal(isAllowedVersion(code), false, `${code} must not be allowed`);
      const res = importBibleChapters(code, [{ bookCode: 'PSA', chapter: 117, verses: [{ verse: 1, text: 'Test' }] }]);
      assert.equal(res.ok, false);
      assert.equal(res.chapters.length, 0);
      assert.ok(res.report.issues.some((i) => i.code === 'BLOCKED_VERSION'));
    }
    assert.ok(BLOCKED_VERSIONS.length >= 6);
    assert.ok(externalBibleAppUrl('JHN.3.16', 'NIV').includes('bible.com'));
  });

  it('maps differing verse numbers safely and returns null + note instead of wrong verse', () => {
    const mapped = resolveVerseRef('KJV', 'PSA.51.1', 'TWI_OPEN');
    assert.equal(mapped.mapped, true);
    assert.equal(mapped.targetRef, 'PSA.51.3');

    const missing = resolveVerseRef('KJV', 'MAT.17.21', 'BSB');
    assert.equal(missing.mapped, true);
    assert.equal(missing.targetRef, null);
    assert.ok(missing.note && missing.note.length > 0);
  });

  it('detects empty chapters, mojibake encoding errors, and Twi special characters', () => {
    const emptyRes = importBibleChapters('BSB', [{ bookCode: 'PSA', chapter: 117, verses: [] }]);
    assert.equal(emptyRes.ok, false);
    assert.ok(emptyRes.report.emptyChapters.includes('PSA.117'));

    const badEnc = importBibleChapters('BSB', [{ bookCode: 'PSA', chapter: 117, verses: [{ verse: 1, text: 'Bad \uFFFD char' }] }]);
    assert.equal(badEnc.ok, false);
    assert.ok(badEnc.report.issues.some((i) => i.code === 'BAD_ENCODING'));

    const twiReport = validateBibleCorpus('TWI_OPEN', [
      {
        version: 'TWI_OPEN',
        chapterId: 'PSA.23',
        bookCode: 'PSA',
        chapter: 23,
        source: 'imported',
        verses: [{ ref: 'PSA.23.1', verse: 1, text: 'Ɛ Ɔ ɛ ɔ' }],
      },
    ]);
    assert.deepEqual(twiReport.twiCharsDetected.sort(), ['Ɔ', 'Ɛ', 'ɔ', 'ɛ'].sort());
  });

  it('preserves headings, poetry lines, footnotes, and supports reference/word search', () => {
    const ps23 = BUNDLED_CHAPTERS.find((c) => c.chapterId === 'PSA.23');
    assert.ok(ps23);
    assert.equal(ps23.verses[0].heading, 'The LORD Is My Shepherd');
    assert.equal(ps23.verses[0].poetry, true);
    assert.ok(ps23.verses[0].footnotes?.length);

    const byRef = searchBible('PSA.23.1', 'KJV', BUNDLED_CHAPTERS);
    assert.equal(byRef.length, 1);
    assert.equal(byRef[0].displayRef, 'Psalms 23:1');
    assert.equal(byRef[0].availableLocally, true);

    const byWord = searchBible('shepherd', 'KJV', BUNDLED_CHAPTERS);
    assert.ok(byWord.some((r) => r.ref === 'PSA.23.1'));
  });
});
