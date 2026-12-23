import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  label?: string;
}

/** Real, scannable QR code rendered as a single SVG path. */
export function QrCodeSvg({ value, size = 240, className = '', label = 'QR code' }: QrCodeSvgProps) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
      }
    }
    return { path: d, count: n + 4 };
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${count} ${count}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      className={className}
    >
      <rect width={count} height={count} fill="#FFFFFF" />
      <path d={path} fill="#1B2A4E" />
    </svg>
  );
}
