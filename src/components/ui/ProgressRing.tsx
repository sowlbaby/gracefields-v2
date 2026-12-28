import { ReactNode } from 'react';

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  progressColor?: string;
  label?: string;
  /** Size/weight of the centre percentage. Without it the size follows the space inside the ring, so "100%" never touches it. */
  valueClassName?: string;
  /** Shown in the centre instead of the percentage, e.g. "–" when there is no figure yet. */
  centre?: ReactNode;
}

export function ProgressRing({
  value,
  size = 54,
  strokeWidth = 5.5,
  trackColor = '#E8ECF5',
  progressColor = '#1B2A4E',
  label,
  valueClassName,
  centre,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  // "100%" is about 2.4 times as wide as it is tall; leave a little air inside the ring.
  const inner = size - strokeWidth * 2;
  const fontSize = Math.max(9, Math.min(14, (inner - 6) / 2.4));

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ? `${label}: ${clamped}%` : `${clamped}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span
        className={`absolute flex items-baseline leading-none tabular-nums tracking-tight text-[#1B2A4E] ${valueClassName ?? 'font-bold'}`}
        style={valueClassName ? undefined : { fontSize }}
      >
        {centre ?? (
          <>
            {clamped}
            <span className="text-[0.72em]">%</span>
          </>
        )}
      </span>
    </div>
  );
}
