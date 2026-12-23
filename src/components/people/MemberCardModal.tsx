import { useMemo } from 'react';
import { Download, IdCard, Printer } from 'lucide-react';
import { PersonRecord } from '../../data/peopleData';
import { buildQrMatrix } from '../../data/akwaabaData';
import { AVATAR_TONES, displayNameWithTitle } from './personVisuals';
import { Modal } from '../ui';

interface MemberCardModalProps {
  open: boolean;
  onClose: () => void;
  person: PersonRecord;
}

export function MemberCardModal({ open, onClose, person }: MemberCardModalProps) {
  const memberNo = person.membershipNo || `GFC/PENDING/${person.id}`;
  const matrix = useMemo(() => buildQrMatrix(`${person.id}:${memberNo}`), [person.id, memberNo]);

  const handleDownloadSvg = () => {
    const rects = matrix
      .map((row, r) =>
        row
          .map((cell, c) =>
            cell
              ? `<rect x="${c * 6}" y="${r * 6}" width="5.4" height="5.4" rx="1" fill="#1B2A4E" />`
              : '',
          )
          .join(''),
      )
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="310" viewBox="0 0 520 310">
      <rect width="520" height="310" rx="22" fill="#1B2A4E"/>
      <rect x="0" y="0" width="520" height="10" fill="#A6CE39"/>
      <text x="32" y="54" fill="#A6CE39" font-family="Arial,sans-serif" font-size="14" font-weight="700">GRACEFIELDS CHAPEL</text>
      <text x="32" y="92" fill="#FFFFFF" font-family="Arial,sans-serif" font-size="24" font-weight="700">${displayNameWithTitle(person)}</text>
      <text x="32" y="122" fill="#CBD4E4" font-family="Arial,sans-serif" font-size="14">${person.branchName}</text>
      <text x="32" y="218" fill="#A6CE39" font-family="Arial,sans-serif" font-size="12" font-weight="700">MEMBERSHIP NO</text>
      <text x="32" y="244" fill="#FFFFFF" font-family="monospace" font-size="17" font-weight="700">${memberNo}</text>
      <text x="32" y="274" fill="#CBD4E4" font-family="Arial,sans-serif" font-size="12">${person.membershipStatus} · ${person.homecell}</text>
      <rect x="362" y="140" width="132" height="132" rx="14" fill="#FFFFFF"/>
      <g transform="translate(365,143)">${rects}</g>
    </svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${person.id}_member_card.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Member card"
      eyebrow="Printable ID"
      icon={<IdCard className="h-5 w-5" />}
      footer={
        <>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#F2F4F8] px-5 text-[13px] font-semibold text-[#1B2A4E]"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-6 text-[13px] font-bold text-[#1B2A4E]"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </>
      }
    >
      <div className="mx-auto max-w-[440px] overflow-hidden rounded-[22px] bg-[#1B2A4E] text-white shadow-xl">
        <div className="h-2.5 bg-[#A6CE39]" />
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold ring-2 ring-[#A6CE39] ${AVATAR_TONES[person.avatarTone]}`}
              >
                {person.initials}
              </span>
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.1em] text-[#A6CE39]">
                  GRACEFIELDS CHAPEL
                </p>
                <h4 className="mt-0.5 text-[18px] font-bold leading-tight text-white">
                  {displayNameWithTitle(person)}
                </h4>
                <p className="text-[12px] text-white/75">{person.branchName}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#A6CE39]">
                Membership No
              </p>
              <p className="font-mono text-[15px] font-bold tabular-nums text-white">
                {memberNo}
              </p>
              <p className="pt-1 text-[11.5px] text-white/75">
                {person.membershipStatus} · {person.homecell}
              </p>
            </div>

            <div className="rounded-[14px] bg-white p-2">
              <svg
                width="88"
                height="88"
                viewBox="0 0 21 21"
                role="img"
                aria-label={`QR code for ${person.fullName}`}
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
                        rx="0.16"
                        fill="#1B2A4E"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
