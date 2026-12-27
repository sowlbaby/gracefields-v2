import { CANON, TOTAL_BOOKS, TOTAL_CHAPTERS, chapterIdOf, getBook } from './canon';
import { isAllowedVersion, isBlockedVersion } from './licences';
import { BibleChapter, BibleVersionId, ImportIssue, ImportReport } from './types';

const TWI_SPECIAL_CHARS = ['ɛ', 'ɔ', 'Ɛ', 'Ɔ'];

/** Detect Twi special letters present in text. */
export function detectTwiChars(text: string): string[] {
  return TWI_SPECIAL_CHARS.filter((ch) => text.includes(ch));
}

/**
 * Validates a Bible corpus for licensing, 66-book / 1,189-chapter integrity,
 * empty chapters, standard refs, and clean UTF-8 / Twi character encoding.
 */
export function validateBibleCorpus(version: string, chapters: BibleChapter[]): ImportReport {
  const issues: ImportIssue[] = [];
  const normVersion = version.trim().toUpperCase();

  if (isBlockedVersion(normVersion)) {
    issues.push({
      level: 'error',
      code: 'BLOCKED_VERSION',
      message: `${normVersion} is copyrighted and may not be imported without written permission or a licensed service.`,
    });
  } else if (!isAllowedVersion(normVersion)) {
    issues.push({
      level: 'error',
      code: 'BLOCKED_VERSION',
      message: `${normVersion} is not in the approved Bible licence table.`,
    });
  }

  const presentChapterIds = new Set<string>();
  const booksSeen = new Set<string>();
  const emptyChapters: string[] = [];
  let combinedText = '';

  for (const ch of chapters) {
    const book = getBook(ch.bookCode);
    if (!book) {
      issues.push({
        level: 'error',
        code: 'UNKNOWN_BOOK',
        message: `Unknown book code: ${ch.bookCode}`,
        ref: ch.chapterId,
      });
      continue;
    }
    if (!Number.isInteger(ch.chapter) || ch.chapter < 1 || ch.chapter > book.chapters) {
      issues.push({
        level: 'error',
        code: 'INVALID_CHAPTER',
        message: `${book.name} chapter ${ch.chapter} is outside 1–${book.chapters}.`,
        ref: ch.chapterId,
      });
      continue;
    }
    const stdId = chapterIdOf(book.code, ch.chapter);
    presentChapterIds.add(stdId);
    booksSeen.add(book.code);

    if (!ch.verses.length || ch.verses.every((v) => !v.text.trim())) {
      emptyChapters.push(stdId);
      issues.push({
        level: 'error',
        code: 'EMPTY_CHAPTER',
        message: `${book.name} ${ch.chapter} has no verse text.`,
        ref: stdId,
      });
      continue;
    }

    for (const v of ch.verses) {
      if (!v.ref || !v.ref.startsWith(`${stdId}.`)) {
        issues.push({
          level: 'warning',
          code: 'MISSING_REF',
          message: `Verse ${v.verse} in ${stdId} should use standard reference ${stdId}.${v.verse}.`,
          ref: v.ref || stdId,
        });
      }
      if (v.text.includes('\uFFFD')) {
        issues.push({
          level: 'error',
          code: 'BAD_ENCODING',
          message: `Corrupted character (U+FFFD) found in ${v.ref}. Check UTF-8 encoding.`,
          ref: v.ref,
        });
      }
      combinedText += v.text;
    }
  }

  const missingChapters: string[] = [];
  for (const book of CANON) {
    if (!booksSeen.has(book.code)) {
      issues.push({
        level: 'warning',
        code: 'MISSING_BOOK',
        message: `Missing book: ${book.name} (${book.code}).`,
        ref: book.code,
      });
    }
    for (let c = 1; c <= book.chapters; c++) {
      const id = chapterIdOf(book.code, c);
      if (!presentChapterIds.has(id)) missingChapters.push(id);
    }
  }

  const twiCharsDetected = detectTwiChars(combinedText);
  if (normVersion === 'TWI_OPEN' && chapters.length > 0 && twiCharsDetected.length === 0) {
    issues.push({
      level: 'warning',
      code: 'TWI_NO_SPECIAL_CHARS',
      message: 'No Twi special letters (ɛ, ɔ, Ɛ, Ɔ) were detected. Verify UTF-8 encoding before publishing.',
    });
  }

  return {
    version: normVersion,
    allowed: isAllowedVersion(normVersion),
    booksPresent: booksSeen.size,
    expectedBooks: TOTAL_BOOKS,
    chaptersPresent: presentChapterIds.size,
    expectedChapters: TOTAL_CHAPTERS,
    emptyChapters,
    missingChaptersCount: missingChapters.length,
    sampleMissingChapters: missingChapters.slice(0, 12),
    twiCharsDetected,
    isCompleteCanon:
      booksSeen.size === TOTAL_BOOKS &&
      presentChapterIds.size === TOTAL_CHAPTERS &&
      emptyChapters.length === 0 &&
      !issues.some((i) => i.level === 'error'),
    issues,
  };
}

export interface RawChapterInput {
  bookCode: string;
  chapter: number;
  verses: {
    verse: number;
    text: string;
    heading?: string;
    poetry?: boolean;
    footnotes?: { marker: string; text: string }[];
  }[];
}

/**
 * Normalises and imports official Bible chapter records for an approved version.
 * Throws or returns blocked report when a copyrighted/unapproved version is passed.
 */
export function importBibleChapters(
  version: string,
  rawChapters: RawChapterInput[],
  importedAt = new Date().toISOString(),
): { ok: boolean; chapters: BibleChapter[]; report: ImportReport } {
  const normVersion = version.trim().toUpperCase();
  if (!isAllowedVersion(normVersion)) {
    return {
      ok: false,
      chapters: [],
      report: validateBibleCorpus(normVersion, []),
    };
  }

  const normalized: BibleChapter[] = rawChapters.map((rc) => {
    const code = rc.bookCode.trim().toUpperCase();
    const id = chapterIdOf(code, rc.chapter);
    return {
      version: normVersion as BibleVersionId,
      chapterId: id,
      bookCode: code,
      chapter: rc.chapter,
      source: 'imported',
      importedAt,
      verses: rc.verses.map((v) => ({
        ref: `${id}.${v.verse}`,
        verse: v.verse,
        heading: v.heading?.trim() || undefined,
        poetry: v.poetry || undefined,
        text: v.text,
        footnotes: v.footnotes?.length ? v.footnotes : undefined,
      })),
    };
  });

  const report = validateBibleCorpus(normVersion, normalized);
  const hasBlockingError = report.issues.some((i) => i.level === 'error');
  return {
    ok: !hasBlockingError,
    chapters: hasBlockingError ? [] : normalized,
    report,
  };
}
