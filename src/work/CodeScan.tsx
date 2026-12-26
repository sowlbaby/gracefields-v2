import { FormEvent, useEffect, useRef, useState } from 'react';
import { BottomSheet, Button } from '../components/pwa';
import { field, label } from '../components/member/memberUi';

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Scan a code with the camera where the phone supports it; typing the code under the QR always works. */
export function CodeScan({ open, title, hint = 'Or type the code under the QR', onClose, onCode }: { open: boolean; title: string; hint?: string; onClose: () => void; onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    if (!open || !canScan) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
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
          if (found[0]) return onCode(found[0].rawValue);
          timer = window.setTimeout(look, 300);
        };
        void look();
      })
      .catch(() => setProblem('The camera did not open. Type the code instead.'));
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, canScan, onCode]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) onCode(typed.trim());
    setTyped('');
  };
  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      <div className="space-y-4" data-code-scan>
        {canScan && (
          <div className="relative overflow-hidden rounded-p-card bg-p-navy">
            <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Camera view" />
            <span className="pointer-events-none absolute inset-[18%] rounded-p-card border-4 border-p-lemon" aria-hidden="true" />
          </div>
        )}
        {problem && <p role="alert" className="text-p-body font-semibold text-p-stop">{problem}</p>}
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="scan-code" className={label}>{hint}</label>
          <input id="scan-code" value={typed} onChange={(e) => setTyped(e.target.value)} className={`${field} text-center text-p-lead tracking-wider`} autoComplete="off" autoCapitalize="characters" data-scan-code />
          <Button type="submit" data-scan-submit>Use code</Button>
        </form>
      </div>
    </BottomSheet>
  );
}
