import { useMemo, useState } from 'react';
import { Check, Copy, MapPin, Printer, QrCode, Smartphone } from 'lucide-react';
import { ASSIM_BRANCHES } from '../../data/assimilationData';
import { SERVICE_QR_OPTIONS, buildQrMatrix } from '../../data/akwaabaData';
import { InfoTooltip } from '../settings/SettingsPrimitives';

interface AkwaabaQrPanelProps {
  defaultBranch: string;
}

export function AkwaabaQrPanel({ defaultBranch }: AkwaabaQrPanelProps) {
  const branches = ASSIM_BRANCHES.filter((b) => b !== 'All branches');
  const [branch, setBranch] = useState(
    defaultBranch !== 'All branches' ? defaultBranch : branches[0]
  );
  const [serviceId, setServiceId] = useState(SERVICE_QR_OPTIONS[0].id);
  const [copied, setCopied] = useState(false);

  const service = useMemo(
    () =>
      SERVICE_QR_OPTIONS.find((s) => s.id === serviceId) ??
      SERVICE_QR_OPTIONS[0],
    [serviceId]
  );

  const branchSlug = branch
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 4);
  const shortLink = `gfc.ch/${branchSlug}-${service.shortCode}`;
  const matrix = useMemo(
    () => buildQrMatrix(`${branch}:${service.id}`),
    [branch, service.id]
  );

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(`https://${shortLink}`);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Controls & Service Picker */}
      <section className="gf-card space-y-5 p-6 lg:col-span-5">
        <div className="flex items-center gap-2">
          <h3 className="text-[17px] font-bold text-[#1B2A4E]">
            Service QR code
          </h3>
          <InfoTooltip text="Display on screens or print at Akwaaba desk for instant self check-in." />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="qr-branch"
            className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#8A919A]"
          >
            Branch
          </label>
          <select
            id="qr-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="gf-input font-semibold"
          >
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#8A919A]">
            Service
          </p>
          <div className="space-y-2">
            {SERVICE_QR_OPTIONS.map((opt) => {
              const active = opt.id === service.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setServiceId(opt.id)}
                  className={`flex w-full items-center justify-between rounded-[14px] px-4 py-3 text-left transition-colors ${
                    active
                      ? 'bg-[#1B2A4E] text-white'
                      : 'bg-[#F6F8FC] text-[#1B2A4E] hover:bg-[#ECEFF6]'
                  }`}
                >
                  <div>
                    <p className="text-[13.5px] font-bold">{opt.label}</p>
                    <p
                      className={`text-[11.5px] ${
                        active ? 'text-white/75' : 'text-[#8A919A]'
                      }`}
                    >
                      {opt.time}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#A6CE39] text-[#1B2A4E]'
                        : 'bg-white text-[#2B4373]'
                    }`}
                  >
                    {opt.scansToday} scans
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Short Link box */}
        <div className="rounded-[16px] bg-[#F1F8E0] p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F5D0A]">
            Short link
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[14px] font-bold text-[#1B2A4E]">
              {shortLink}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-[#1B2A4E] px-3.5 text-[11.5px] font-bold text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#A6CE39]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Printable Poster Preview */}
      <section className="gf-card flex flex-col items-center justify-center p-8 text-center lg:col-span-7">
        <div className="w-full max-w-[380px] rounded-[26px] bg-[#F6F8FC] p-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2A4E] px-3.5 py-1 text-[11px] font-bold text-[#A6CE39]">
            <QrCode className="h-3.5 w-3.5" />
            Akwaaba Self Check-in
          </span>

          <h4 className="mt-4 text-[21px] font-extrabold text-[#1B2A4E]">
            Welcome home
          </h4>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-[#5C636B]">
            <MapPin className="h-3.5 w-3.5 text-[#2B4373]" />
            {branch} · {service.label}
          </p>

          {/* Crisp SVG QR */}
          <div className="relative mx-auto mt-6 w-fit rounded-[20px] bg-white p-4 gf-soft-shadow">
            <svg
              width="210"
              height="210"
              viewBox="0 0 21 21"
              role="img"
              aria-label={`QR code for ${branch} ${service.label}`}
              className="block"
            >
              {matrix.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c}
                      y={r}
                      width="0.92"
                      height="0.92"
                      rx="0.18"
                      fill="#1B2A4E"
                    />
                  ) : null
                )
              )}
            </svg>
            {/* Center Brand Badge */}
            <span className="pointer-events-none absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[10px] bg-[#A6CE39] text-[10px] font-extrabold text-[#1B2A4E] ring-4 ring-white">
              GFC
            </span>
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 text-[12px] font-bold text-[#2B4373]">
            <Smartphone className="h-4 w-4 text-[#A6CE39]" />
            {shortLink}
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
        >
          <Printer className="h-4 w-4" />
          Print poster
        </button>
      </section>
    </div>
  );
}
