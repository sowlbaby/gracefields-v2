import { chapterIdOf, formatRef, parseUserRef } from './canon';
import { getAllChaptersForVersion } from './store';
import { BibleChapter, BibleVersionId } from './types';

export interface BibleSearchResult {
  kind: 'reference' | 'text';
  version: BibleVersionId;
  chapterId: string;
  ref: string;
  displayRef: string;
  snippet: string;
  availableLocally: boolean;
}

/**
 * Search Scripture by standard reference ("PSA.23.1"), human reference ("Psalm 23:1", "John 3"),
 * or words inside loaded chapters.
 */
export function searchBible(
  query: string,
  version: BibleVersionId,
  chaptersOverride?: BibleChapter[],
): BibleSearchResult[] {
  const q = query.trim();
  if (!q) return [];

  const chapters = chaptersOverride ?? getAllChaptersForVersion(version);
  const results: BibleSearchResult[] = [];

  const parsed = parseUserRef(q);
  if (parsed) {
    const chId = chapterIdOf(parsed.bookCode, parsed.chapter);
    const chapter = chapters.find((c) => c.chapterId === chId);
    const verse = parsed.verse ? chapter?.verses.find((v) => v.verse === parsed.verse) : chapter?.verses[0];
    const ref = parsed.verse ? `${chId}.${parsed.verse}` : chId;
    results.push({
      kind: 'reference',
      version,
      chapterId: chId,
      ref,
      displayRef: formatRef(ref),
      snippet: verse ? verse.text : `Open ${formatRef(ref)} (${version} source file not loaded yet for this chapter).`,
      availableLocally: Boolean(chapter),
    });
    return results;
  }

  const needle = q.toLowerCase();
  for (const ch of chapters) {
    for (const v of ch.verses) {
      if (v.text.toLowerCase().includes(needle)) {
        results.push({
          kind: 'text',
          version,
          chapterId: ch.chapterId,
          ref: v.ref,
          displayRef: formatRef(v.ref),
          snippet: v.text,
          availableLocally: true,
        });
        if (results.length >= 40) return results;
      }
    }
  }

  return results;
}
