/**
 * System records behind the Integrations, Security, Privacy and Import pages (ST13).
 * Keys are never stored here: only the last four characters, as the server would return them.
 */

export type IntegrationId = 'mnotify' | 'email' | 'zoom' | 'payments' | 'accounting';

export interface Integration {
  id: IntegrationId;
  name: string;
  purpose: string;
  /** Later releases show on the page but cannot be connected yet. */
  release: 'now' | 'later';
  connected: boolean;
  keyHint?: string;
  lastSync?: string;
  lastTest?: { at: string; ok: boolean; message: string };
}

export interface ConsentVersion {
  n: number;
  text: string;
  at: string;
  by: string;
  reason: string;
}

export type DataRequestKind = 'Copy of my data' | 'Correct my data' | 'Delete my data';
export type DataRequestStatus = 'Open' | 'Done' | 'Refused';

export interface DataRequest {
  id: string;
  person: string;
  branch: string;
  kind: DataRequestKind;
  received: string;
  /** The Data Protection Act gives 21 days to answer. */
  due: string;
  status: DataRequestStatus;
  note?: string;
}

export interface Device {
  id: string;
  user: string;
  device: string;
  place: string;
  lastActive: string;
}

export interface ExportEntry {
  id: string;
  at: string;
  by: string;
  what: string;
  rows: number;
}

export interface SensitiveView {
  id: string;
  at: string;
  by: string;
  what: string;
  record: string;
}

export interface SystemState {
  integrations: Integration[];
  views: SensitiveView[];
  consent: ConsentVersion[];
  requests: DataRequest[];
  devices: Device[];
  exports: ExportEntry[];
}

export const SEED_SYSTEM: SystemState = {
  integrations: [
    { id: 'mnotify', name: 'Mnotify', purpose: 'Sends every SMS: welcome notes, reminders and bulk messages.', release: 'now', connected: true, keyHint: '7Q2C', lastSync: '2026-12-24T08:00:00Z' },
    { id: 'email', name: 'Email service', purpose: 'Sends emails, secure report links and unsubscribe handling.', release: 'now', connected: true, keyHint: 'M4ZP', lastSync: '2026-12-24T08:00:00Z' },
    { id: 'zoom', name: 'Zoom', purpose: 'Meeting links for online services and classes.', release: 'now', connected: true, keyHint: 'A91F', lastSync: '2026-12-23T19:30:00Z' },
    { id: 'payments', name: 'Payment gateway', purpose: 'Online giving and event fees by card and mobile money.', release: 'later', connected: false },
    { id: 'accounting', name: 'Accounting export', purpose: 'Monthly ledgers for the auditors’ accounting package.', release: 'later', connected: false },
  ],
  views: [
    { id: 'sv1', at: '2026-12-23T14:20:00Z', by: 'Rev. Daniel Mensah', what: 'Private prayer request', record: 'Request from a member in Ahodwo (Main)' },
    { id: 'sv2', at: '2026-12-22T09:05:00Z', by: 'Mr. Kwame Adjei', what: 'Tithe summary report', record: 'Named tithe givers, all branches' },
  ],
  consent: [
    {
      n: 1,
      text: 'We use your phone number to send a welcome note and church updates by SMS and WhatsApp. You can opt out at any time.',
      at: '2026-01-05T09:00:00Z',
      by: 'Ms. Esther Addo',
      reason: 'First version, reviewed against the Data Protection Act, 2012 (Act 843).',
    },
  ],
  requests: [
    { id: 'dr1', person: 'Yaw Boakye', branch: 'Branch 2', kind: 'Copy of my data', received: '2026-12-15', due: '2027-01-05', status: 'Open' },
    { id: 'dr2', person: 'Efua Mensah', branch: 'Ahodwo (Main)', kind: 'Correct my data', received: '2026-12-02', due: '2026-12-23', status: 'Open', note: 'Wrong date of birth' },
    { id: 'dr3', person: 'Kojo Antwi', branch: 'Branch 5', kind: 'Delete my data', received: '2026-11-10', due: '2026-12-01', status: 'Done', note: 'Visitor record removed; giving kept for audit.' },
  ],
  devices: [
    { id: 'dv1', user: 'Rev. Kwabena Asante', device: 'Chrome on Windows', place: 'Kumasi', lastActive: '2026-12-24T11:40:00Z' },
    { id: 'dv2', user: 'Rev. Kwabena Asante', device: 'Safari on iPhone', place: 'Kumasi', lastActive: '2026-12-22T18:05:00Z' },
    { id: 'dv3', user: 'Mr. Kwame Adjei', device: 'Chrome on Windows', place: 'Kumasi', lastActive: '2026-12-24T09:12:00Z' },
    { id: 'dv4', user: 'Mrs. Joyce Badu', device: 'Chrome on Android', place: 'Accra', lastActive: '2026-12-20T07:55:00Z' },
  ],
  exports: [
    { id: 'ex1', at: '2026-12-21T10:02:00Z', by: 'Mr. Kwame Adjei', what: 'Finance · Income by category', rows: 7 },
    { id: 'ex2', at: '2026-12-18T15:40:00Z', by: 'Mrs. Joyce Badu', what: 'People · Branch 2 members', rows: 312 },
  ],
};

export const systemOf = (s: { system?: SystemState }): SystemState => ({ ...SEED_SYSTEM, ...s.system });

export const integrationOf = (s: { system?: SystemState }, id: IntegrationId) => systemOf(s).integrations.find((i) => i.id === id)!;

export const currentConsent = (s: { system?: SystemState }) => systemOf(s).consent[0];

/** Keys are long random strings; anything short is a typing mistake. */
export const keyProblem = (key: string) => (key.trim().length < 16 ? 'Paste the full key. It is at least 16 characters.' : /\s/.test(key.trim()) ? 'The key has a space in it.' : null);

/** Password rule from Settings > Security. Returns what is wrong, or null. */
export function passwordProblem(pw: string, minLength: number, needsMix: boolean): string | null {
  if (pw.length < minLength) return `Use at least ${minLength} characters.`;
  if (needsMix && !(/[a-z]/i.test(pw) && /\d/.test(pw))) return 'Use both letters and numbers.';
  return null;
}

/* ---------------- configuration file ---------------- */

export const CONFIG_FORMAT = 'gracefields-settings';

export interface ConfigFile {
  format: typeof CONFIG_FORMAT;
  version: 1;
  exportedAt: string;
  church: Record<string, unknown>;
  branch: Record<string, Record<string, unknown>>;
  open: Record<string, boolean>;
}
