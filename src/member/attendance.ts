import { MemberAccount } from './accounts';

/**
 * The member's own attendance. Bible study and the main service are separate.
 * Never Active, At risk, Inactive, absentee flags or follow up tasks.
 * SERVER: from the Attendance service for the signed in person only.
 */
export type Mark = 'Present' | 'Absent' | 'Excused';
export interface AttendanceRow {
  date: string;
  service: string;
  part: 'Main service' | 'Bible study' | 'Homecell';
  mark: Mark;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The last 12 Sundays and Wednesdays before today, with a steady sample pattern per person. */
export function historyFor(a: MemberAccount, today: string, checkedInToday: { service: string; part: AttendanceRow['part'] }[] = []): AttendanceRow[] {
  if (a.kind === 'visitor') return checkedInToday.map((c) => ({ date: today, service: c.service, part: c.part, mark: 'Present' as const }));
  const rows: AttendanceRow[] = [];
  const start = new Date(`${today}T12:00:00Z`);
  // Newer members have fewer weeks.
  const weeks = a.membershipNo?.includes('-2026-') ? 6 : 12;
  const back = start.getUTCDay() || 7;
  for (let w = 1; w <= weeks; w++) {
    const sunday = new Date(start);
    sunday.setUTCDate(start.getUTCDate() - back - 7 * (w - 1));
    const h = hash(`${a.userId}${w}`);
    const sundayMark: Mark = h % 9 === 0 ? 'Absent' : h % 13 === 0 ? 'Excused' : 'Present';
    rows.push({ date: iso(sunday), service: 'Sunday Service', part: 'Main service', mark: sundayMark });
    const wed = new Date(sunday);
    wed.setUTCDate(sunday.getUTCDate() + 3);
    if (iso(wed) < today) {
      rows.push({ date: iso(wed), service: 'Midweek Service', part: 'Bible study', mark: h % 3 === 0 ? 'Absent' : 'Present' });
      rows.push({ date: iso(wed), service: 'Midweek Service', part: 'Main service', mark: h % 4 === 0 ? 'Absent' : 'Present' });
    }
  }
  for (const c of checkedInToday) rows.push({ date: today, service: c.service, part: c.part, mark: 'Present' });
  return rows.sort((x, y) => y.date.localeCompare(x.date) || x.part.localeCompare(y.part));
}

/** "9 of the last 12 Sundays." */
export function sundaySummary(rows: AttendanceRow[]): { present: number; of: number; text: string } {
  const sundays = rows.filter((r) => r.service === 'Sunday Service' && r.part === 'Main service').slice(0, 12);
  const present = sundays.filter((r) => r.mark === 'Present').length;
  return { present, of: sundays.length, text: sundays.length ? `${present} of the last ${sundays.length} Sundays` : 'No Sundays yet' };
}

/** Days of one month for the month view, with what happened on each. */
export function monthGrid(rows: AttendanceRow[], year: number, month: number): { date: string | null; marks: Mark[] }[] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: { date: string | null; marks: Mark[] }[] = Array.from({ length: lead }, () => ({ date: null, marks: [] }));
  for (let d = 1; d <= days; d++) {
    const date = iso(new Date(Date.UTC(year, month, d)));
    cells.push({ date, marks: rows.filter((r) => r.date === date).map((r) => r.mark) });
  }
  return cells;
}
