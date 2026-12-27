import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Trash2 } from 'lucide-react';
import { BLOCK_LABEL, blockProblems, blocksToText, CHURCH_TEMPLATE, EmailBlock, EmailBlockKind, unsubscribeLink } from '../../comms/email';
import { fillFields } from '../../comms/rules';
import { Recipient } from '../../comms/types';
import { scopeName } from '../../settings/branches';
import { OFFICIAL_LOGO } from '../../settings/useProcessRules';

const field = 'h-11 w-full rounded-[12px] border border-[#D3D8E0] bg-white px-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const KINDS: EmailBlockKind[] = ['heading', 'text', 'image', 'button', 'divider', 'document'];
let n = 0;
export const newBlock = (kind: EmailBlockKind): EmailBlock => ({ id: `b${Date.now()}-${++n}`, kind, text: '', url: kind === 'button' ? 'gracefieldschapel.org' : undefined });

/** M3: heading, text, image, button, divider and document blocks, in order. */
export function EmailEditor({ blocks, onChange }: { blocks: EmailBlock[]; onChange: (b: EmailBlock[]) => void }) {
  const set = (id: string, patch: Partial<EmailBlock>) => onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const problems = blockProblems(blocks);
  return (
    <div className="space-y-3" data-email-editor>
      {blocks.map((b, i) => (
        <div key={b.id} className="rounded-[14px] border border-[#D3D8E0] bg-white p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-bold text-[#5C636B]">{BLOCK_LABEL[b.kind]}</p>
            <div className="flex">
              <button type="button" aria-label={`Move ${BLOCK_LABEL[b.kind]} up`} disabled={!i} onClick={() => move(i, -1)} className="flex h-11 w-11 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F4F6FA] disabled:opacity-30">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" aria-label={`Move ${BLOCK_LABEL[b.kind]} down`} disabled={i === blocks.length - 1} onClick={() => move(i, 1)} className="flex h-11 w-11 items-center justify-center rounded-full text-[#2B4373] hover:bg-[#F4F6FA] disabled:opacity-30">
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" aria-label={`Remove ${BLOCK_LABEL[b.kind]}`} onClick={() => onChange(blocks.filter((x) => x.id !== b.id))} className="flex h-11 w-11 items-center justify-center rounded-full text-[#A23B2C] hover:bg-[#FDECEA]">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          {b.kind === 'heading' && <input aria-label="Heading" value={b.text} onChange={(e) => set(b.id, { text: e.target.value })} className={`${field} font-bold`} />}
          {b.kind === 'text' && <textarea aria-label="Text" rows={3} value={b.text} onChange={(e) => set(b.id, { text: e.target.value })} className="w-full rounded-[12px] border border-[#D3D8E0] p-3 text-[14px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]" />}
          {b.kind === 'image' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="file"
                accept="image/*"
                aria-label="Image file"
                onChange={(e) => set(b.id, { url: e.target.files?.[0]?.name })}
                className="block w-full text-[13px] file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-[#E8ECF5] file:px-4 file:font-bold file:text-[#1B2A4E]"
              />
              <input aria-label="Image description" placeholder="Describe the image" value={b.text} onChange={(e) => set(b.id, { text: e.target.value })} className={field} />
            </div>
          )}
          {b.kind === 'button' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <input aria-label="Button label" placeholder="Register now" value={b.text} onChange={(e) => set(b.id, { text: e.target.value })} className={field} />
              <input aria-label="Button link" value={b.url ?? ''} onChange={(e) => set(b.id, { url: e.target.value })} className={field} />
            </div>
          )}
          {b.kind === 'document' && (
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xlsx"
              aria-label="Document file"
              onChange={(e) => set(b.id, { text: e.target.files?.[0]?.name ?? '' })}
              className="block w-full text-[13px] file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-[#E8ECF5] file:px-4 file:font-bold file:text-[#1B2A4E]"
            />
          )}
          {b.kind === 'divider' && <hr className="border-[#D3D8E0]" />}
        </div>
      ))}
      <div className="flex flex-wrap gap-1.5" aria-label="Add a block">
        {KINDS.map((k) => (
          <button key={k} type="button" onClick={() => onChange([...blocks, newBlock(k)])} className="inline-flex h-11 items-center rounded-full border border-dashed border-[#AEB7C6] bg-white px-4 text-[12.5px] font-bold text-[#2B4373] hover:bg-[#F4F6FA]">
            + {BLOCK_LABEL[k]}
          </button>
        ))}
      </div>
      {problems.map((p) => (
        <p key={p} className="text-[12.5px] font-semibold text-[#8A5A00]">
          {p}
        </p>
      ))}
    </div>
  );
}

/** The church template, as a real person will see it; images can be switched off to check it still reads. */
export function EmailPreview({ subject, blocks, from, replyTo, person, fields, fallback, general }: { subject: string; blocks: EmailBlock[]; from: string; replyTo: string; person?: Recipient; fields: Record<string, string>; fallback: Record<string, string>; general: boolean }) {
  const [imagesOff, setImagesOff] = useState(false);
  const [plain, setPlain] = useState(false);
  const fill = (t: string) => fillFields(t, { first_name: person?.firstName ?? 'friend', branch: person ? (person.branchId === 'hq' ? 'HQ Central' : scopeName(person.branchId)) : 'your branch', ...fields }, { first_name: 'friend', ...fallback });
  const text = fill(blocksToText(blocks)) + (general && person ? `\n\nUnsubscribe: ${unsubscribeLink(person.key)}` : '');
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2">
        <button type="button" aria-pressed={imagesOff} onClick={() => setImagesOff(!imagesOff)} className={`inline-flex h-11 items-center rounded-full px-4 text-[12.5px] font-bold ${imagesOff ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
          Images off
        </button>
        <button type="button" aria-pressed={plain} onClick={() => setPlain(!plain)} className={`inline-flex h-11 items-center rounded-full px-4 text-[12.5px] font-bold ${plain ? 'bg-[#1B2A4E] text-white' : 'border border-[#D8DDE5] bg-white text-[#363F48]'}`}>
          Plain text version
        </button>
      </div>
      <div className="overflow-hidden rounded-[14px] border border-[#D3D8E0] bg-white text-[13.5px]" data-email-preview-full>
        <div className="space-y-0.5 border-b border-[#E3E7EE] px-3 py-2 text-[12px] text-[#5C636B]">
          <p>
            <strong>From:</strong> {from}
          </p>
          <p>
            <strong>Reply to:</strong> {replyTo}
          </p>
          <p className="text-[#1B2A4E]">
            <strong>{fill(subject) || 'Subject'}</strong>
          </p>
        </div>
        {plain ? (
          <pre className="whitespace-pre-wrap p-3 font-sans text-[13px] text-[#363F48]" data-plain-text>
            {text}
          </pre>
        ) : (
          <>
            <div className="flex items-center gap-2 bg-[#1B2A4E] px-4 py-3">
              {imagesOff ? <span className="text-[11px] text-white/70">[Gracefields Chapel logo]</span> : <img src={OFFICIAL_LOGO} alt="Gracefields Chapel logo" className="h-9 w-auto rounded-md bg-white px-1.5 py-0.5" />}
              <span className={imagesOff ? 'text-[14px] font-bold text-white' : 'sr-only'}>{CHURCH_TEMPLATE.name}</span>
            </div>
            <div className="space-y-3 p-4 text-[#363F48]">
              {blocks.map((b) => {
                if (b.kind === 'heading') return <h3 key={b.id} className="text-[17px] font-bold text-[#1B2A4E]">{fill(b.text)}</h3>;
                if (b.kind === 'text') return <p key={b.id} className="whitespace-pre-wrap">{fill(b.text)}</p>;
                if (b.kind === 'divider') return <hr key={b.id} className="border-[#E3E7EE]" />;
                if (b.kind === 'button') return <span key={b.id} className="inline-flex h-10 items-center rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]">{b.text || 'Button'}</span>;
                if (b.kind === 'document') return <p key={b.id} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2B4373]"><FileText className="h-4 w-4" aria-hidden="true" />{b.text || 'Document'}</p>;
                return imagesOff || !b.url ? (
                  <p key={b.id} className="rounded-[10px] border border-dashed border-[#D3D8E0] p-3 text-center text-[12px] text-[#5C636B]">
                    [Image: {b.text || 'no description'}]
                  </p>
                ) : (
                  <div key={b.id} className="flex h-28 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2B4373] to-[#A6CE39] text-[12px] font-bold text-white">
                    {b.url}
                  </div>
                );
              })}
            </div>
            <div className="border-t border-[#E3E7EE] bg-[#F4F6FA] px-4 py-3 text-[11.5px] text-[#5C636B]">
              <p>{CHURCH_TEMPLATE.address}</p>
              <p>{CHURCH_TEMPLATE.contact}</p>
              {general && <p className="mt-1 font-semibold text-[#2B4373] underline">Unsubscribe from general emails</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
