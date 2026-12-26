import { Suspense, lazy } from 'react';
import type { ArtName } from './art/scenes';

export type { ArtName };
export const ART_NAMES: ArtName[] = ['welcome', 'homecell', 'praying', 'choir', 'family', 'children', 'usher', 'visit', 'bible', 'calendar', 'offering', 'checkin', 'certificate', 'camp', 'chat', 'church'];

/** What each drawing shows and where it is meant to be used. Keep in step with docs/pwa-illustrations.md. */
export const ART_INFO: Record<ArtName, { shows: string; use: string }> = {
  welcome: { shows: 'Church door with an arch; an usher welcoming a visitor in', use: 'Welcome screen, Home hero before service, visitor first steps' },
  homecell: { shows: 'Five people in a Homecell circle, Bible on a low table', use: 'Groups tile, Join a group, Homecell pages' },
  praying: { shows: 'Praying hands, palms pressed together', use: 'Prayer tile, prayer request sent, care pages' },
  choir: { shows: 'Choir singer in robe and stole with a music folder, notes', use: 'Choir and music team, rehearsals, ministry tiles' },
  family: { shows: 'Two parents and two children holding hands', use: 'My family, household requests' },
  children: { shows: "Children's class: teacher at the board, two children on small chairs", use: "Children's ministry, child check in, teachers" },
  usher: { shows: 'Usher with sash and badge showing the way, a pew beside', use: 'My duties, usher hero, desks' },
  visit: { shows: 'Home visit: an elder in her chair, a visitor reading with her', use: 'Visits, outreach, pastoral care follow up' },
  bible: { shows: 'Open Bible with a ribbon', use: 'Classes, journey, Bible study, devotions' },
  calendar: { shows: 'Calendar page with one day ticked', use: 'Attendance, empty states for events and services' },
  offering: { shows: 'Church offering bag with a wooden handle', use: 'Give tile, Ways to give, giving history' },
  checkin: { shows: 'Phone with a check in tick, service QR beside it', use: 'Check in, success, My card' },
  certificate: { shows: 'Certificate with a seal and ribbons', use: 'Certificates, class completed, baptism' },
  camp: { shows: 'Camp tent with a flag, trees and ground', use: 'Events tile, camps and retreats' },
  chat: { shows: 'Two speech bubbles', use: 'Chat, announcements, empty inbox' },
  church: { shows: 'Church building: hall, tower with a cross, arched door, steps', use: 'Services, branches, splash, about the church' },
};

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
