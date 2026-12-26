import { CareRecord } from './types';

/** What a view log line calls the record. Never the content, the category or the person's name. */
const KIND_LABEL: Record<CareRecord['kind'], string> = {
  prayer: 'Prayer request',
  case: 'Care case',
  journal: 'Journal entry',
  safeguarding: 'Safeguarding record',
  welfare: 'Welfare request',
};

/** Browser and system only. SERVER: the server adds the device id; IP is never stored for anonymous requests. */
export function deviceLabel(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
  return `${browser} on ${os}`;
}

/** A view log line: who and when come from the log itself; this gives what (kind and reference) and the device. */
export function viewLine(record: CareRecord, device = deviceLabel()): { what: string; record: string } {
  const ref = 'ref' in record ? record.ref : 'entry';
  return { what: KIND_LABEL[record.kind], record: `${ref} · ${device}` };
}
