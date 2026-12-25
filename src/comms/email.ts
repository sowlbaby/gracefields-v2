/**
 * Email (comms spec M3): a small block editor, one church template, a plain text version and
 * a visible unsubscribe link on general emails. SERVER: render the HTML and send through the
 * email provider; the List-Unsubscribe header gives one click unsubscribe in mail apps.
 */

export type EmailBlockKind = 'heading' | 'text' | 'image' | 'button' | 'divider' | 'document';

export interface EmailBlock {
  id: string;
  kind: EmailBlockKind;
  /** Heading, paragraph, button label, image description or document name. */
  text: string;
  /** Button target, or the image or document file name. */
  url?: string;
}

export const BLOCK_LABEL: Record<EmailBlockKind, string> = { heading: 'Heading', text: 'Text', image: 'Image', button: 'Button', divider: 'Divider', document: 'Document' };

export const CHURCH_TEMPLATE = {
  name: 'Gracefields Chapel',
  address: 'Gracefields Chapel, Ahodwo, Kumasi, Ghana',
  contact: 'office@gracefieldschapel.org · 020 000 0100',
};

/** "Gracefields Chapel", or "Gracefields Chapel, Branch 3" when a branch sends. */
export const fromNameFor = (base: string, branch?: string | null) => (branch && branch !== 'HQ Central' ? `${base}, ${branch}` : base);

const code = (key: string, salt: number) => {
  let h = salt;
  for (let i = 0; i < key.length; i++) h = (h * 33 + key.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().padStart(6, '0').slice(-6);
};
export const unsubscribeLink = (key: string) => `gfc.li/u/${code(key, 7177)}`;

/** The plain text version every email carries, for phones and mail apps that block images. */
export function blocksToText(blocks: EmailBlock[]): string {
  return blocks
    .map((b) => {
      if (b.kind === 'divider') return '----';
      if (b.kind === 'image') return b.text ? `[Image: ${b.text}]` : '';
      if (b.kind === 'button') return b.text ? `${b.text}: ${b.url || 'gracefieldschapel.org'}` : '';
      if (b.kind === 'document') return b.text ? `Document: ${b.text}` : '';
      return b.text;
    })
    .filter((x) => x.trim())
    .join('\n\n');
}

/** Blocks that would show empty or broken. Images need a description so the email reads without them. */
export function blockProblems(blocks: EmailBlock[]): string[] {
  const out: string[] = [];
  if (!blocks.some((b) => (b.kind === 'text' || b.kind === 'heading') && b.text.trim())) out.push('Add a heading or some text.');
  if (blocks.some((b) => b.kind === 'image' && !b.text.trim())) out.push('Describe each image, so the email still reads when images are off.');
  if (blocks.some((b) => b.kind === 'button' && !b.text.trim())) out.push('Give each button a label.');
  return out;
}

const TYPO_DOMAINS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'gracefieldchapel.org': 'gracefieldschapel.org',
  'gracefieldschapel.com': 'gracefieldschapel.org',
};

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e.trim());

/** "Did you mean …?" for common misspellings of mail domains. */
export function misspelling(email: string): string | null {
  const [user, domain] = email.trim().toLowerCase().split('@');
  const fix = domain && TYPO_DOMAINS[domain];
  return fix ? `${user}@${fix}` : null;
}
