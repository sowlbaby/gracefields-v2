import { Suspense, lazy } from 'react';
import type { ArtName } from './art/scenes';

export type { ArtName };
export const ART_NAMES: ArtName[] = ['welcome', 'homecell', 'praying', 'choir', 'family', 'children', 'usher', 'visit', 'bible', 'calendar', 'offering', 'checkin', 'certificate', 'camp', 'chat', 'church'];

// The drawings load only when a screen shows one.
const Art = lazy(() => import('./art/scenes'));

/** One of the 16 Gracefields drawings. Decorative unless a label is given. */
export function Illustration({ name, label, className = '' }: { name: ArtName; label?: string; className?: string }) {
  return (
    <svg viewBox="0 0 240 180" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false" className={className} data-art={name}>
      <Suspense fallback={null}>
        <Art name={name} />
      </Suspense>
    </svg>
  );
}
