import { BookDef } from './types';

const b = (
  order: number,
  code: string,
  name: string,
  shortName: string,
  testament: 'OT' | 'NT',
  chapters: number,
  introDraft: string,
  aliases: string[] = [],
): BookDef => ({
  order,
  code,
  name,
  shortName,
  testament,
  chapters,
  introDraft,
  introApproved: false,
  aliases,
});

/**
 * Full 66-book Protestant canon with exact chapter counts (total: 1,189 chapters).
 * One-line introductions are marked introApproved: false until formally reviewed
 * and approved by church leadership.
 */
export const CANON: BookDef[] = [
  // Old Testament (39 books, 929 chapters)
  b(1, 'GEN', 'Genesis', 'Gen', 'OT', 50, 'Beginnings of creation, humanity, and God’s covenant family.', ['gen', 'ge', 'gn']),
  b(2, 'EXO', 'Exodus', 'Exod', 'OT', 40, 'God rescues Israel from Egypt and makes His covenant at Sinai.', ['exo', 'ex', 'exod']),
  b(3, 'LEV', 'Leviticus', 'Lev', 'OT', 27, 'Worship, sacrifice, and living as a holy people before God.', ['lev', 'le', 'lv']),
  b(4, 'NUM', 'Numbers', 'Num', 'OT', 36, 'Israel’s wilderness journey toward the promised land.', ['num', 'nu', 'nm']),
  b(5, 'DEU', 'Deuteronomy', 'Deut', 'OT', 34, 'Moses’ final sermons calling Israel to love and obey God.', ['deu', 'deut', 'dt']),
  b(6, 'JOS', 'Joshua', 'Josh', 'OT', 24, 'Israel enters and settles the promised land under Joshua.', ['jos', 'josh']),
  b(7, 'JDG', 'Judges', 'Judg', 'OT', 21, 'Cycles of rebellion, rescue, and God’s persistent mercy.', ['jdg', 'judg', 'jg']),
  b(8, 'RUT', 'Ruth', 'Ruth', 'OT', 4, 'Loyal love and quiet redemption in the lineage of David.', ['rut', 'rth']),
  b(9, '1SA', '1 Samuel', '1 Sam', 'OT', 31, 'Transition from judges to kings: Samuel, Saul, and young David.', ['1sam', '1 sam', '1 sa', 'i samuel']),
  b(10, '2SA', '2 Samuel', '2 Sam', 'OT', 24, 'King David’s reign, God’s eternal promise, and human frailty.', ['2sam', '2 sam', '2 sa', 'ii samuel']),
  b(11, '1KI', '1 Kings', '1 Kgs', 'OT', 22, 'Solomon’s temple, the divided kingdom, and Elijah’s witness.', ['1kgs', '1 kgs', '1 kings', '1 ki']),
  b(12, '2KI', '2 Kings', '2 Kgs', 'OT', 25, 'Prophets and kings through exile in Assyria and Babylon.', ['2kgs', '2 kgs', '2 kings', '2 ki']),
  b(13, '1CH', '1 Chronicles', '1 Chr', 'OT', 29, 'Israel’s story retold around worship, lineage, and David’s reign.', ['1chr', '1 chr', '1 chron', '1 ch']),
  b(14, '2CH', '2 Chronicles', '2 Chr', 'OT', 36, 'The temple, Judah’s kings, prayer, and restoration hope.', ['2chr', '2 chr', '2 chron', '2 ch']),
  b(15, 'EZR', 'Ezra', 'Ezra', 'OT', 10, 'Return from exile to rebuild the temple and renew God’s law.', ['ezr']),
  b(16, 'NEH', 'Nehemiah', 'Neh', 'OT', 13, 'Rebuilding Jerusalem’s walls and restoring faithful community.', ['neh', 'ne']),
  b(17, 'EST', 'Esther', 'Esth', 'OT', 10, 'God’s hidden providence preserving His people through courage.', ['est', 'esth']),
  b(18, 'JOB', 'Job', 'Job', 'OT', 42, 'Honest lament, suffering, and trusting the wisdom of God.', ['job', 'jb']),
  b(19, 'PSA', 'Psalms', 'Ps', 'OT', 150, 'God’s prayer and songbook for praise, grief, trust, and hope.', ['ps', 'psa', 'psalm', 'psalms']),
  b(20, 'PRO', 'Proverbs', 'Prov', 'OT', 31, 'Practical wisdom for everyday life rooted in reverence for God.', ['pr', 'pro', 'prov', 'proverb']),
  b(21, 'ECC', 'Ecclesiastes', 'Eccl', 'OT', 12, 'Searching for lasting meaning under the sun and fearing God.', ['ecc', 'eccl', 'qoh']),
  b(22, 'SNG', 'Song of Solomon', 'Song', 'OT', 8, 'Poetry celebrating faithful love and delight.', ['song', 'sos', 'sng', 'song of songs']),
  b(23, 'ISA', 'Isaiah', 'Isa', 'OT', 66, 'Judgement, comfort, and the promised Servant-King who brings peace.', ['isa', 'is']),
  b(24, 'JER', 'Jeremiah', 'Jer', 'OT', 52, 'A weeping prophet announcing judgement and a new covenant.', ['jer', 'je']),
  b(25, 'LAM', 'Lamentations', 'Lam', 'OT', 5, 'Grief over Jerusalem holding fast to God’s morning mercies.', ['lam', 'la']),
  b(26, 'EZK', 'Ezekiel', 'Ezek', 'OT', 48, 'Visions of God’s glory, renewal of hearts, and restored worship.', ['ezk', 'ezek', 'eze']),
  b(27, 'DAN', 'Daniel', 'Dan', 'OT', 12, 'Faithfulness in exile and visions of God’s unshakeable kingdom.', ['dan', 'da', 'dn']),
  b(28, 'HOS', 'Hosea', 'Hos', 'OT', 14, 'Steadfast covenant love pursuing an unfaithful people.', ['hos', 'ho']),
  b(29, 'JOL', 'Joel', 'Joel', 'OT', 3, 'A call to return to God and the promise of His poured-out Spirit.', ['jol', 'jl']),
  b(30, 'AMO', 'Amos', 'Amos', 'OT', 9, 'God’s demand for justice, mercy, and sincere worship.', ['amo', 'am']),
  b(31, 'OBA', 'Obadiah', 'Obad', 'OT', 1, 'Pride humbled and the triumph of God’s kingdom.', ['oba', 'obad', 'ob']),
  b(32, 'JON', 'Jonah', 'Jonah', 'OT', 4, 'God’s wide compassion reaching far beyond Israel’s borders.', ['jon', 'jonah']),
  b(33, 'MIC', 'Micah', 'Mic', 'OT', 7, 'Act justly, love mercy, walk humbly — and hope in Bethlehem’s ruler.', ['mic', 'mi']),
  b(34, 'NAM', 'Nahum', 'Nah', 'OT', 3, 'Comfort for the oppressed as God judges cruelty.', ['nam', 'nah', 'na']),
  b(35, 'HAB', 'Habakkuk', 'Hab', 'OT', 3, 'Wrestling with injustice and learning to live by faith and joy.', ['hab', 'hb']),
  b(36, 'ZEP', 'Zephaniah', 'Zeph', 'OT', 3, 'Purifying judgement ending in God rejoicing over His people.', ['zep', 'zeph']),
  b(37, 'HAG', 'Haggai', 'Hag', 'OT', 2, 'Encouragement to put God’s house first and trust His presence.', ['hag', 'hg']),
  b(38, 'ZEC', 'Zechariah', 'Zech', 'OT', 14, 'Visions of renewal and a humble king riding in peace.', ['zec', 'zech']),
  b(39, 'MAL', 'Malachi', 'Mal', 'OT', 4, 'Faithful worship and the promise of a messenger preparing the way.', ['mal', 'ml']),

  // New Testament (27 books, 260 chapters)
  b(40, 'MAT', 'Matthew', 'Matt', 'NT', 28, 'Jesus the promised King, teacher of the Kingdom, risen for all nations.', ['mat', 'matt', 'mt']),
  b(41, 'MRK', 'Mark', 'Mark', 'NT', 16, 'Fast-moving account of Jesus the suffering Servant and Son of God.', ['mrk', 'mark', 'mk']),
  b(42, 'LUK', 'Luke', 'Luke', 'NT', 24, 'Orderly story of Jesus’ mercy for the poor, lost, and outsider.', ['luk', 'luke', 'lk']),
  b(43, 'JHN', 'John', 'John', 'NT', 21, 'Signs and words of Jesus so readers believe and have life in Him.', ['jhn', 'john', 'jn']),
  b(44, 'ACT', 'Acts', 'Acts', 'NT', 28, 'The risen Christ building His church through the Holy Spirit.', ['act', 'acts', 'ac']),
  b(45, 'ROM', 'Romans', 'Rom', 'NT', 16, 'Paul’s clear explanation of the gospel, grace, and new life in Christ.', ['rom', 'ro', 'rm']),
  b(46, '1CO', '1 Corinthians', '1 Cor', 'NT', 16, 'Calling a divided church back to the cross, love, and resurrection.', ['1co', '1 cor', '1cor', '1 corinthians']),
  b(47, '2CO', '2 Corinthians', '2 Cor', 'NT', 13, 'Comfort in suffering and God’s strength made perfect in weakness.', ['2co', '2 cor', '2cor', '2 corinthians']),
  b(48, 'GAL', 'Galatians', 'Gal', 'NT', 6, 'Freedom in Christ by grace through faith, bearing the Spirit’s fruit.', ['gal', 'ga']),
  b(49, 'EPH', 'Ephesians', 'Eph', 'NT', 6, 'One new family in Christ, rooted in grace and walking in love.', ['eph', 'ep']),
  b(50, 'PHP', 'Philippians', 'Phil', 'NT', 4, 'Joy, humility, and steady peace in Christ even from prison.', ['php', 'phil', 'ph']),
  b(51, 'COL', 'Colossians', 'Col', 'NT', 4, 'Christ is supreme over all things and lives in His people.', ['col', 'co']),
  b(52, '1TH', '1 Thessalonians', '1 Thess', 'NT', 5, 'Encouragement in faith, holy living, and hope in Christ’s return.', ['1th', '1 thess', '1thess', '1 thessalonians']),
  b(53, '2TH', '2 Thessalonians', '2 Thess', 'NT', 3, 'Steadfastness and steady work while waiting for the Lord.', ['2th', '2 thess', '2thess', '2 thessalonians']),
  b(54, '1TI', '1 Timothy', '1 Tim', 'NT', 6, 'Guidance for healthy church leadership, prayer, and sound teaching.', ['1ti', '1 tim', '1tim', '1 timothy']),
  b(55, '2TI', '2 Timothy', '2 Tim', 'NT', 4, 'Paul’s final charge to guard the gospel and endure with courage.', ['2ti', '2 tim', '2tim', '2 timothy']),
  b(56, 'TIT', 'Titus', 'Titus', 'NT', 3, 'Sound teaching matched with good works across every generation.', ['tit', 'titus']),
  b(57, 'PHM', 'Philemon', 'Phlm', 'NT', 1, 'Reconciliation and brotherhood in Christ.', ['phm', 'phlm', 'philemon']),
  b(58, 'HEB', 'Hebrews', 'Heb', 'NT', 13, 'Jesus is better — our faithful high priest calling us to persevere.', ['heb', 'he']),
  b(59, 'JAS', 'James', 'Jas', 'NT', 5, 'Living faith shown through wise speech, patience, and care.', ['jas', 'james', 'jm']),
  b(60, '1PE', '1 Peter', '1 Pet', 'NT', 5, 'Living hope and gracious witness when facing trials.', ['1pe', '1 pet', '1pet', '1 peter']),
  b(61, '2PE', '2 Peter', '2 Pet', 'NT', 3, 'Growing in grace, standing firm in truth, waiting for God’s promise.', ['2pe', '2 pet', '2pet', '2 peter']),
  b(62, '1JN', '1 John', '1 John', 'NT', 5, 'Assurance of eternal life through truth, obedience, and love.', ['1jn', '1 john', '1john']),
  b(63, '2JN', '2 John', '2 John', 'NT', 1, 'Walking in truth and love while guarding the gospel.', ['2jn', '2 john', '2john']),
  b(64, '3JN', '3 John', '3 John', 'NT', 1, 'Hospitality and supporting those who share the truth.', ['3jn', '3 john', '3john']),
  b(65, 'JUD', 'Jude', 'Jude', 'NT', 1, 'Holding fast to the faith while kept secure by God.', ['jud', 'jude']),
  b(66, 'REV', 'Revelation', 'Rev', 'NT', 22, 'Christ reigns victorious and makes all things new.', ['rev', 're', 'revelations']),
];

export const TOTAL_BOOKS = 66;
export const TOTAL_CHAPTERS = 1189;

export const BOOK_MAP: Record<string, BookDef> = Object.fromEntries(CANON.map((book) => [book.code, book]));

export function getBook(code: string): BookDef | undefined {
  return BOOK_MAP[code.trim().toUpperCase()];
}

export function chapterIdOf(bookCode: string, chapter: number): string {
  return `${bookCode.trim().toUpperCase()}.${chapter}`;
}

export function verseRefOf(bookCode: string, chapter: number, verse: number): string {
  return `${bookCode.trim().toUpperCase()}.${chapter}.${verse}`;
}

export function parseStandardRef(ref: string): { bookCode: string; chapter: number; verse?: number; book: BookDef } | null {
  const parts = ref.trim().toUpperCase().split('.');
  if (parts.length < 2 || parts.length > 3) return null;
  const book = BOOK_MAP[parts[0]];
  const chapter = Number(parts[1]);
  const verse = parts[2] !== undefined ? Number(parts[2]) : undefined;
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return null;
  if (verse !== undefined && (!Number.isInteger(verse) || verse < 1)) return null;
  return { bookCode: book.code, chapter, verse, book };
}

/** Matches either standard codes ("JHN.3.16") or human references ("John 3:16", "Ps 23", "1 Cor 13:4"). */
export function parseUserRef(input: string): { bookCode: string; chapter: number; verse?: number; book: BookDef } | null {
  const raw = input.trim();
  if (!raw) return null;
  const std = parseStandardRef(raw);
  if (std) return std;

  const match = raw.match(/^([1-3]?\s*[a-zA-Z][a-zA-Z\s]*?)\s+(\d+)(?:[:.](\d+))?$/);
  if (!match) return null;
  const nameKey = match[1].trim().toLowerCase().replace(/\s+/g, ' ');
  const nameNoSpace = nameKey.replace(/\s+/g, '');
  const chapter = Number(match[2]);
  const verse = match[3] ? Number(match[3]) : undefined;

  const book = CANON.find(
    (item) =>
      item.name.toLowerCase() === nameKey ||
      item.shortName.toLowerCase() === nameKey ||
      item.code.toLowerCase() === nameNoSpace ||
      item.aliases.includes(nameKey) ||
      item.aliases.includes(nameNoSpace),
  );
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  return { bookCode: book.code, chapter, verse, book };
}

export function formatRef(stdRef: string): string {
  const parsed = parseStandardRef(stdRef);
  if (!parsed) return stdRef;
  return parsed.verse ? `${parsed.book.name} ${parsed.chapter}:${parsed.verse}` : `${parsed.book.name} ${parsed.chapter}`;
}

export function adjacentChapterId(currentChapterId: string, delta: -1 | 1): string | null {
  const parsed = parseStandardRef(currentChapterId);
  if (!parsed) return null;
  const nextCh = parsed.chapter + delta;
  if (nextCh >= 1 && nextCh <= parsed.book.chapters) {
    return chapterIdOf(parsed.bookCode, nextCh);
  }
  const idx = CANON.findIndex((b) => b.code === parsed.bookCode);
  const nextBook = CANON[idx + delta];
  if (!nextBook) return null;
  return chapterIdOf(nextBook.code, delta === 1 ? 1 : nextBook.chapters);
}
