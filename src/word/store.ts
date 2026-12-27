import { useEffect, useState } from 'react';
import { BUNDLED_CHAPTERS } from './sampleBible';
import { canSwitchOnVersion, getLicence } from './licences';
import { BibleChapter, BibleReaderPrefs, BibleVersionId } from './types';

/**
 * Strictly isolated local storage keys for Daily Word.
 * NEVER shared with src/care/journal.ts (pastor care notes),
 * NEVER read by analytics, activity status, absentee lists, or staff screens.
 */
const PREFS_KEY = 'gfc_daily_word_reader_v1';
const CORPUS_KEY = 'gfc_daily_word_corpus_v1';

const DEFAULT_PREFS: BibleReaderPrefs = {
  version: 'KJV',
  bilingualTwi: false,
  textSize: 'md',
  theme: 'light',
  lineSpacing: 'relaxed',
  lastChapterId: 'PSA.23',
  recentChapterIds: ['PSA.23', 'PSA.1', '1CO.13'],
  downloadedVersions: ['KJV'],
};

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

function readImportedChapters(): BibleChapter[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CORPUS_KEY);
    return raw ? (JSON.parse(raw) as BibleChapter[]) : [];
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function getReaderPrefs(): BibleReaderPrefs {
  return readJson<BibleReaderPrefs>(PREFS_KEY, DEFAULT_PREFS);
}

export function saveReaderPrefs(patch: Partial<BibleReaderPrefs>): BibleReaderPrefs {
  // A version without a recorded, current licence is never switched on, whoever asks.
  const { version, ...rest } = patch;
  const safe = version !== undefined && !canSwitchOnVersion(version) ? rest : patch;
  const next = { ...getReaderPrefs(), ...safe };
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  notify();
  return next;
}

export function recordChapterVisit(chapterId: string): void {
  const cur = getReaderPrefs();
  const norm = chapterId.toUpperCase();
  const recentChapterIds = [norm, ...cur.recentChapterIds.filter((id) => id !== norm)].slice(0, 12);
  saveReaderPrefs({ lastChapterId: norm, recentChapterIds });
}

export function toggleOfflineVersion(version: BibleVersionId): BibleReaderPrefs {
  const cur = getReaderPrefs();
  const exists = cur.downloadedVersions.includes(version);
  if (!exists && (!canSwitchOnVersion(version) || !getLicence(version).offlineAllowed)) return cur;
  const downloadedVersions = exists
    ? cur.downloadedVersions.filter((v) => v !== version)
    : [...cur.downloadedVersions, version];
  return saveReaderPrefs({ downloadedVersions });
}

export function getAllChaptersForVersion(version: BibleVersionId): BibleChapter[] {
  const imported = readImportedChapters().filter((c) => c.version === version);
  const map = new Map<string, BibleChapter>();
  for (const ch of BUNDLED_CHAPTERS) {
    if (ch.version === version) map.set(ch.chapterId, ch);
  }
  for (const ch of imported) {
    map.set(ch.chapterId, ch);
  }
  return [...map.values()];
}

export function getChapter(version: BibleVersionId, chapterId: string): BibleChapter | null {
  const norm = chapterId.trim().toUpperCase();
  return getAllChaptersForVersion(version).find((c) => c.chapterId === norm) ?? null;
}

export function saveImportedChapters(chapters: BibleChapter[]): void {
  if (!chapters.length) return;
  const existing = readImportedChapters();
  const key = (c: BibleChapter) => `${c.version}:${c.chapterId}`;
  const map = new Map<string, BibleChapter>();
  for (const c of existing) map.set(key(c), c);
  for (const c of chapters) map.set(key(c), c);
  try {
    window.localStorage.setItem(CORPUS_KEY, JSON.stringify([...map.values()]));
  } catch {
    // ignore storage quota errors on huge files
  }
  notify();
}

export function clearImportedChapters(version?: BibleVersionId): void {
  const kept = version ? readImportedChapters().filter((c) => c.version !== version) : [];
  try {
    window.localStorage.setItem(CORPUS_KEY, JSON.stringify(kept));
  } catch {
    // ignore
  }
  notify();
}

export function useReaderPrefs() {
  const [prefs, setPrefs] = useState<BibleReaderPrefs>(() => getReaderPrefs());
  const [, setTick] = useState(0);

  useEffect(() => {
    const sync = () => {
      setPrefs(getReaderPrefs());
      setTick((t) => t + 1);
    };
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return {
    prefs,
    update: saveReaderPrefs,
    visit: recordChapterVisit,
    toggleOffline: toggleOfflineVersion,
  };
}
