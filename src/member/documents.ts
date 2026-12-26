import { MemberAccount } from './accounts';

/**
 * M9: my documents. Statements, certificates, transfer letter and consent forms.
 * They open only after the PIN, and each opening makes a link that stops working after a few minutes.
 * SERVER: documents come from private storage through a signed link with a short life; nothing is cached on the phone.
 */

export type DocKind = 'statement' | 'certificate' | 'transfer' | 'consent';
export interface MemberDoc {
  id: string;
  kind: DocKind;
  title: string;
  detail: string;
}

export const LINK_MINUTES = 10;

/** Sample certificates and letters by person. */
const SAMPLE: Record<string, MemberDoc[]> = {
  'u-agyemang': [{ id: 'cert-encounter', kind: 'certificate', title: 'Encounter certificate', detail: 'Issued 14 Jun 2024' }],
  'u-m-akua': [{ id: 'transfer-b3', kind: 'transfer', title: 'Transfer letter', detail: 'Branch 3 to Ahodwo (Main), 20 Dec 2026' }],
  'u-m-ama': [{ id: 'consent-children', kind: 'consent', title: "Children's church consent", detail: 'Kojo and Esi, signed 4 Jan 2026' }],
};

export function documentsFor(a: MemberAccount, year: string, withGiving: boolean, consents: { at: string; text: string }[]): MemberDoc[] {
  const out: MemberDoc[] = [];
  // Ages 13 to 17 have no giving, so no statement.
  if (withGiving && a.kind === 'member') out.push({ id: `statement-${year}`, kind: 'statement', title: `Giving statement ${year}`, detail: 'January to December' });
  out.push(...(SAMPLE[a.userId] ?? []));
  if (consents.length) out.push({ id: 'consent-app', kind: 'consent', title: 'My app choices', detail: `${consents.length} saved ${consents.length === 1 ? 'choice' : 'choices'}` });
  return out;
}

/** A link for one opening. It expires after LINK_MINUTES. */
export function docLink(doc: MemberDoc, now = Date.now()) {
  const expires = now + LINK_MINUTES * 60_000;
  return { url: `/documents/${doc.id}?expires=${expires}`, expires, valid: (at = Date.now()) => at < expires };
}
