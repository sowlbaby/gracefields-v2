export const KUMASI_LOCALITIES = [
  'Ahodwo',
  'Nhyiaeso',
  'Asokwa',
  'Santasi',
  'Kwadaso',
  'Bantama',
  'Atonsu',
  'Patasi',
  'Tanoso',
  'Suame',
];

export const HOW_HEARD_OPTIONS = [
  'Invited',
  'Walk-in',
  'Social',
  'Outreach',
  'Radio / TV',
  'Event',
];

export const INVITING_MEMBERS = [
  'Deacon Emmanuel Owusu',
  'Comfort Mensah',
  'Patrick Agyei',
  'Eunice Asamoah',
  'Francis Boateng',
  'Linda Sarpong',
  'Samuel Osei',
  'Beatrice Addo',
  'Yaw Boakye',
  'Abena Osei',
  'Kofi Boateng',
  'Efua Mensah',
];

export const OUTREACH_ASSIGNEE_POOL = [
  { name: 'Kofi Boateng', initials: 'KB', locality: 'Santasi' },
  { name: 'Efua Mensah', initials: 'EM', locality: 'Ahodwo' },
  { name: 'Grace Twum', initials: 'GT', locality: 'Bantama' },
  { name: 'Samuel Osei', initials: 'SO', locality: 'Asokwa' },
];

export interface ServiceQrOption {
  id: string;
  label: string;
  time: string;
  shortCode: string;
  scansToday: number;
}

export const SERVICE_QR_OPTIONS: ServiceQrOption[] = [
  { id: 'sun1', label: '1st Service · Sunday', time: '07:30 GMT', shortCode: 'sun1', scansToday: 18 },
  { id: 'sun2', label: '2nd Service · Sunday', time: '10:00 GMT', shortCode: 'sun2', scansToday: 31 },
  { id: 'mid', label: 'Midweek Teaching', time: 'Wed 18:00', shortCode: 'midw', scansToday: 12 },
  { id: 'youth', label: 'Youth Encounter', time: 'Fri 18:30', shortCode: 'yth1', scansToday: 24 },
];

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function pickOutreachAssignee(locality: string) {
  const exact = OUTREACH_ASSIGNEE_POOL.find(
    (m) => m.locality.toLowerCase() === locality.trim().toLowerCase()
  );
  if (exact) return exact;
  const idx = locality.trim().length % OUTREACH_ASSIGNEE_POOL.length;
  return OUTREACH_ASSIGNEE_POOL[idx];
}

export function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'VS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Generate a deterministic 21x21 pseudo-QR pattern for clean UI display */
export function buildQrMatrix(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = edge || inner;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      // Leave clean center badge slot
      if (r >= 8 && r <= 12 && c >= 8 && c <= 12) continue;

      hash = Math.imul(hash ^ (r * 31 + c * 17), 1103515245) + 12345;
      grid[r][c] = ((hash >>> 16) & 1) === 1;
    }
  }

  return grid;
}

export interface AkwaabaSubmission {
  mode: 'new' | 'returning';
  existingId?: string;
  name: string;
  phone: string;
  whatsapp: string;
  locality: string;
  branch: string;
  howHeard: string;
  invitedBy: string;
  prayerRequest: string;
  assignedTo: string;
  assignedInitials: string;
  nextVisitCount: number;
}
