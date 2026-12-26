import { ReactNode } from 'react';
import { Person, Sash, SmallBible, Stole, c } from './parts';

/**
 * The 16 Gracefields drawings. One style: flat solid fills, rounded shapes, no outlines, no gradients.
 * People: welcome, homecell, praying, choir, family, children, usher, visit.
 * Objects: bible, calendar, offering, checkin, certificate, camp, chat, church.
 */
export type ArtName = 'welcome' | 'homecell' | 'praying' | 'choir' | 'family' | 'children' | 'usher' | 'visit' | 'bible' | 'calendar' | 'offering' | 'checkin' | 'certificate' | 'camp' | 'chat' | 'church';

const AMBER_PRINT = { base: c('deep-amber'), dot: c('soft-amber') };
const ROSE_PRINT = { base: c('deep-rose'), dot: c('soft-rose') };
const TEAL_PRINT = { base: c('deep-teal'), dot: c('soft-lemon') };
const PURPLE_PRINT = { base: c('deep-purple'), dot: c('soft-purple') };

const Chair = ({ x, y, d }: { x: number; y: number; d: -1 | 1 }) => (
  <g fill={c('wood')}>
    <rect x={x - 16} y={y - 28} width={32} height={6} rx={3} />
    <rect x={x - d * 16 - 3} y={y - 62} width={6} height={62} rx={3} />
    <rect x={x + d * 12 - 3} y={y - 26} width={5} height={26} rx={2.5} />
  </g>
);

const scenes: Record<ArtName, ReactNode> = {
  welcome: (
    <g>
      {/* Church door with an arch, an usher welcoming a visitor in. */}
      <path d="M22,168 L22,64 C22,30 92,30 92,64 L92,168 Z" fill={c('blue')} />
      <path d="M32,168 L32,68 C32,44 82,44 82,68 L82,168 Z" fill={c('navy')} />
      <rect x={56} y={70} width={2} height={98} fill={c('blue')} />
      <circle cx={51} cy={120} r={3} fill={c('lemon')} />
      <circle cx={63} cy={120} r={3} fill={c('lemon')} />
      <Person x={118} y={170} skin={1} body="shirt" top={c('paper')} bottom={c('navy')} arms={{ l: 6, r: 62 }} over={<Sash />} />
      <Person x={190} y={170} s={0.96} skin={3} body="dress" hair="wrap" print={AMBER_PRINT} wrap={AMBER_PRINT} flip arms={{ l: 10, r: 24 }} />
    </g>
  ),
  homecell: (
    <g>
      {/* A Homecell meeting in a circle, Bible on the low table. */}
      <Person x={80} y={128} s={0.78} skin={4} hair="bun" body="dress" top={c('deep-purple')} sit={1} arms={{ l: -14, r: -24, lenR: 32 }} />
      <Person x={160} y={128} s={0.78} skin={1} hair="grey" body="shirt" top={c('deep-amber')} bottom={c('navy')} sit={-1} flip arms={{ l: -14, r: -24, lenR: 32 }} />
      <rect x={98} y={128} width={44} height={10} rx={5} fill={c('wood')} />
      <rect x={104} y={136} width={6} height={30} rx={3} fill={c('wood')} />
      <rect x={130} y={136} width={6} height={30} rx={3} fill={c('wood')} />
      <SmallBible x={120} y={122} s={0.9} />
      <Person x={36} y={172} skin={2} body="shirt" top={c('deep-teal')} bottom={c('navy')} sit={1} arms={{ l: -16, r: -30, lenR: 32 }} />
      <Person x={204} y={172} skin={3} hair="wrap" wrap={ROSE_PRINT} body="dress" print={ROSE_PRINT} sit={-1} flip arms={{ l: -16, r: -30, lenR: 32 }} />
    </g>
  ),
  praying: (
    <g>
      {/* Praying hands from the front: palms pressed, fingertips together, both thumbs down the middle. */}
      <path d="M78,180 L90,144 L120,144 L120,180 Z" fill={c('deep-rose')} />
      <path d="M162,180 L150,144 L120,144 L120,180 Z" fill={c('deep-rose')} />
      <path d="M120,26 C112,26 106,32 103,42 L86,104 C82,120 86,134 94,146 L120,146 Z" fill={c('skin-3')} />
      <path d="M120,26 C128,26 134,32 137,42 L154,104 C158,120 154,134 146,146 L120,146 Z" fill={c('skin-2')} />
      <g fill={c('skin-1')}>
        <rect x={100} y={52} width={12} height={3} rx={1.5} transform="rotate(-62 106 53)" />
        <rect x={95} y={68} width={12} height={3} rx={1.5} transform="rotate(-66 101 69)" />
        <rect x={128} y={52} width={12} height={3} rx={1.5} transform="rotate(62 134 53)" />
        <rect x={133} y={68} width={12} height={3} rx={1.5} transform="rotate(66 139 69)" />
      </g>
      <rect x={109} y={84} width={11} height={50} rx={5.5} fill={c('skin-4')} />
      <rect x={120} y={84} width={11} height={50} rx={5.5} fill={c('skin-3')} />
      <rect x={86} y={140} width={68} height={10} rx={5} fill={c('paper')} />
      <circle cx={56} cy={66} r={6} fill={c('lemon')} />
      <circle cx={184} cy={52} r={4} fill={c('lemon')} />
      <circle cx={192} cy={96} r={7} fill={c('lemon')} />
    </g>
  ),
  choir: (
    <g>
      {/* A choir singer in a robe and stole, holding her music folder. */}
      <Person x={110} y={174} s={1.08} skin={2} hair="bun" body="robe" top={c('deep-purple')} arms={{ l: -30, r: -30, lenL: 30, lenR: 30 }} over={<Stole />}>
        <rect x={-18} y={-58} width={36} height={24} rx={3} fill={c('navy')} />
        <rect x={-15} y={-55} width={14} height={18} rx={1} fill={c('paper')} />
        <rect x={1} y={-55} width={14} height={18} rx={1} fill={c('paper')} />
      </Person>
      {/* Music notes */}
      <g fill={c('navy')}>
        <circle cx={176} cy={74} r={7} />
        <rect x={181} y={38} width={4} height={36} rx={2} />
        <path d="M185,38 Q198,44 196,58 Q192,48 185,48 Z" />
        <circle cx={196} cy={120} r={6} />
        <rect x={200} y={92} width={3.5} height={28} rx={1.75} />
      </g>
      <circle cx={52} cy={70} r={6} fill={c('lemon')} />
      <circle cx={40} cy={104} r={4} fill={c('lemon')} />
    </g>
  ),
  family: (
    <g>
      {/* Two parents and two children holding hands. */}
      <Person x={58} y={172} skin={1} body="shirt" top={c('deep-teal')} bottom={c('navy')} arms={{ l: 6, r: 26 }} />
      <Person x={98} y={172} s={0.62} kid skin={2} hair="kid" body="dress" top={c('deep-amber')} arms={{ l: 30, r: 30 }} />
      <Person x={142} y={172} s={0.66} kid skin={1} body="shorts" top={c('lemon')} bottom={c('navy')} arms={{ l: 30, r: 30 }} />
      <Person x={184} y={172} skin={3} hair="wrap" wrap={ROSE_PRINT} body="dress" print={ROSE_PRINT} flip arms={{ l: 8, r: 26 }} />
    </g>
  ),
  children: (
    <g>
      {/* A children's class: teacher at the board, two children on small chairs. */}
      <rect x={20} y={22} width={110} height={70} rx={8} fill={c('navy')} />
      <circle cx={46} cy={50} r={10} fill={c('lemon')} />
      <rect x={66} y={42} width={50} height={6} rx={3} fill={c('paper')} />
      <rect x={66} y={56} width={36} height={6} rx={3} fill={c('soft-teal')} />
      <rect x={34} y={72} width={82} height={6} rx={3} fill={c('blue')} />
      <Person x={160} y={172} skin={2} hair="wrap" wrap={TEAL_PRINT} body="dress" print={TEAL_PRINT} flip arms={{ l: 8, r: 70 }} />
      <Chair x={52} y={172} d={-1} />
      <Person x={46} y={150} s={0.6} kid skin={3} hair="kid" body="dress" top={c('deep-amber')} sit={-1} flip arms={{ l: -10, r: 150 }} />
      <Chair x={104} y={172} d={-1} />
      <Person x={98} y={150} s={0.6} kid skin={1} body="shorts" top={c('lemon')} bottom={c('navy')} sit={-1} flip arms={{ l: -10, r: -10 }} />
    </g>
  ),
  usher: (
    <g>
      {/* An usher with sash and badge, showing the way with a programme in hand. */}
      <g fill={c('wood')}>
        <rect x={150} y={88} width={84} height={10} rx={5} />
        <rect x={150} y={88} width={9} height={82} rx={4} />
        <rect x={146} y={130} width={88} height={10} rx={5} />
        <rect x={224} y={130} width={8} height={40} rx={4} />
      </g>
      <Person x={92} y={172} s={1.08} skin={2} hair="bun" body="dress" top={c('navy')} arms={{ l: -18, r: 82, lenL: 30 }} over={<Sash />}>
        <rect x={6} y={-74} width={10} height={12} rx={2} fill={c('paper')} />
        <rect x={-24} y={-60} width={18} height={24} rx={2} fill={c('paper')} />
      </Person>
    </g>
  ),
  visit: (
    <g>
      {/* A home visit: an elder in her chair, a visitor reading with her. */}
      <rect x={94} y={18} width={56} height={48} rx={7} fill={c('blue')} />
      <rect x={100} y={24} width={20} height={16} rx={2} fill={c('soft-blue')} />
      <rect x={124} y={24} width={20} height={16} rx={2} fill={c('soft-blue')} />
      <rect x={100} y={44} width={20} height={16} rx={2} fill={c('soft-blue')} />
      <rect x={124} y={44} width={20} height={16} rx={2} fill={c('soft-blue')} />
      <rect x={28} y={98} width={64} height={74} rx={14} fill={c('deep-teal')} />
      <Person x={56} y={172} skin={1} hair="grey" body="dress" print={PURPLE_PRINT} sit={1} arms={{ l: -6, r: -30, lenR: 32 }} />
      <rect x={104} y={132} width={30} height={6} rx={3} fill={c('wood')} />
      <rect x={116} y={136} width={6} height={36} rx={3} fill={c('wood')} />
      <rect x={110} y={120} width={14} height={12} rx={3} fill={c('paper')} />
      <Chair x={184} y={172} d={-1} />
      <Person x={180} y={150} skin={3} body="shirt" top={c('blue')} bottom={c('navy')} sit={-1} flip arms={{ l: -6, r: -34, lenR: 30 }}>
        <SmallBible x={-28} y={-48} s={0.85} />
      </Person>
    </g>
  ),
  bible: (
    <g>
      {/* An open Bible with a ribbon. */}
      <path d="M30,62 L120,78 L210,62 L210,148 L120,162 L30,148 Z" fill={c('navy')} />
      <path d="M38,52 Q80,44 118,66 L118,152 Q80,132 38,140 Z" fill={c('paper')} />
      <path d="M202,52 Q160,44 122,66 L122,152 Q160,132 202,140 Z" fill={c('paper')} />
      <g fill={c('line')}>
        {[70, 82, 94, 106, 118].map((y) => (
          <rect key={y} x={50} y={y} width={58} height={5} rx={2.5} />
        ))}
        {[70, 82, 94, 106, 118].map((y) => (
          <rect key={y} x={132} y={y} width={58} height={5} rx={2.5} />
        ))}
      </g>
      <path d="M150,58 L162,58 L162,172 L156,164 L150,172 Z" fill={c('deep-rose')} />
    </g>
  ),
  calendar: (
    <g>
      {/* A calendar page with one day marked. */}
      <rect x={52} y={42} width={152} height={130} rx={16} fill={c('blue')} />
      <rect x={44} y={34} width={152} height={130} rx={16} fill={c('paper')} />
      <path d="M44,50 C44,41 51,34 60,34 L180,34 C189,34 196,41 196,50 L196,68 L44,68 Z" fill={c('navy')} />
      <rect x={76} y={22} width={10} height={26} rx={5} fill={c('blue')} />
      <rect x={154} y={22} width={10} height={26} rx={5} fill={c('blue')} />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((k) => (r === 2 && k === 3 ? null : <rect key={`${r}${k}`} x={58 + k * 26} y={80 + r * 20} width={18} height={12} rx={4} fill={c('line')} />)),
      )}
      <rect x={130} y={116} width={30} height={24} rx={7} fill={c('lemon')} />
      <path d="M137,128 L143,134 L154,121" fill="none" stroke={c('navy')} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  ),
  offering: (
    <g>
      {/* A church offering bag with a wooden handle. */}
      <rect x={130} y={58} width={96} height={12} rx={6} fill={c('wood')} />
      <ellipse cx={104} cy={64} rx={44} ry={14} fill={c('lemon')} />
      <path d="M60,64 C60,64 56,146 104,160 C152,146 148,64 148,64 Z" fill={c('deep-rose')} />
      <path d="M66,80 C80,86 128,86 142,80 L141,92 C128,98 80,98 67,92 Z" fill={c('soft-rose')} />
      <ellipse cx={104} cy={64} rx={36} ry={9} fill={c('navy')} />
      <circle cx={104} cy={164} r={8} fill={c('lemon')} />
    </g>
  ),
  checkin: (
    <g>
      {/* A phone showing a check in tick, with the service QR beside it. */}
      <rect x={70} y={16} width={88} height={156} rx={18} fill={c('navy')} />
      <rect x={78} y={30} width={72} height={126} rx={10} fill={c('paper')} />
      <circle cx={114} cy={82} r={24} fill={c('lemon')} />
      <path d="M102,82 L111,91 L127,73" fill="none" stroke={c('navy')} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={92} y={118} width={44} height={7} rx={3.5} fill={c('line')} />
      <rect x={100} y={132} width={28} height={7} rx={3.5} fill={c('line')} />
      <g transform="translate(170 78)">
        <rect width={52} height={52} rx={8} fill={c('paper')} />
        <g fill={c('navy')}>
          <rect x={7} y={7} width={14} height={14} rx={2} />
          <rect x={31} y={7} width={14} height={14} rx={2} />
          <rect x={7} y={31} width={14} height={14} rx={2} />
          <rect x={31} y={31} width={6} height={6} />
          <rect x={39} y={39} width={6} height={6} />
          <rect x={31} y={39} width={4} height={4} />
        </g>
      </g>
    </g>
  ),
  certificate: (
    <g>
      {/* A certificate with a seal and ribbons. */}
      <rect x={32} y={42} width={180} height={124} rx={10} fill={c('soft-blue')} />
      <rect x={24} y={34} width={180} height={124} rx={10} fill={c('paper')} />
      <rect x={34} y={44} width={160} height={104} rx={6} fill="none" stroke={c('blue')} strokeWidth={3} />
      <rect x={64} y={64} width={100} height={8} rx={4} fill={c('navy')} />
      <rect x={52} y={84} width={124} height={6} rx={3} fill={c('line')} />
      <rect x={52} y={98} width={90} height={6} rx={3} fill={c('line')} />
      <path d="M166,128 L158,170 L170,162 L178,172 L182,130 Z" fill={c('blue')} />
      <path d="M186,128 L196,168 L184,162 L180,172 L172,130 Z" fill={c('navy')} />
      <circle cx={176} cy={122} r={20} fill={c('lemon')} />
      <circle cx={176} cy={122} r={11} fill={c('lemon-band')} />
    </g>
  ),
  camp: (
    <g>
      {/* A camp tent with a flag, trees and the ground. */}
      <rect x={0} y={154} width={240} height={26} rx={13} fill={c('soft-lemon')} />
      <g fill={c('deep-teal')}>
        <circle cx={34} cy={96} r={22} />
        <circle cx={206} cy={104} r={18} />
      </g>
      <rect x={31} y={110} width={6} height={48} rx={3} fill={c('wood')} />
      <rect x={203} y={116} width={6} height={42} rx={3} fill={c('wood')} />
      <path d="M120,48 L186,160 L54,160 Z" fill={c('deep-amber')} />
      <path d="M120,48 L186,160 L150,160 Z" fill={c('wood')} />
      <path d="M120,96 L140,160 L100,160 Z" fill={c('navy')} />
      <rect x={118} y={20} width={4} height={32} rx={2} fill={c('navy')} />
      <path d="M122,20 L146,28 L122,36 Z" fill={c('lemon')} />
    </g>
  ),
  chat: (
    <g>
      {/* Two speech bubbles. */}
      <path d="M26,44 C26,33 35,24 46,24 L146,24 C157,24 166,33 166,44 L166,90 C166,101 157,110 146,110 L74,110 L48,132 L52,110 L46,110 C35,110 26,101 26,90 Z" fill={c('navy')} />
      <circle cx={70} cy={67} r={8} fill={c('paper')} />
      <circle cx={96} cy={67} r={8} fill={c('paper')} />
      <circle cx={122} cy={67} r={8} fill={c('paper')} />
      <path d="M90,100 C90,90 98,82 108,82 L196,82 C206,82 214,90 214,100 L214,138 C214,148 206,156 196,156 L192,156 L196,176 L172,156 L108,156 C98,156 90,148 90,138 Z" fill={c('lemon')} />
      <rect x={110} y={106} width={84} height={8} rx={4} fill={c('navy')} />
      <rect x={110} y={124} width={56} height={8} rx={4} fill={c('navy')} />
    </g>
  ),
  church: (
    <g>
      {/* The church building: hall, tower with a cross, arched door and steps. */}
      <rect x={0} y={160} width={240} height={20} rx={10} fill={c('soft-lemon')} />
      <path d="M48,90 L120,50 L192,90 L192,162 L48,162 Z" fill={c('soft-blue')} />
      <path d="M40,94 L120,48 L200,94 L200,104 L120,58 L40,104 Z" fill={c('navy')} />
      <rect x={100} y={26} width={40} height={70} fill={c('soft-blue')} />
      <path d="M96,30 L120,8 L144,30 Z" fill={c('navy')} />
      <rect x={117} y={36} width={6} height={26} rx={2} fill={c('lemon')} />
      <rect x={110} y={43} width={20} height={6} rx={2} fill={c('lemon')} />
      <path d="M104,162 L104,124 C104,110 136,110 136,124 L136,162 Z" fill={c('blue')} />
      {[62, 160].map((x) => (
        <path key={x} d={`M${x},140 L${x},118 C${x},108 ${x + 18},108 ${x + 18},118 L${x + 18},140 Z`} fill={c('blue')} />
      ))}
      <rect x={92} y={160} width={56} height={6} rx={3} fill={c('blue')} />
    </g>
  ),
};

export default function Art({ name }: { name: ArtName }) {
  return <>{scenes[name]}</>;
}
