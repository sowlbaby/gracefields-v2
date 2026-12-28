import { ImgHTMLAttributes } from 'react';
import { useLowData } from '../../member/lowData';

export type ArtName = 'welcome' | 'homecell' | 'praying' | 'choir' | 'family' | 'children' | 'usher' | 'visit' | 'bible' | 'calendar' | 'offering' | 'checkin' | 'certificate' | 'camp' | 'chat' | 'church';
export const ART_NAMES: ArtName[] = ['welcome', 'homecell', 'praying', 'choir', 'family', 'children', 'usher', 'visit', 'bible', 'calendar', 'offering', 'checkin', 'certificate', 'camp', 'chat', 'church'];

/** What each drawing shows and where it is meant to be used. Keep in step with docs/pwa-illustrations.md. */
export const ART_INFO: Record<ArtName, { shows: string; use: string }> = {
  welcome: { shows: 'An usher with a sash welcoming a woman at the open church door', use: 'Welcome screen, Home hero before service, visitor first steps' },
  homecell: { shows: 'Six people talking in a Homecell circle, Bible on a low table', use: 'Groups tile, Join a group, Homecell pages' },
  praying: { shows: 'Praying hands, palms together, white cuffs', use: 'Prayer tile, prayer request sent, care pages' },
  choir: { shows: 'Choir singer in a white robe and green stole, singing from a folder', use: 'Choir and music team, rehearsals, ministry tiles' },
  family: { shows: 'Mother, father, daughter and son holding hands', use: 'My family, household requests' },
  children: { shows: "Children's class: teacher at the board, three children on stools", use: "Children's ministry, child check in, teachers" },
  usher: { shows: 'Usher with a green sash showing the way', use: 'My duties, usher hero, desks' },
  visit: { shows: 'Home visit: a visitor holding an elder’s hands on her sofa', use: 'Visits, outreach, pastoral care follow up' },
  bible: { shows: 'Open Bible with a cross and a green ribbon', use: 'Classes, journey, Bible study, devotions' },
  calendar: { shows: 'Desk calendar with one day ticked', use: 'Attendance, empty states for events and services' },
  offering: { shows: 'Navy offering bag with a cross and wooden handles', use: 'Give tile, Ways to give, giving history' },
  checkin: { shows: 'Phone with a check in tick and a QR code', use: 'Check in, success, My card' },
  certificate: { shows: 'Certificate with a cross and a gold seal', use: 'Certificates, class completed, baptism' },
  camp: { shows: 'Camp tent with a green flag', use: 'Events tile, camps and retreats' },
  chat: { shows: 'Two speech bubbles, navy and green', use: 'Chat, announcements, empty inbox' },
  church: { shows: 'Church building with a green cross, arched door and steps', use: 'Services, branches, splash, about the church' },
};

/** Width and height of the large file, so the space is kept while it loads. */
const SIZE: Record<ArtName, [number, number]> = {
  bible: [640, 331], calendar: [640, 496], camp: [640, 533], certificate: [640, 405], chat: [640, 454], checkin: [387, 640], children: [640, 455], choir: [237, 640],
  church: [640, 407], family: [640, 526], visit: [640, 529], homecell: [640, 348], offering: [640, 412], praying: [444, 640], usher: [378, 640], welcome: [615, 640],
};

/** Where the files live: public/illustrations/<name>-320.webp and -640.webp, made from the church's vector set. */
export const artSrc = (name: ArtName, w: 320 | 640 = 320) => `${import.meta.env.BASE_URL}illustrations/${name}-${w}.webp`;

/**
 * One of the 16 Gracefields illustrations. Decorative unless a label is given. Small (default) loads the 320px
 * file only, enough for tiles and rows; large adds the 640px file for sharp screens, for heroes and results.
 * Loads only when it comes into view.
 */
export function Illustration({ name, label, className = '', large = false, ...rest }: { name: ArtName; label?: string; className?: string; large?: boolean } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'>) {
  const [w, h] = SIZE[name];
  // Low data mode: drawings are decoration, so they are left out (a labelled one keeps its words).
  if (useLowData().on) return label ? <span className="sr-only">{label}</span> : null;
  return (
    <img
      src={artSrc(name)}
      srcSet={large ? `${artSrc(name)} 1x, ${artSrc(name, 640)} 2x` : undefined}
      width={w}
      height={h}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`object-contain ${className}`}
      data-art={name}
      {...rest}
    />
  );
}
