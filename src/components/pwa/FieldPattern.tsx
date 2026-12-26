/**
 * "Fields of grace": wide curved field rows sweeping across a corner, like planted fields seen from a hill.
 * Only for the page header, hero card, my card, success and splash screens. Never behind body text.
 * Fixed crops, no random shapes.
 */
export type FieldCrop = 'header' | 'hero' | 'card' | 'full';

const CROPS: Record<FieldCrop, { cx: number; cy: number; tilt: number; radii: number[] }> = {
  // Bottom right corner of a wide header.
  header: { cx: 440, cy: 340, tilt: -14, radii: [100, 160, 220, 280] },
  // Right edge of a hero card, behind the drawing.
  hero: { cx: 430, cy: 320, tilt: -10, radii: [60, 110, 160] },
  // Top right of My card.
  card: { cx: 430, cy: -40, tilt: 12, radii: [100, 165, 230, 295] },
  // Lower part of a full screen, kept below the message.
  full: { cx: 200, cy: 410, tilt: -8, radii: [50, 100, 150, 200] },
};

export function FieldPattern({ tone = 'navy', crop = 'header', moving = false, className = '' }: { tone?: 'navy' | 'lemon'; crop?: FieldCrop; moving?: boolean; className?: string }) {
  const c = CROPS[crop];
  const band = tone === 'navy' ? 'var(--color-p-blue)' : 'var(--color-p-lemon-band)';
  // One thin lemon row on navy, set between the second and third bands.
  const thin = tone === 'navy' ? (c.radii[1] + c.radii[2]) / 2 + 6 : null;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 400 300" preserveAspectRatio={crop === 'card' ? 'xMaxYMin slice' : crop === 'full' ? 'xMidYMax slice' : 'xMaxYMax slice'} className={`pointer-events-none absolute inset-0 h-full w-full ${moving ? 'animate-p-fields' : ''} ${className}`} data-field-pattern={crop}>
      <g transform={`rotate(${c.tilt} ${c.cx} ${c.cy})`} fill="none">
        {c.radii.map((r) => (
          <ellipse key={r} cx={c.cx} cy={c.cy} rx={r * 1.45} ry={r} stroke={band} strokeWidth={30} />
        ))}
        {thin && <ellipse cx={c.cx} cy={c.cy} rx={thin * 1.45} ry={thin} stroke="var(--color-p-lemon)" strokeWidth={6} />}
      </g>
    </svg>
  );
}
