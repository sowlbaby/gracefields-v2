export type BibleVersionId = 'BSB' | 'KJV' | 'TWI_OPEN';

export type BlockedVersionCode = 'NIV' | 'NKJV' | 'ESV' | 'NLT' | 'AMP' | 'BSG' | 'BSG_TWI';

export interface BibleLicence {
  version: BibleVersionId;
  name: string;
  shortName: string;
  language: 'English' | 'Asante Twi';
  owner: string;
  licence: string;
  creditText: string;
  allowedUses: string;
  offlineAllowed: boolean;
  audioAllowed: boolean;
  /** Keep source text completely unchanged (no editing, no AI rewriting). */
  mustRemainUnchanged: boolean;
  trademarkRules?: string;
  countryNote?: string;
  /** ISO date string if licensed for a fixed term; undefined = perpetual / open. */
  expiry?: string;
  officialSourceUrl: string;
  isDefault?: boolean;
}

export type Testament = 'OT' | 'NT';

export interface BookDef {
  /** Standard USFM / Paratext 3-letter code, e.g. 'GEN', 'PSA', 'JHN', 'REV'. */
  code: string;
  name: string;
  shortName: string;
  testament: Testament;
  chapters: number;
  order: number;
  /** One-line draft introduction pending formal church approval. */
  introDraft: string;
  introApproved: boolean;
  aliases: string[];
}

export interface BibleFootnote {
  marker: string;
  text: string;
}

export interface BibleVerse {
  /** Standard passage code, e.g. 'PSA.23.1'. */
  ref: string;
  verse: number;
  /** Optional section heading before this verse. */
  heading?: string;
  /** True when the line should render as indented poetry. */
  poetry?: boolean;
  text: string;
  footnotes?: BibleFootnote[];
}

export interface BibleChapter {
  version: BibleVersionId;
  /** Standard chapter code, e.g. 'PSA.23'. */
  chapterId: string;
  bookCode: string;
  chapter: number;
  verses: BibleVerse[];
  /** True when loaded from the complete official file; false for bundled preview text. */
  source: 'bundled' | 'imported';
  importedAt?: string;
}

export interface VerseMapping {
  fromVersion: BibleVersionId;
  fromRef: string;
  toVersion: BibleVersionId;
  /** Null when no equivalent verse exists in target version. */
  toRef: string | null;
  note: string;
}

export interface ImportIssue {
  level: 'error' | 'warning';
  code:
    | 'BLOCKED_VERSION'
    | 'UNKNOWN_BOOK'
    | 'INVALID_CHAPTER'
    | 'EMPTY_CHAPTER'
    | 'MISSING_BOOK'
    | 'MISSING_CHAPTER'
    | 'MISSING_REF'
    | 'BAD_ENCODING'
    | 'TWI_NO_SPECIAL_CHARS';
  message: string;
  ref?: string;
}

export interface ImportReport {
  version: string;
  allowed: boolean;
  booksPresent: number;
  expectedBooks: 66;
  chaptersPresent: number;
  expectedChapters: 1189;
  emptyChapters: string[];
  missingChaptersCount: number;
  sampleMissingChapters: string[];
  twiCharsDetected: string[];
  isCompleteCanon: boolean;
  issues: ImportIssue[];
}

export interface BibleReaderPrefs {
  version: BibleVersionId;
  bilingualTwi: boolean;
  textSize: 'sm' | 'md' | 'lg' | 'xl';
  theme: 'light' | 'dark';
  lineSpacing: 'normal' | 'relaxed';
  lastChapterId: string;
  recentChapterIds: string[];
  downloadedVersions: BibleVersionId[];
}
