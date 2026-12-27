import { BibleVersionId, VerseMapping } from './types';

/**
 * Cross-version versification mapping table.
 * Handles cases where Bible versions number verses differently (e.g. Psalm titles
 * counted as verse 1 in some traditions, or disputed/split endings).
 * When no match exists in the target version, return a clear note rather than a wrong verse.
 */
export const VERSE_MAPPINGS: VerseMapping[] = [
  {
    fromVersion: 'KJV',
    fromRef: 'PSA.23.1',
    toVersion: 'TWI_OPEN',
    toRef: 'PSA.23.1',
    note: 'Direct verse alignment.',
  },
  {
    fromVersion: 'KJV',
    fromRef: 'PSA.51.1',
    toVersion: 'TWI_OPEN',
    toRef: 'PSA.51.3',
    note: 'Some Twi/Hebrew editions number the Psalm heading as verses 1–2.',
  },
  {
    fromVersion: 'KJV',
    fromRef: '3JN.1.14',
    toVersion: 'BSB',
    toRef: '3JN.1.14',
    note: '3 John 1:14–15 is combined in some translations.',
  },
  {
    fromVersion: 'KJV',
    fromRef: 'ROM.16.24',
    toVersion: 'BSB',
    toRef: null,
    note: 'Not numbered separately in some modern editions; often shown as a footnote.',
  },
  {
    fromVersion: 'KJV',
    fromRef: 'MAT.17.21',
    toVersion: 'BSB',
    toRef: null,
    note: 'Not present in the main text of some modern editions; check the footnote.',
  },
  {
    fromVersion: 'KJV',
    fromRef: 'ACT.8.37',
    toVersion: 'BSB',
    toRef: null,
    note: 'Not present in the main text of some modern editions; check the footnote.',
  },
];

export interface ResolvedVerseRef {
  targetRef: string | null;
  mapped: boolean;
  note?: string;
}

export function resolveVerseRef(
  fromVersion: BibleVersionId,
  fromRef: string,
  toVersion: BibleVersionId,
): ResolvedVerseRef {
  const normRef = fromRef.trim().toUpperCase();
  if (fromVersion === toVersion) return { targetRef: normRef, mapped: false };

  const direct = VERSE_MAPPINGS.find(
    (m) => m.fromVersion === fromVersion && m.fromRef === normRef && m.toVersion === toVersion,
  );
  if (direct) {
    return { targetRef: direct.toRef, mapped: true, note: direct.note };
  }

  const reverse = VERSE_MAPPINGS.find(
    (m) => m.toVersion === fromVersion && m.toRef === normRef && m.fromVersion === toVersion,
  );
  if (reverse) {
    return { targetRef: reverse.fromRef, mapped: true, note: reverse.note };
  }

  return { targetRef: normRef, mapped: false };
}
