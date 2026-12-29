import { useChurch } from '../../settings/useProcessRules';

// Its own file so the sidebar does not load every Settings panel to show the logo.
/** The church logo, or its short name on the accent colour. */
export function LogoBadge({ size = 40, className = '' }: { size?: number; className?: string }) {
  const church = useChurch();
  // The official logo is a wide wordmark: same height, wider, on a white chip so it reads on navy too.
  if (church.logoWide) return <img src={church.logo!} alt={`${church.name} logo`} height={size} className={`shrink-0 rounded-[12px] bg-white object-contain px-1.5 ${className}`} style={{ height: size, width: 'auto', maxWidth: size * 2.6 }} />;
  if (church.logo) return <img src={church.logo} alt={`${church.name} logo`} width={size} height={size} className={`shrink-0 rounded-[12px] bg-white object-contain ${className}`} style={{ width: size, height: size }} />;
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-[13px] font-extrabold tracking-tight ${className}`} style={{ width: size, height: size, backgroundColor: church.accent, color: church.primary, fontSize: Math.round(size / 3) }}>
      {church.shortName}
    </span>
  );
}
