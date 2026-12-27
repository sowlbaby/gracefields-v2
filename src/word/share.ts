/**
 * W9 share image: the verse, its reference and version, "Gracefields Chapel", on one solid colour.
 * Nothing personal is drawn. The verse text is never shortened.
 */
export type ShareSize = 'status' | 'square' | 'link';

export const SHARE_SIZES: Record<ShareSize, { w: number; h: number; label: string }> = {
  status: { w: 1080, h: 1920, label: 'WhatsApp status' },
  square: { w: 1080, h: 1080, label: 'Square' },
  link: { w: 1200, h: 630, label: 'Link preview' },
};

const NAVY = '#1B2A4E';
const LEMON = '#A6CE39';

/** Breaks text into lines that fit `max` pixels with the given measure. */
export function wrapLines(text: string, max: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function verseImage(text: string, reference: string, size: ShareSize): Promise<Blob | null> {
  const { w, h } = SHARE_SIZES[size];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, h);
  const pad = Math.round(w * 0.09);
  const maxW = w - pad * 2;
  // The largest type that keeps the whole verse on the card.
  let fontSize = Math.round(w * 0.075);
  let lines: string[] = [];
  const lineH = () => Math.round(fontSize * 1.35);
  for (; fontSize > 20; fontSize -= 2) {
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
    lines = wrapLines(`“${text}”`, maxW, (s) => ctx.measureText(s).width);
    if (lines.length * lineH() <= h - pad * 2 - fontSize * 3.5) break;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'top';
  const blockH = lines.length * lineH();
  let y = Math.round((h - blockH - fontSize * 2.5) / 2);
  for (const l of lines) {
    ctx.fillText(l, pad, y);
    y += lineH();
  }
  ctx.fillStyle = LEMON;
  ctx.fillRect(pad, y + fontSize * 0.5, Math.round(w * 0.12), 6);
  ctx.font = `700 ${Math.round(fontSize * 0.7)}px Inter, system-ui, sans-serif`;
  ctx.fillText(reference, pad, y + fontSize);
  ctx.fillStyle = '#C9D3E8';
  ctx.font = `600 ${Math.round(Math.max(22, w * 0.03))}px Inter, system-ui, sans-serif`;
  ctx.fillText('Gracefields Chapel', pad, h - pad);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** Shares through the phone's share sheet where it can take files; otherwise saves the picture. */
export async function shareOrSave(blob: Blob, fileName: string, title: string): Promise<'shared' | 'saved'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch {
      // Cancelled: fall through and save instead.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return 'saved';
}

/** The public page for one day's devotional. Nothing about the person who shares it. */
export function publicDayUrl(date: string): string {
  return `${window.location.origin}${window.location.pathname}#/daily-word/${date}`;
}
