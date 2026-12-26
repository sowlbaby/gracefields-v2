import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../pwa';

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Reads the church's check in code: /check-in/<service>?t=<code>, as printed on the screen at church. */
export function linkFromCode(raw: string): string | null {
  const m = raw.match(/check-in\/([^/?#\s]+)(?:\?[^#\s]*?\bt=([^&#\s]+))?/);
  if (!m) return null;
  return `/mobile/member?tab=checkin&s=${encodeURIComponent(decodeURIComponent(m[1]))}${m[2] ? `&t=${encodeURIComponent(decodeURIComponent(m[2]))}` : ''}`;
}

/**
 * Scan QR: uses the phone camera where the browser can read codes. Elsewhere it explains how to use the
 * phone's own camera app, which opens the same link. The camera picture is never saved or sent.
 */
export function ScanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState('');
  const canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    if (!open || !canScan) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    setProblem('');
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Ctor({ formats: ['qr_code'] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        const look = async () => {
          if (stopped || !video.current) return;
          const found = await detector.detect(video.current).catch(() => []);
          const to = found.map((f) => linkFromCode(f.rawValue)).find(Boolean);
          if (to) {
            onClose();
            navigate(to);
            return;
          }
          if (found.length) setProblem('That is not a Gracefields check in code.');
          timer = window.setTimeout(look, 300);
        };
        void look();
      })
      .catch(() => setProblem('We could not open the camera. Allow the camera, or use your phone camera app.'));
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, canScan, navigate, onClose]);

  return (
    <BottomSheet open={open} title="Scan QR" onClose={onClose}>
      {canScan ? (
        <div className="space-y-3" data-scan="camera">
          <div className="relative overflow-hidden rounded-p-card bg-p-navy">
            <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Camera view" />
            <span className="pointer-events-none absolute inset-[18%] rounded-p-card border-4 border-p-lemon" aria-hidden="true" />
          </div>
          <p className="text-p-body text-p-text">Point the camera at the code on the screen at church.</p>
          {problem && <p role="alert" className="text-p-body font-semibold text-p-stop">{problem}</p>}
        </div>
      ) : (
        <ol className="space-y-3 text-p-body text-p-text" data-scan="steps">
          <li>1. Open your phone's camera app.</li>
          <li>2. Point it at the code on the screen at church.</li>
          <li>3. Tap the link that shows. It opens Check in here.</li>
        </ol>
      )}
    </BottomSheet>
  );
}
