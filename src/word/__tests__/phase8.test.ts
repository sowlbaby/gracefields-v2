import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { FEATURE_MAP } from '../../settings/features';
import { isFeatureOn } from '../../settings/resolver';
import { SEED_STATE } from '../../settings/seed';
import { Snapshot } from '../../settings/types';
import { importBibleChapters } from '../importer';
import { BIBLE_LICENCES, canSwitchOnVersion } from '../licences';
import { getWordMgmtState, lookupScriptureText, REFRESH_MS, todayIso, WordMgmtState, withdrawDevotional } from '../management';
import { getWordMe, updateWordMe } from '../me';
import { getChapter, getReaderPrefs, saveImportedChapters, saveReaderPrefs, toggleOfflineVersion } from '../store';
import { devotionalFor, isLiveOn } from '../today';

// A browser storage stand in, so the member's own store can be read and written here.
const mem = new Map<string, string>();
(globalThis as { window?: unknown }).window = {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
};

const files: string[] = [];
const walk = (d: string) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== '__tests__') walk(p); } else if (/\.tsx?$/.test(f)) files.push(p); });
walk('src');
const src = (f: string) => readFileSync(f, 'utf8');

describe('Daily Word Phase 8: Part 8 checks', () => {
  it('Part 8 check 2: scripture is shown letter for letter from the source, in English and Twi', () => {
    // English: the devotional's scripture is the bundled verse, unchanged.
    const ref = 'PSA.23.1';
    const kjv = lookupScriptureText(ref, 'KJV');
    assert.ok(kjv.length > 10);
    const state = getWordMgmtState();
    for (const d of state.devotionals.filter((x) => x.scriptureVersion === 'KJV' && /^[A-Z0-9]+\.\d+\.\d+$/.test(x.scriptureRef))) {
      const source = lookupScriptureText(d.scriptureRef, 'KJV');
      if (source) assert.equal(d.scriptureText, source, d.id);
    }
    // Twi: special letters, spacing and punctuation survive import and reading exactly.
    const twi = 'Awurade ne me hwɛfoɔ; hwee renhia me.  Ɔma meda adidibea frɔmfrɔm so,';
    const res = importBibleChapters('TWI_OPEN', [{ bookCode: 'PSA', chapter: 23, verses: [{ verse: 1, text: twi }, { verse: 2, text: 'Ɔde me kɔ nsuo a ɛyɛ dinn ho.' }] }]);
    assert.equal(res.ok, true);
    saveImportedChapters(res.chapters);
    const back = getChapter('TWI_OPEN', 'PSA.23');
    assert.equal(back?.verses[0].text, twi);
    assert.equal(back?.verses[1].text, 'Ɔde me kɔ nsuo a ɛyɛ dinn ho.');
  });

  it('Part 8 check 9: a withdrawn devotional stops showing, and open pages check within a minute', () => {
    const state = getWordMgmtState();
    const live = state.devotionals.find((d) => d.date && isLiveOn(d, d.date));
    assert.ok(live?.date);
    assert.equal(withdrawDevotional(live, 'Rev. Daniel Mensah', '  ').ok, false);
    const res = withdrawDevotional(live, 'Rev. Daniel Mensah', 'Wrong verse reference');
    assert.ok(res.ok);
    assert.equal(isLiveOn(res.item, live.date), false);
    const after: WordMgmtState = { ...state, devotionals: state.devotionals.map((d) => (d.id === live.id ? res.item : d)) };
    const shown = devotionalFor(after, live.date);
    assert.notEqual(shown?.item.id, live.id);
    assert.equal(withdrawDevotional(res.item, 'x', 'again').ok, false);
    assert.ok(REFRESH_MS <= 60_000);
    assert.match(src('src/word/management.ts'), /setInterval\([\s\S]*REFRESH_MS/);
  });

  it('Part 8 check 10: no version without a recorded, current licence can be switched on', () => {
    for (const code of ['NIV', 'NKJV', 'ESV', 'NLT', 'AMP', 'MSG', '']) assert.equal(canSwitchOnVersion(code), false, code);
    for (const code of ['BSB', 'KJV', 'TWI_OPEN']) assert.equal(canSwitchOnVersion(code), true, code);
    // A licence that has run out cannot be switched on either.
    const twi = BIBLE_LICENCES.TWI_OPEN;
    const was = twi.expiry;
    twi.expiry = '2026-01-01';
    assert.equal(canSwitchOnVersion('TWI_OPEN', '2026-06-01'), false);
    twi.expiry = was;
    // The reader refuses it too, whatever the screen sends.
    saveReaderPrefs({ version: 'KJV' });
    saveReaderPrefs({ version: 'NIV' as never });
    assert.equal(getReaderPrefs().version, 'KJV');
    assert.equal(toggleOfflineVersion('NIV' as never).downloadedVersions.includes('NIV' as never), false);
  });

  it('Part 8 check 12: off for a branch hides Daily Word everywhere there, and keeps members\' own data', () => {
    const state: Snapshot = { ...SEED_STATE, church: { ...SEED_STATE.church, 'feature.dailyWord': true, 'feature.dailyWord.together': true, 'feature.dailyWord.questions': true }, branch: { ...SEED_STATE.branch, 'branch-1': { ...(SEED_STATE.branch['branch-1'] ?? {}), 'feature.dailyWord': false } } };
    for (const id of ['dailyWord', 'dailyWord.together', 'dailyWord.questions']) {
      assert.equal(isFeatureOn(state, id, 'ahodwo'), true, id);
      assert.equal(isFeatureOn(state, id, 'branch-1'), false, id);
    }
    // Every member page, the Home card, the desktop module and the sidebar item follow the switch.
    const tabs = src('src/member/useMemberApp.ts');
    for (const t of ['bible', 'word', 'devotional', 'verse', 'plans', 'journal', 'myverses', 'reminder', 'together', 'ask']) assert.match(tabs, new RegExp(`\\b${t}: 'dailyWord`), t);
    assert.match(src('src/pages/member/HomeTab.tsx'), /tabOn\('word'\) && <Suspense fallback=\{null\}><TodayWordCard/);
    assert.match(src('src/pages/word/WordLayout.tsx'), /<FeatureGate feature="dailyWord">/);
    assert.deepEqual(FEATURE_MAP.dailyWord.navIds, ['daily-word']);
    // Switching off never clears what members wrote. Only the member's own "clear" does.
    updateWordMe('u-test', (m) => ({ ...m, journal: [{ id: 'j1', date: todayIso(), text: 'Kept safe', at: new Date().toISOString() }] as never }));
    assert.equal(getWordMe('u-test').journal.length, 1);
    const clearers = files.filter((f) => /clearWordMe\(/.test(src(f)) && !/word\/me\.ts$/.test(f));
    assert.ok(clearers.every((f) => /pages\/member\//.test(f)), clearers.join(','));
  });

  it('Part 8 check 6: activity status, follow up and analytics never import Daily Word', () => {
    const watched = files.filter((f) => /(activity|followUp|follow-up|assimilation|absent|analytics|leadership|pastor)/i.test(f) && !/\/word\//.test(f));
    assert.ok(watched.length > 3);
    const leaks = watched.filter((f) => /from '[./]*\/word\//.test(src(f)) || /gfc_member_word|gf_word_/.test(src(f)));
    assert.deepEqual(leaks, []);
  });

  it('Part 8 check 14: every check from 1 to 12 has an automated test', () => {
    const tests = readdirSync('src/word/__tests__').map((f) => src(join('src/word/__tests__', f))).join('\n');
    for (let n = 1; n <= 12; n++) assert.match(tests, new RegExp(`it\\('[^']*Part 8 checks? [0-9 and]*\\b${n}\\b`), `check ${n}`);
  });
});
