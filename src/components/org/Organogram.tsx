import { useRef, useState } from 'react';
import { Camera, ChevronRight, UserX, X } from 'lucide-react';
import { getInitials } from '../people/personVisuals';
import { removeLeaderPhoto, setLeaderPhoto, useLeaderPhotos } from '../../settings/leaderPhotos';

/** "Rev. Kwabena Asante" -> "KA": titles are not initials. */
const HONORIFIC = /^(rev(erend)?|pastor|ps|mrs?|ms|miss|dr|elder|dcns?|deacon(ess)?|prof|apostle|bishop)\.?$/i;
const initialsOf = (name: string) => getInitials(name.split(/\s+/).filter((w) => !HONORIFIC.test(w)).join(' ') || name);

export interface OrgNode {
  key: string;
  /** The position, e.g. "Resident Pastor". */
  title: string;
  /** Who holds it; null when vacant. */
  name: string | null;
  required?: boolean;
  /** A short line under the title, e.g. the branch or "Since Jan 2024". */
  sub?: string;
  /** Opens something about this position, e.g. the branch's own organogram. */
  onOpen?: () => void;
  openLabel?: string;
}

export interface OrgLevel {
  label: string;
  nodes: OrgNode[];
  /** Grid columns from tablet size up, as a full class string so Tailwind keeps it. */
  cols: string;
}

/**
 * An organisation chart: the leader on top, then each level in a labelled box, joined by lines.
 * Every card shows the leader's photo, or their initials until a photo is added.
 */
export function Organogram({ top, levels, canEdit, label }: { top: OrgNode; levels: OrgLevel[]; canEdit?: boolean; label: string }) {
  const photo = useLeaderPhotos();
  return (
    <div role="group" aria-label={label} className="flex flex-col items-center">
      <div className="w-full max-w-[320px]">
        <PersonCard node={top} photo={photo(top.name)} canEdit={canEdit} lead />
      </div>
      {levels.map((level) => (
        <div key={level.label} className="flex w-full flex-col items-center">
          <span className="h-6 w-px bg-[#B9C3D3]" aria-hidden="true" />
          <section className="relative w-full rounded-[20px] border border-[#C9D2E0] bg-[#F5F7FB] p-3 pt-5 sm:p-4 sm:pt-6">
            <h4 className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#C9D2E0] bg-white px-3 py-0.5 text-[11.5px] font-bold text-[#2B4373]">
              {level.label}
            </h4>
            <ul className={`grid grid-cols-1 gap-3 ${level.cols}`}>
              {level.nodes.map((n) => (
                <li key={n.key}>
                  <PersonCard node={n} photo={photo(n.name)} canEdit={canEdit} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      ))}
    </div>
  );
}

function PersonCard({ node, photo, canEdit, lead }: { node: OrgNode; photo?: string; canEdit?: boolean; lead?: boolean }) {
  const vacant = !node.name;
  const fileRef = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative flex h-full items-center gap-3 rounded-[16px] border p-3 ${
        lead
          ? 'border-[#1B2A4E] bg-[#1B2A4E] text-white'
          : vacant && node.required
            ? 'border-dashed border-[#E5534B]/60 bg-[#FFF5F4]'
            : 'border-[#D3DAE6] bg-white'
      }`}
    >
      <span className="relative shrink-0">
        <span
          className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full text-[16px] font-bold ring-[3px] ${
            lead ? 'bg-[#A6CE39] text-[#1B2A4E] ring-[#A6CE39]/40' : vacant ? 'bg-[#F2F4F8] text-[#8A919A] ring-white' : 'bg-[#E8ECF5] text-[#1B2A4E] ring-white'
          } shadow-[0_4px_10px_rgba(27,42,78,0.14)]`}
        >
          {photo ? (
            <img src={photo} alt={`Photo of ${node.name}`} className="h-full w-full object-cover" />
          ) : vacant ? (
            <UserX className="h-5 w-5" aria-hidden="true" />
          ) : (
            initialsOf(node.name!)
          )}
        </span>
        {canEdit && !vacant && (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={`${photo ? 'Change' : 'Add'} photo of ${node.name}`}
              title={photo ? 'Change photo' : 'Add photo'}
              className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#A6CE39] text-[#1B2A4E] ring-2 ring-white transition-colors hover:bg-[#96BC2F]"
            >
              <Camera className="h-3 w-3" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) setFailed(!(await setLeaderPhoto(node.name!, f)));
              }}
            />
          </>
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className={`block text-[11px] font-semibold uppercase tracking-wide ${lead ? 'text-[#A6CE39]' : 'text-[#8A919A]'}`}>{node.title}</span>
        {vacant ? (
          <span className={`block text-[13.5px] font-bold ${node.required ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>{node.required ? 'Vacant' : 'Not filled'}</span>
        ) : (
          <span className={`block truncate text-[14px] font-bold ${lead ? 'text-white' : 'text-[#1B2A4E]'}`}>{node.name}</span>
        )}
        {node.sub && <span className={`block truncate text-[11.5px] ${lead ? 'text-white/70' : 'text-[#5C636B]'}`}>{node.sub}</span>}
        {failed && <span className="block text-[11px] font-semibold text-[#A42E27]">That photo could not be saved.</span>}
      </span>

      {canEdit && photo && !photo.startsWith('http') && (
        <button
          type="button"
          onClick={() => removeLeaderPhoto(node.name!)}
          aria-label={`Remove photo of ${node.name}`}
          title="Remove photo"
          className={`absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full ${lead ? 'text-white/60 hover:bg-white/10' : 'text-[#8A919A] hover:bg-[#F2F4F8]'}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
      {node.onOpen && (
        <button
          type="button"
          onClick={node.onOpen}
          aria-label={node.openLabel ?? `Open ${node.title}`}
          title={node.openLabel}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2F4F8] text-[#1B2A4E] transition-colors hover:bg-[#A6CE39]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
