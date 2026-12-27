import { useMemo, useState } from 'react';
import { Bookmark, Copy, Highlighter, NotebookPen, Share2 } from 'lucide-react';
import { Highlight, toggleIn, useWordMe } from '../../word/me';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  ChoiceCard,
  EmptyState,
  Section,
  StatusPill,
} from '../../components/pwa';
import {
  CANON,
  adjacentChapterId,
  chapterIdOf,
  formatRef,
  parseStandardRef,
} from '../../word/canon';
import {
  APPROVED_VERSIONS,
  BLOCKED_VERSIONS,
  externalBibleAppUrl,
  getLicence,
} from '../../word/licences';
import { searchBible } from '../../word/search';
import { getAllChaptersForVersion, getChapter, useReaderPrefs } from '../../word/store';
import { BibleVersionId } from '../../word/types';
import { resolveVerseRef } from '../../word/verseMapping';
import { useMemberAccount } from '../../member/useMemberApp';
import { useSettings } from '../../context/SettingsContext';
import { isFeatureOn } from '../../settings/resolver';
import { ScopeId } from '../../settings/types';

const TEXT_SIZE_CLASS = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-[20px]',
  xl: 'text-[23px]',
};

/** Solid colours with dark text, so highlighted verses stay readable in light and dark reading. */
const HIGHLIGHT_CLASS: Record<Highlight, string> = {
  lemon: 'bg-[#EEF5D6] text-[#1B2A4E]',
  teal: 'bg-[#E1F3F1] text-[#1B2A4E]',
  rose: 'bg-[#FBE7EA] text-[#1B2A4E]',
};

const LINE_HEIGHT_CLASS = {
  normal: 'leading-normal',
  relaxed: 'leading-relaxed',
};

/**
 * Bible Reader (Phase 1 of Daily Word).
 * Reuses approved PWA components, solid colours, and soft teal (#E1F3F1) accents.
 * Only renders when `dailyWord` is enabled in Settings for the member's branch.
 */
export function BibleTab() {
  const { prefs, update, visit, toggleOffline } = useReaderPrefs();
  const account = useMemberAccount();
  const { state } = useSettings();
  const twiEnabled = isFeatureOn(state, 'dailyWord.twi', account.branchId as ScopeId);

  const [chapterId, setChapterId] = useState(prefs.lastChapterId || 'PSA.23');
  const [query, setQuery] = useState('');
  const [showBooks, setShowBooks] = useState(false);
  const [showDisplay, setShowDisplay] = useState(false);
  const [selectedBookCode, setSelectedBookCode] = useState<string | null>(null);
  const [testament, setTestament] = useState<'OT' | 'NT'>('OT');
  // Tap a verse: highlight, note, save, copy, share. All private to this person.
  const { me, update: updateMe } = useWordMe(account.userId);
  const [picked, setPicked] = useState<{ ref: string; text: string } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [verseNote, setVerseNote] = useState('');

  const activeVersion: BibleVersionId =
    prefs.version === 'TWI_OPEN' && !twiEnabled ? 'KJV' : prefs.version;

  const licence = getLicence(activeVersion);
  const twiLicence = getLicence('TWI_OPEN');

  const chapter = useMemo(
    () => getChapter(activeVersion, chapterId),
    [activeVersion, chapterId],
  );
  const twiChapter = useMemo(
    () => (prefs.bilingualTwi && twiEnabled && activeVersion !== 'TWI_OPEN' ? getChapter('TWI_OPEN', chapterId) : null),
    [prefs.bilingualTwi, twiEnabled, activeVersion, chapterId],
  );

  const loadedSet = useMemo(
    () => new Set(getAllChaptersForVersion(activeVersion).map((c) => c.chapterId)),
    [activeVersion],
  );

  const parsed = parseStandardRef(chapterId) ?? parseStandardRef('PSA.23')!;
  const prevId = adjacentChapterId(chapterId, -1);
  const nextId = adjacentChapterId(chapterId, 1);

  const searchResults = useMemo(
    () => (query.trim().length >= 2 ? searchBible(query, activeVersion) : []),
    [query, activeVersion],
  );

  const openChapter = (id: string) => {
    setChapterId(id);
    visit(id);
    setShowBooks(false);
    setSelectedBookCode(null);
    setQuery('');
  };

  const dark = prefs.theme === 'dark';
  const surfaceClass = dark
    ? 'border-[#2B4373] bg-[#0F1B33] text-white'
    : 'border-p-line bg-p-card text-p-text';
  const mutedClass = dark ? 'text-[#B9C6E0]' : 'text-p-quiet';
  const headingClass = dark ? 'text-white' : 'text-p-navy';
  const softTealCard = 'rounded-p-card bg-[#E1F3F1] border border-[#CBE7E4] text-[#1B2A4E]';

  const visibleBooks = CANON.filter((b) => b.testament === testament);
  const inspectingBook = selectedBookCode ? CANON.find((b) => b.code === selectedBookCode) : null;
  const availableVersions = APPROVED_VERSIONS.filter((v) => v !== 'TWI_OPEN' || twiEnabled);

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-6" data-bible-reader>
      {/* Top reader bar */}
      <div className={`${softTealCard} flex items-center justify-between gap-2 p-3`}>
        <button
          type="button"
          onClick={() => setShowBooks(true)}
          className="p-press flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-p-ctl bg-white px-3 text-left"
          data-bible-book-picker
        >
          <BookOpen className="h-5 w-5 shrink-0 text-[#1B2A4E]" aria-hidden="true" />
          <span className="truncate text-p-lead font-bold text-[#1B2A4E]">
            {formatRef(chapterId)}
          </span>
          <span className="shrink-0 rounded-full bg-[#E1F3F1] px-2 py-0.5 text-p-label font-semibold text-[#1B2A4E]">
            {licence.shortName}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowDisplay(true)}
          aria-label="Reading settings"
          className="p-press flex h-11 w-11 shrink-0 items-center justify-center rounded-p-ctl bg-white text-[#1B2A4E]"
          data-bible-settings-btn
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Reference or keyword search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-p-quiet" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search reference (e.g. Psalm 23:1, PSA.121) or words"
          className="min-h-12 w-full rounded-p-ctl border border-p-line bg-p-card pl-11 pr-4 text-p-body text-p-navy placeholder:text-p-quiet focus:border-p-navy focus:outline-none"
          data-bible-search
        />
      </div>

      {query.trim().length >= 2 ? (
        <Section title="Search results">
          {searchResults.length === 0 ? (
            <EmptyState
              title="No matches found"
              detail="Try a reference like Psalm 23:1 or a word from a loaded chapter."
            />
          ) : (
            <ul className="divide-y divide-p-line overflow-hidden rounded-p-card border border-p-line bg-p-card">
              {searchResults.map((r) => (
                <li key={`${r.ref}-${r.kind}`}>
                  <button
                    type="button"
                    onClick={() => openChapter(r.chapterId)}
                    className="p-press flex w-full flex-col gap-1 p-4 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-p-lead font-semibold text-p-navy">{r.displayRef}</span>
                      <StatusPill tone={r.availableLocally ? 'ok' : 'info'}>
                        {r.availableLocally ? r.version : 'Not loaded'}
                      </StatusPill>
                    </div>
                    <p className="line-clamp-2 text-p-body text-p-text">{r.snippet}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : (
        <>
          {/* Recent quick chips */}
          {prefs.recentChapterIds.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {prefs.recentChapterIds.slice(0, 6).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => openChapter(id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-p-label font-semibold ${
                    id === chapterId
                      ? 'border-p-navy bg-p-navy text-white'
                      : 'border-p-line bg-p-card text-p-navy'
                  }`}
                >
                  {formatRef(id)}
                </button>
              ))}
            </div>
          )}

          {/* One-line book intro */}
          <div className={`rounded-p-card border px-4 py-3 ${surfaceClass}`}>
            <p className={`text-p-label font-semibold uppercase tracking-wide ${mutedClass}`}>
              {parsed.book.name} {parsed.book.introApproved ? '' : '· Draft intro'}
            </p>
            <p className="mt-1 text-p-body">{parsed.book.introDraft}</p>
          </div>

          {/* Reading surface */}
          <article className={`rounded-p-card border p-5 ${surfaceClass}`} data-bible-chapter={chapterId}>
            <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-p-line/40 pb-3">
              <div>
                <h2 className={`text-[22px] font-bold ${headingClass}`}>
                  {formatRef(chapterId)}
                </h2>
                <p className={`text-p-label font-medium ${mutedClass}`}>
                  {licence.name} ({licence.shortName})
                  {chapter?.source === 'bundled' ? ' · Offline preview' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleOffline(activeVersion)}
                className={`p-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-p-label font-semibold ${
                  prefs.downloadedVersions.includes(activeVersion)
                    ? 'border-[#1B2A4E] bg-[#E1F3F1] text-[#1B2A4E]'
                    : 'border-p-line bg-white text-[#1B2A4E]'
                }`}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {prefs.downloadedVersions.includes(activeVersion) ? 'Saved offline' : 'Save offline'}
              </button>
            </header>

            {chapter ? (
              <div className={`space-y-3 ${TEXT_SIZE_CLASS[prefs.textSize]} ${LINE_HEIGHT_CLASS[prefs.lineSpacing]}`}>
                {chapter.verses.map((v) => {
                  const twiMap =
                    prefs.bilingualTwi && twiEnabled && activeVersion !== 'TWI_OPEN'
                      ? resolveVerseRef(activeVersion, v.ref, 'TWI_OPEN')
                      : null;
                  const twiVerse =
                    twiMap?.targetRef && twiChapter
                      ? twiChapter.verses.find((tv) => tv.ref === twiMap.targetRef)
                      : null;

                  return (
                    <div key={v.ref} data-verse={v.ref}>
                      {v.heading && (
                        <h3 className={`mb-1.5 mt-4 text-[15px] font-bold uppercase tracking-wide ${headingClass}`}>
                          {v.heading}
                        </h3>
                      )}
                      <p
                        role="button"
                        tabIndex={0}
                        onClick={() => { setPicked({ ref: v.ref, text: v.text }); setNoteText(me.notes[v.ref] ?? ''); setVerseNote(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked({ ref: v.ref, text: v.text }); setNoteText(me.notes[v.ref] ?? ''); setVerseNote(''); } }}
                        className={`cursor-pointer rounded-md px-1 -mx-1 focus-visible:outline-2 focus-visible:outline-p-navy ${v.poetry ? 'pl-4' : ''} ${me.highlights[v.ref] ? HIGHLIGHT_CLASS[me.highlights[v.ref]] : ''}`}
                        data-verse-tap={v.ref}
                        data-highlight={me.highlights[v.ref]}
                      >
                        <sup className={`mr-1.5 font-sans text-[11px] font-bold ${me.highlights[v.ref] ? 'text-[#1B2A4E]' : mutedClass}`}>
                          {v.verse}
                        </sup>
                        <span>{v.text}</span>
                        {me.notes[v.ref] && <NotebookPen className="ml-1 inline h-4 w-4 align-[-2px]" aria-label="Has a note" />}
                      </p>
                      {prefs.bilingualTwi && twiEnabled && activeVersion !== 'TWI_OPEN' && (
                        <div className={`mt-1 rounded-p-ctl px-3 py-2 text-[14px] ${dark ? 'bg-white/10 text-[#DCE6F7]' : 'bg-[#E1F3F1] text-[#1B2A4E]'}`}>
                          {twiVerse ? (
                            <p>{twiVerse.text}</p>
                          ) : twiMap && twiMap.targetRef === null ? (
                            <p className="italic">{twiMap.note}</p>
                          ) : (
                            <p className="text-[13px]">
                              Twi text for {formatRef(v.ref)} is not imported yet. Import the official Biblica Open Asante Twi file in Daily Word Library.
                            </p>
                          )}
                        </div>
                      )}
                      {v.footnotes && v.footnotes.length > 0 && (
                        <p className={`mt-1 pl-4 text-[13px] italic ${mutedClass}`}>
                          {v.footnotes.map((fn) => `${fn.marker}: ${fn.text}`).join(' · ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 py-4">
                <EmptyState
                  art="bible"
                  title={`${formatRef(chapterId)} is not imported for ${licence.shortName} yet`}
                  detail="This reader only displays unaltered text from approved open-licensed source files. Load the official chapter file in Daily Word Library, or jump to a loaded chapter."
                />
                <div className="flex flex-wrap justify-center gap-2">
                  {['PSA.23', 'PSA.1', 'PSA.121', '1CO.13'].map((id) => (
                    <Button
                      key={id}
                      tone="white"
                      block={false}
                      onClick={() => openChapter(id)}
                    >
                      Open {formatRef(id)}
                    </Button>
                  ))}
                </div>
                <a
                  href={externalBibleAppUrl(chapterId, activeVersion === 'TWI_OPEN' ? 'TWI' : activeVersion)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full min-h-12 items-center justify-center gap-2 rounded-p-ctl border border-p-line bg-white px-4 text-p-body font-semibold text-[#1B2A4E]"
                >
                  Open in another Bible app
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            )}

            {/* Required licence & attribution footer */}
            <footer className={`mt-6 border-t border-p-line/40 pt-3 text-[12px] ${mutedClass}`} data-bible-credit>
              <p className="font-semibold">{licence.creditText}</p>
              <p className="mt-1">
                Licence: {licence.licence}. Text kept unchanged.
                {licence.countryNote ? ` ${licence.countryNote}` : ''}
              </p>
              {licence.trademarkRules && <p className="mt-1">{licence.trademarkRules}</p>}
              {prefs.bilingualTwi && twiEnabled && activeVersion !== 'TWI_OPEN' && (
                <p className="mt-1">{twiLicence.creditText}</p>
              )}
            </footer>
          </article>

          {/* Previous / Next chapter navigation */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              tone="white"
              icon={ChevronLeft}
              disabled={!prevId}
              onClick={() => prevId && openChapter(prevId)}
            >
              {prevId ? formatRef(prevId) : 'Start'}
            </Button>
            <Button
              tone="navy"
              disabled={!nextId}
              onClick={() => nextId && openChapter(nextId)}
            >
              <span className="inline-flex items-center gap-1">
                {nextId ? formatRef(nextId) : 'End'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Button>
          </div>

          {/* Open copyrighted translations externally — never copy locally */}
          <div className="rounded-p-card border border-p-line bg-p-card p-4">
            <p className="text-p-label font-semibold text-p-navy">
              Looking for NIV, NKJV, ESV, NLT, AMP or BSG Twi?
            </p>
            <p className="mt-1 text-p-label text-p-quiet">
              Those translations are copyrighted and are never copied into this app without written permission.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {BLOCKED_VERSIONS.slice(0, 6).map((b) => (
                <a
                  key={b.code}
                  href={externalBibleAppUrl(chapterId, b.code)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-p-line bg-white px-3 text-p-label font-semibold text-p-navy"
                >
                  {b.code === 'BSG' ? 'BSG Twi' : b.code}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Book & Chapter Picker Sheet */}
      {showBooks && (
        <BottomSheet
          open={showBooks}
          title={inspectingBook ? inspectingBook.name : 'Choose a book'}
          onClose={() => {
            setShowBooks(false);
            setSelectedBookCode(null);
          }}
        >
          {inspectingBook ? (
            <div className="space-y-4">
              <Button tone="ghost" block={false} icon={ChevronLeft} onClick={() => setSelectedBookCode(null)}>
                All books
              </Button>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: inspectingBook.chapters }, (_, i) => i + 1).map((num) => {
                  const id = chapterIdOf(inspectingBook.code, num);
                  const hasText = loadedSet.has(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => openChapter(id)}
                      className={`p-press min-h-12 rounded-p-ctl border text-p-body font-bold ${
                        hasText
                          ? 'border-[#1B2A4E] bg-[#E1F3F1] text-[#1B2A4E]'
                          : 'border-p-line bg-p-card text-p-quiet'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <p className="text-p-label text-p-quiet">
                Highlighted chapters are available offline right now.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button tone={testament === 'OT' ? 'navy' : 'white'} onClick={() => setTestament('OT')}>
                  Old Testament (39)
                </Button>
                <Button tone={testament === 'NT' ? 'navy' : 'white'} onClick={() => setTestament('NT')}>
                  New Testament (27)
                </Button>
              </div>
              <div className="max-h-[55dvh] divide-y divide-p-line overflow-y-auto rounded-p-card border border-p-line bg-p-card">
                {visibleBooks.map((book) => {
                  const countLoaded = Array.from({ length: book.chapters }, (_, i) =>
                    chapterIdOf(book.code, i + 1),
                  ).filter((id) => loadedSet.has(id)).length;
                  return (
                    <button
                      key={book.code}
                      type="button"
                      onClick={() => setSelectedBookCode(book.code)}
                      className="p-press flex min-h-13 w-full items-center justify-between px-4 text-left"
                    >
                      <span className="text-p-lead font-semibold text-p-navy">{book.name}</span>
                      <span className="text-p-label text-p-quiet">
                        {countLoaded > 0 ? `${countLoaded}/${book.chapters} loaded` : `${book.chapters} ch`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </BottomSheet>
      )}

      <BottomSheet open={!!picked} title={picked ? `${formatRef(picked.ref)} · ${licence.shortName}` : ''} onClose={() => setPicked(null)}>
        {picked && (
          <div className="space-y-4" data-verse-sheet={picked.ref}>
            <p className="text-p-body text-p-text">{picked.text}</p>
            <div>
              <p className="mb-2 flex items-center gap-2 text-p-body font-bold text-p-navy"><Highlighter className="h-5 w-5" aria-hidden="true" />Highlight</p>
              <div className="flex flex-wrap gap-2">
                {(['lemon', 'teal', 'rose'] as Highlight[]).map((h) => (
                  <button key={h} type="button" onClick={() => updateMe((m) => ({ ...m, highlights: { ...m.highlights, [picked.ref]: h } }))} aria-pressed={me.highlights[picked.ref] === h} aria-label={`${h} highlight`} className={`h-11 w-11 rounded-full border-2 ${HIGHLIGHT_CLASS[h]} ${me.highlights[picked.ref] === h ? 'border-p-navy' : 'border-p-line'}`} data-highlight-pick={h} />
                ))}
                {me.highlights[picked.ref] && (
                  <Button tone="ghost" block={false} className="min-h-11 px-2" onClick={() => updateMe((m) => { const { [picked.ref]: _gone, ...rest } = m.highlights; return { ...m, highlights: rest }; })}>Remove</Button>
                )}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 flex items-center gap-2 text-p-body font-bold text-p-navy"><NotebookPen className="h-5 w-5" aria-hidden="true" />My note</span>
              <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={3} className="w-full rounded-p-ctl border border-p-field bg-p-card px-3 py-2 text-p-body text-p-text" data-verse-note />
              <span className="mt-1 block text-p-label font-medium text-p-quiet">Only you can see this.</span>
            </label>
            <Button tone="white" onClick={() => updateMe((m) => {
              const t = noteText.trim();
              const { [picked.ref]: _old, ...rest } = m.notes;
              return { ...m, notes: t ? { ...rest, [picked.ref]: t } : rest };
            })} data-verse-note-save>Save note</Button>
            <div className="grid grid-cols-3 gap-2">
              <Button tone="white" icon={Bookmark} onClick={() => updateMe((m) => ({ ...m, savedVerses: toggleIn(m.savedVerses, picked.ref) }))} aria-pressed={me.savedVerses.includes(picked.ref)} data-verse-save>{me.savedVerses.includes(picked.ref) ? 'Saved' : 'Save'}</Button>
              <Button tone="white" icon={Copy} onClick={async () => { try { await navigator.clipboard.writeText(`"${picked.text}" ${formatRef(picked.ref)} (${licence.shortName})`); setVerseNote('Copied.'); } catch { setVerseNote('Copy is not available here.'); } }} data-verse-copy>Copy</Button>
              <Button tone="white" icon={Share2} onClick={async () => { try { if (navigator.share) await navigator.share({ text: `"${picked.text}" ${formatRef(picked.ref)} (${licence.shortName})` }); } catch { /* Cancelled. */ } }} data-verse-share>Share</Button>
            </div>
            {verseNote && <p className="text-p-label font-medium text-p-quiet" role="status">{verseNote}</p>}
          </div>
        )}
      </BottomSheet>

      {/* Display & Version Settings Sheet */}
      {showDisplay && (
        <BottomSheet open={showDisplay} title="Reading settings" onClose={() => setShowDisplay(false)}>
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-p-label font-bold uppercase tracking-wide text-p-quiet">Bible version</p>
              {availableVersions.map((ver) => {
                const info = getLicence(ver);
                return (
                  <ChoiceCard
                    key={ver}
                    icon={BookOpen}
                    name="bible-version"
                    value={ver}
                    title={info.name}
                    detail={info.licence}
                    checked={activeVersion === ver}
                    onChange={() => update({ version: ver })}
                  />
                );
              })}
            </div>

            {twiEnabled && activeVersion !== 'TWI_OPEN' && (
              <div className="space-y-2">
                <p className="text-p-label font-bold uppercase tracking-wide text-p-quiet">Bilingual</p>
                <ChoiceCard
                  icon={BookOpen}
                  name="bible-bilingual"
                  value="twi"
                  title="English and Asante Twi"
                  detail="Show Twi stacked beneath each English verse"
                  checked={prefs.bilingualTwi}
                  onChange={() => update({ bilingualTwi: !prefs.bilingualTwi })}
                />
              </div>
            )}

            <div className="space-y-2">
              <p className="text-p-label font-bold uppercase tracking-wide text-p-quiet">Text size</p>
              <div className="grid grid-cols-4 gap-2">
                {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                  <Button
                    key={s}
                    tone={prefs.textSize === s ? 'navy' : 'white'}
                    onClick={() => update({ textSize: s })}
                  >
                    {s.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-p-label font-bold uppercase tracking-wide text-p-quiet">Line spacing</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  tone={prefs.lineSpacing === 'normal' ? 'navy' : 'white'}
                  onClick={() => update({ lineSpacing: 'normal' })}
                >
                  Normal
                </Button>
                <Button
                  tone={prefs.lineSpacing === 'relaxed' ? 'navy' : 'white'}
                  onClick={() => update({ lineSpacing: 'relaxed' })}
                >
                  Relaxed
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-p-label font-bold uppercase tracking-wide text-p-quiet">Reading theme</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  tone={prefs.theme === 'light' ? 'navy' : 'white'}
                  onClick={() => update({ theme: 'light' })}
                >
                  Light
                </Button>
                <Button
                  tone={prefs.theme === 'dark' ? 'navy' : 'white'}
                  onClick={() => update({ theme: 'dark' })}
                >
                  Dark
                </Button>
              </div>
            </div>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
