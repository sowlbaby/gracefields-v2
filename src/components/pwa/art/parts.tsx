import { ReactNode, useId } from 'react';

/** Shared parts for every drawing, so heads, hands and colours match. Flat solid fills, no outlines. */
export const c = (name: string) => `var(--color-p-${name})`;

export type Skin = 1 | 2 | 3 | 4;
export type Hair = 'short' | 'wrap' | 'bun' | 'kid' | 'grey' | 'puff';
export type Body = 'shirt' | 'dress' | 'robe' | 'shorts';
export interface Print {
  base: string;
  dot: string;
}

/** A small print fabric made of simple shapes. */
function PrintDef({ id, p }: { id: string; p: Print }) {
  return (
    <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill={p.base} />
      <path d="M6 1 L9 6 L6 11 L3 6 Z" fill={p.dot} />
      <circle cx="0" cy="0" r="1.8" fill={p.dot} />
      <circle cx="12" cy="12" r="1.8" fill={p.dot} />
    </pattern>
  );
}

const rad = (d: number) => (d * Math.PI) / 180;

/** An arm from the shoulder; `out` is degrees away from the body (negative swings across it). */
function Arm({ side, out, len = 38, sleeve, skin, y = -76 }: { side: -1 | 1; out: number; len?: number; sleeve: string; skin: string; y?: number }) {
  const sx = side * 19;
  const a = -side * out; // SVG rotate: positive moves the hand to the left.
  const ex = sx - len * Math.sin(rad(a));
  const ey = y + len * Math.cos(rad(a));
  return (
    <g>
      <rect x={-5} y={0} width={10} height={len} rx={5} fill={sleeve} transform={`translate(${sx} ${y}) rotate(${a})`} />
      <circle cx={ex} cy={ey} r={5.5} fill={skin} />
    </g>
  );
}

export interface PersonProps {
  x: number;
  y: number;
  s?: number;
  skin?: Skin;
  hair?: Hair;
  body?: Body;
  top?: string;
  bottom?: string;
  print?: Print;
  /** The headwrap uses this print or colour. */
  wrap?: string | Print;
  arms?: { l: number; r: number; lenL?: number; lenR?: number };
  sit?: -1 | 1;
  kid?: boolean;
  flip?: boolean;
  children?: ReactNode;
  /** Drawn over the clothes (sash, stole, badge). */
  over?: ReactNode;
}

/** A person with feet at (x, y). Faces have no features: no stock smiles. */
export function Person({ x, y, s = 1, skin = 2, hair = 'short', body = 'shirt', top = c('navy'), bottom = c('navy'), print, wrap, arms = { l: 8, r: 8 }, sit, kid, flip, children, over }: PersonProps) {
  const uid = useId().replace(/:/g, '');
  const sk = c(`skin-${skin}`);
  const fill = print ? `url(#pr-${uid})` : top;
  const wrapFill = typeof wrap === 'object' ? `url(#wr-${uid})` : wrap ?? c('lemon');
  const head = kid ? 1.2 : 1;
  // Seated people sit on a seat 26 high; their upper body drops by 14.
  const lift = sit ? 14 : 0;
  const hem = body === 'dress' ? -22 : body === 'robe' ? -6 : -37;
  const torso =
    body === 'shirt' || body === 'shorts'
      ? `M-15,-82 C-21,-82 -22,-78 -22,-72 L-22,-40 C-22,-38 -21,-37 -19,-37 L19,-37 C21,-37 22,-38 22,-40 L22,-72 C22,-78 21,-82 15,-82 Z`
      : `M-15,-82 C-21,-82 -22,-78 -23,-72 L-${body === 'robe' ? 27 : 28},${hem - 4} C-28,${hem - 1} -26,${hem} -23,${hem} L23,${hem} C26,${hem} 28,${hem - 1} 28,${hem - 4} L23,-72 C22,-78 21,-82 15,-82 Z`;

  const legs = sit ? (
    <g>
      {/* Thighs forward, shins down. A dress covers the thighs. */}
      <rect x={sit > 0 ? -6 : -28} y={-40} width={34} height={13} rx={6} fill={body === 'shirt' ? bottom : fill} />
      <rect x={sit * 24 - 4.5 - sit * 9} y={-30} width={9} height={30} rx={4.5} fill={body === 'shirt' ? bottom : sk} />
      <rect x={sit * 24 - 4.5} y={-30} width={9} height={30} rx={4.5} fill={body === 'shirt' ? bottom : sk} />
      <rect x={sit * 24 - 8} y={-5} width={16} height={6} rx={3} fill={c('hair')} />
    </g>
  ) : body === 'shirt' ? (
    <g>
      <rect x={-14} y={-42} width={13} height={42} rx={5} fill={bottom} />
      <rect x={1} y={-42} width={13} height={42} rx={5} fill={bottom} />
      <rect x={-16} y={-5} width={16} height={6} rx={3} fill={c('hair')} />
      <rect x={0} y={-5} width={16} height={6} rx={3} fill={c('hair')} />
    </g>
  ) : body === 'shorts' ? (
    <g>
      <rect x={-14} y={-42} width={28} height={18} rx={5} fill={bottom} />
      <rect x={-11} y={-28} width={8} height={28} rx={4} fill={sk} />
      <rect x={3} y={-28} width={8} height={28} rx={4} fill={sk} />
      <rect x={-14} y={-5} width={13} height={6} rx={3} fill={c('hair')} />
      <rect x={1} y={-5} width={13} height={6} rx={3} fill={c('hair')} />
    </g>
  ) : (
    <g>
      <rect x={-11} y={hem - 2} width={8} height={-hem + 2} rx={4} fill={sk} />
      <rect x={3} y={hem - 2} width={8} height={-hem + 2} rx={4} fill={sk} />
      <rect x={-14} y={-5} width={13} height={6} rx={3} fill={c('hair')} />
      <rect x={1} y={-5} width={13} height={6} rx={3} fill={c('hair')} />
    </g>
  );

  const hairShape = {
    short: <path d="M-13,-101 C-13,-114 -6,-117 0,-117 C6,-117 13,-114 13,-101 C10,-108 -10,-108 -13,-101 Z" fill={c('hair')} />,
    grey: <path d="M-13,-100 C-13,-114 -6,-117 0,-117 C6,-117 13,-114 13,-100 C10,-108 -10,-108 -13,-100 Z" fill={c('line')} />,
    bun: (
      <g fill={c('hair')}>
        <circle cx={0} cy={-120} r={7} />
        <path d="M-13,-99 C-14,-113 -7,-117 0,-117 C7,-117 14,-113 13,-99 C9,-108 -9,-108 -13,-99 Z" />
      </g>
    ),
    puff: <circle cx={0} cy={-108} r={15} fill={c('hair')} />,
    kid: (
      <g fill={c('hair')}>
        <circle cx={-10} cy={-112} r={6} />
        <circle cx={10} cy={-112} r={6} />
        <path d="M-13,-101 C-13,-114 -6,-116 0,-116 C6,-116 13,-114 13,-101 C10,-107 -10,-107 -13,-101 Z" />
      </g>
    ),
    wrap: (
      <g>
        <path d="M-15,-99 C-18,-114 -9,-125 2,-124 C14,-123 19,-113 15,-99 C8,-106 -8,-106 -15,-99 Z" fill={wrapFill} />
        <ellipse cx={12} cy={-121} rx={8} ry={5} transform="rotate(-25 12 -121)" fill={wrapFill} />
      </g>
    ),
  }[hair];

  return (
    <g transform={`translate(${x} ${y}) scale(${(flip ? -1 : 1) * s} ${s})`}>
      <defs>
        {print && <PrintDef id={`pr-${uid}`} p={print} />}
        {typeof wrap === 'object' && <PrintDef id={`wr-${uid}`} p={wrap} />}
      </defs>
      {legs}
      <g transform={`translate(0 ${lift})`}>
        {hair === 'puff' && hairShape}
        <Arm side={-1} out={arms.l} len={arms.lenL} sleeve={fill} skin={sk} />
        <Arm side={1} out={arms.r} len={arms.lenR} sleeve={fill} skin={sk} />
        <path d={torso} fill={fill} />
        {over}
        <rect x={-5} y={-91} width={10} height={11} rx={3} fill={sk} />
        <g transform={kid ? `translate(0 -101) scale(${head}) translate(0 101)` : undefined}>
          <ellipse cx={0} cy={-101} rx={12.5} ry={14} fill={sk} />
          {hair !== 'puff' && hairShape}
        </g>
        {children}
      </g>
    </g>
  );
}

/** A sash across the chest (ushers), drawn over the clothes. */
export const Sash = ({ colour = c('lemon') }: { colour?: string }) => <path d="M-16,-80 L-8,-80 L20,-44 L12,-40 Z" fill={colour} />;
/** A choir stole: two bands down the front. */
export const Stole = ({ colour = c('lemon') }: { colour?: string }) => (
  <g fill={colour}>
    <rect x={-11} y={-82} width={7} height={58} rx={3} />
    <rect x={4} y={-82} width={7} height={58} rx={3} />
  </g>
);

/** An open book held or placed. */
export const SmallBible = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16,-2 L0,2 L16,-2 L16,8 L0,12 L-16,8 Z" fill={c('navy')} />
    <path d="M-15,-4 Q-7,-6 0,0 L0,9 Q-7,4 -15,6 Z" fill={c('paper')} />
    <path d="M15,-4 Q7,-6 0,0 L0,9 Q7,4 15,6 Z" fill={c('paper')} />
  </g>
);
