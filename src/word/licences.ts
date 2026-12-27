import { BibleLicence, BibleVersionId, BlockedVersionCode } from './types';

/**
 * Approved open-licensed Bible versions and their licence obligations.
 * Never add NIV, NKJV, ESV, NLT, AMP or Bible Society of Ghana Twi without
 * written permission or a licensed API agreement.
 */
export const BIBLE_LICENCES: Record<BibleVersionId, BibleLicence> = {
  BSB: {
    version: 'BSB',
    name: 'Berean Standard Bible',
    shortName: 'BSB',
    language: 'English',
    owner: 'Bible Hub / Berean Bible Translation Committee',
    licence: 'Public Domain (CC0 1.0)',
    creditText: 'Berean Standard Bible (BSB), public domain.',
    allowedUses: 'Read, quote, print, offline storage, sharing images, and church audio without restriction.',
    offlineAllowed: true,
    audioAllowed: true,
    mustRemainUnchanged: true,
    officialSourceUrl: 'https://berean.bible/downloads.htm',
    isDefault: true,
  },
  KJV: {
    version: 'KJV',
    name: 'King James Version',
    shortName: 'KJV',
    language: 'English',
    owner: 'Public domain outside the United Kingdom (Crown patent applies in the UK)',
    licence: 'Public Domain (check UK Crown rules)',
    creditText: 'King James Version (KJV).',
    allowedUses: 'Read, quote, print, offline storage, and audio outside the UK; verify Crown permission for UK distribution.',
    offlineAllowed: true,
    audioAllowed: true,
    mustRemainUnchanged: true,
    countryNote: 'Public domain in Ghana and most countries; restricted by royal letters patent inside the United Kingdom.',
    officialSourceUrl: 'https://ebible.org/kjv/',
  },
  TWI_OPEN: {
    version: 'TWI_OPEN',
    name: 'Biblica Open Asante Twi Contemporary Bible',
    shortName: 'Asante Twi (Open)',
    language: 'Asante Twi',
    owner: 'Biblica, Inc.',
    licence: 'Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)',
    creditText: 'Biblica® Open Asante Twi Contemporary Bible™ © 2020 by Biblica, Inc. Used by permission. Licensed under CC BY-SA 4.0.',
    allowedUses: 'Read, share, offline download, and non-altered reuse under CC BY-SA 4.0 with full attribution.',
    offlineAllowed: true,
    audioAllowed: false,
    mustRemainUnchanged: true,
    trademarkRules: 'Retain Biblica® and Contemporary Bible™ marks accurately. Do not alter the text or imply endorsement.',
    officialSourceUrl: 'https://open.bible/bibles/',
  },
};

export const APPROVED_VERSIONS: BibleVersionId[] = ['BSB', 'KJV', 'TWI_OPEN'];

/** Translations that must NOT be copied into our storage without written permission. */
export const BLOCKED_VERSIONS: { code: BlockedVersionCode; label: string; reason: string }[] = [
  { code: 'NIV', label: 'New International Version (NIV)', reason: 'Copyrighted by Biblica; written licence required.' },
  { code: 'NKJV', label: 'New King James Version (NKJV)', reason: 'Copyrighted by Thomas Nelson; written licence required.' },
  { code: 'ESV', label: 'English Standard Version (ESV)', reason: 'Copyrighted by Crossway; written licence or API terms required.' },
  { code: 'NLT', label: 'New Living Translation (NLT)', reason: 'Copyrighted by Tyndale; written licence required.' },
  { code: 'AMP', label: 'Amplified Bible (AMP)', reason: 'Copyrighted by Lockman Foundation; written licence required.' },
  { code: 'BSG', label: 'Bible Society of Ghana Twi', reason: 'Copyrighted by Bible Society of Ghana; written licence required.' },
  { code: 'BSG_TWI', label: 'Bible Society of Ghana Twi', reason: 'Copyrighted by Bible Society of Ghana; written licence required.' },
];

const BLOCKED_SET = new Set<string>(BLOCKED_VERSIONS.map((v) => v.code));

export function isBlockedVersion(code: string): boolean {
  return BLOCKED_SET.has(code.trim().toUpperCase());
}

export function isAllowedVersion(code: string): code is BibleVersionId {
  const norm = code.trim().toUpperCase();
  if (BLOCKED_SET.has(norm)) return false;
  return APPROVED_VERSIONS.includes(norm as BibleVersionId);
}

/** Part 8 check 10: a version can be switched on only with a recorded licence, owner, credit and source, and not past its expiry. */
export function canSwitchOnVersion(code: string, todayIso = new Date().toISOString().slice(0, 10)): boolean {
  if (!isAllowedVersion(code)) return false;
  const l = (BIBLE_LICENCES as Partial<Record<string, BibleLicence>>)[code];
  if (!l || !l.licence.trim() || !l.owner.trim() || !l.creditText.trim() || !l.officialSourceUrl.trim()) return false;
  return !isLicenceExpired(l, todayIso);
}

export function getLicence(version: BibleVersionId): BibleLicence {
  return BIBLE_LICENCES[version];
}

export function isLicenceExpired(licence: BibleLicence, todayIso = new Date().toISOString().slice(0, 10)): boolean {
  if (!licence.expiry) return false;
  return licence.expiry < todayIso;
}

/**
 * Generates an external link so members can read licensed translations (NIV, NKJV,
 * ESV, NLT, AMP, BSG Twi) in another Bible app without copying copyrighted text.
 */
export function externalBibleAppUrl(stdRef: string, versionCode = 'NIV'): string {
  const q = encodeURIComponent(`${stdRef.replace(/\./g, ' ')} ${versionCode}`);
  return `https://www.bible.com/search/bible?q=${q}`;
}
