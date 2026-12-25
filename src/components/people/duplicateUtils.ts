import { PersonRecord } from '../../data/peopleData';

export interface DuplicateCandidate {
  person: PersonRecord;
  score: number;
  reasons: ('Same phone' | 'Similar name' | 'Same DOB')[];
}

export interface DuplicatePair {
  id: string;
  recordA: PersonRecord;
  recordB: PersonRecord;
  score: number;
  reasons: ('Same phone' | 'Similar name' | 'Same DOB')[];
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('233') && digits.length >= 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ');
}

function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  // Token overlap + simple edit distance proxy
  const ta = na.split(' ');
  const tb = nb.split(' ');
  const sameLast = ta.length > 1 && tb.length > 1 && ta[ta.length - 1] === tb[tb.length - 1];
  const common = ta.filter((t) => tb.includes(t)).length;
  const maxTokens = Math.max(ta.length, tb.length);
  if (common === maxTokens) return 0.95;

  // Levenshtein distance for close spellings (e.g. Agyemang vs Agyemeng)
  const lenA = na.length;
  const lenB = nb.length;
  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    Array<number>(lenB + 1).fill(0),
  );
  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;
  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = na[i - 1] === nb[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  const lev = 1 - dp[lenA][lenB] / Math.max(lenA, lenB);
  return Math.max(lev, sameLast && common >= 1 ? 0.8 : common / maxTokens);
}

export function matchDuplicate(
  input: { fullName: string; phone: string; dob?: string },
  existing: PersonRecord[],
  excludeId?: string,
): DuplicateCandidate[] {
  const normInPhone = normalizePhone(input.phone);
  const normInName = normalizeName(input.fullName);
  const normInDob = (input.dob ?? '').trim().toLowerCase();

  const matches: DuplicateCandidate[] = [];

  for (const p of existing) {
    if (excludeId && p.id === excludeId) continue;
    const reasons: ('Same phone' | 'Similar name' | 'Same DOB')[] = [];
    let score = 0;

    if (normInPhone.length >= 7 && normalizePhone(p.phone) === normInPhone) {
      reasons.push('Same phone');
      score += 50;
    }

    if (normInName.length >= 4) {
      const sim = nameSimilarity(normInName, p.fullName);
      if (sim >= 0.72) {
        reasons.push('Similar name');
        score += sim >= 0.95 ? 40 : 28;
      }
    }

    if (normInDob && p.dob && p.dob.trim().toLowerCase() === normInDob) {
      reasons.push('Same DOB');
      score += 20;
    }

    if (reasons.length > 0 && score >= 28) {
      matches.push({ person: p, score: Math.min(99, score), reasons });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/** Pairs scoring at least `threshold` (Settings > People > Match strength). */
export function detectDuplicatePairs(people: PersonRecord[], threshold = 45): DuplicatePair[] {
  const pairs: DuplicatePair[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i];
      const b = people[j];
      const reasons: ('Same phone' | 'Similar name' | 'Same DOB')[] = [];
      let score = 0;

      if (a.phone && b.phone && normalizePhone(a.phone) === normalizePhone(b.phone)) {
        // Avoid flagging parent/child sharing phone unless names are also similar
        const isChildPair = a.categories.includes('Child') || b.categories.includes('Child');
        if (!isChildPair || nameSimilarity(a.fullName, b.fullName) >= 0.72) {
          reasons.push('Same phone');
          score += 50;
        }
      }

      const sim = nameSimilarity(a.fullName, b.fullName);
      if (sim >= 0.78) {
        reasons.push('Similar name');
        score += sim >= 0.95 ? 40 : 28;
      }

      if (a.dob && b.dob && a.dob.trim().toLowerCase() === b.dob.trim().toLowerCase()) {
        reasons.push('Same DOB');
        score += 20;
      }

      // Require strong match or at least 2 signals (avoid household spouse phone-only collisions)
      if (Math.min(99, score) >= threshold) {
        pairs.push({
          id: `${a.id}__${b.id}`,
          recordA: a,
          recordB: b,
          score: Math.min(99, score),
          reasons,
        });
      }
    }
  }
  return pairs.sort((a, b) => b.score - a.score);
}
