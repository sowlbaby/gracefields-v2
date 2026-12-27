/** Where the comms store is kept in this browser. SERVER: comms tables. */
export const COMMS_KEY = 'gf_comms_v1';

/**
 * The notices a person has read, straight from storage, so the bell can show its count without
 * downloading the whole comms store and its sample data.
 */
export function readNoticeIds(userId: string): string[] {
  try {
    const raw = window.localStorage.getItem(COMMS_KEY);
    return raw ? ((JSON.parse(raw) as { read?: Record<string, string[]> }).read?.[userId] ?? []) : [];
  } catch {
    return [];
  }
}
