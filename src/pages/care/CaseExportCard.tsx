import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSettings } from '../../context/SettingsContext';
import { useSensitiveViewLog } from '../../settings/useProcessRules';
import { USER_BY_ID } from '../../settings/people';
import { CareCtx } from '../../care/access';
import { askExport, canAskExport, CaseExportDoc, decideExport, EXPORT_HOURS, exportCase, exportReady, exportsFor } from '../../care/caseExport';
import { deviceLabel } from '../../care/log';
import { readCare, writeCare } from '../../care/store';
import { CareCase } from '../../care/types';
import { CCard } from './careUi';
import { area, btnGhost, btnMain, fmtDay, fmtWhen } from './careStyles';

const nameOf = (id?: string) => (id ? USER_BY_ID[id]?.name ?? 'Someone' : 'Nobody');

/** Rule 12 on the case summary: ask for one copy, approve someone else's, or open an approved copy. */
export function CaseExportCard({ c, ctx }: { c: CareCase; ctx: CareCtx }) {
  const { user } = useSettings();
  const logView = useSensitiveViewLog();
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [doc, setDoc] = useState<CaseExportDoc | null>(null);
  const { mine, toDecide } = exportsFor(user, c, ctx);
  if (!canAskExport(user, c, ctx) && !toDecide.length) return null;
  const cur = () => readCare().cases.find((x) => x.id === c.id)!;
  const latest = mine.at(-1);
  const ready = latest && exportReady(latest, ctx.now) ? latest : undefined;
  const waiting = latest?.status === 'Waiting' ? latest : undefined;

  const ask = () => {
    const r = askExport(user, cur(), reason, readCare(), ctx);
    if (!r.ok) return setMessage(r.why);
    writeCare(r.store);
    setReason('');
    setMessage('Asked. Someone else on the case needs to approve it.');
  };
  const decide = (id: string, approve: boolean) => {
    const r = decideExport(user, cur(), id, approve, readCare(), ctx);
    if (!r.ok) return setMessage(r.why);
    writeCare(r.store);
    setMessage(approve ? `Approved. They have ${EXPORT_HOURS} hours to make the copy.` : 'Refused.');
  };
  const open = (id: string) => {
    const r = exportCase(user, cur(), id, readCare(), ctx);
    if (!r.ok) return setMessage(r.why);
    writeCare(r.store);
    logView('Care case export', `${c.ref} · ${deviceLabel()}`);
    setMessage('');
    setDoc(r.value);
  };

  return (
    <CCard title="Export one copy" data-case-export>
      <p className="text-[13px] text-[#5C636B]">Only for a referral or a legal request. Someone else on the case approves it, the copy is watermarked with your name, and it is logged on the case.</p>

      {toDecide.map((e) => (
        <div key={e.id} className="mt-4 rounded-[12px] bg-[#F4F6FA] p-4 text-[13.5px] text-[#363F48]" data-export-decide>
          <p className="font-bold text-[#1B2A4E]">{nameOf(e.by)} asked for a copy</p>
          <p className="mt-1">{e.reason}</p>
          <p className="mt-1 text-[12.5px] text-[#5C636B]">{fmtWhen(e.at)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnMain} onClick={() => decide(e.id, true)} data-export-approve>
              Approve
            </button>
            <button type="button" className={btnGhost} onClick={() => decide(e.id, false)} data-export-refuse>
              Refuse
            </button>
          </div>
        </div>
      ))}

      {canAskExport(user, c, ctx) &&
        (ready ? (
          <div className="mt-4" data-export-ready>
            <p className="text-[13.5px] text-[#363F48]">
              Approved by {nameOf(ready.decidedBy)}. The copy opens once, so print it or save it as a PDF before you close it.
            </p>
            <button type="button" className={`${btnMain} mt-3 w-full`} onClick={() => open(ready.id)} data-export-open>
              Open the copy
            </button>
          </div>
        ) : waiting ? (
          <p className="mt-4 text-[13.5px] text-[#363F48]" data-export-waiting>
            Waiting for approval: {waiting.reason}
          </p>
        ) : (
          <div className="mt-4">
            {latest?.status === 'Refused' && <p className="mb-2 text-[13px] text-[#5C636B]">Your last request was refused by {nameOf(latest.decidedBy)}.</p>}
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={area} placeholder="Why is a copy needed?" aria-label="Reason for the copy" data-export-reason />
            <button type="button" className={`${btnGhost} mt-3 w-full`} disabled={!reason.trim()} onClick={ask} data-export-ask>
              Ask to export
            </button>
          </div>
        ))}

      {message && (
        <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">
          {message}
        </p>
      )}
      {doc && <ExportSheet doc={doc} onClose={() => setDoc(null)} />}
    </CCard>
  );
}

/**
 * The copy, over the page. Printing shows only this sheet (see .gf-printing-export in index.css). It is
 * never saved: closing it removes it from the page.
 */
function ExportSheet({ doc, onClose }: { doc: CaseExportDoc; onClose: () => void }) {
  useEffect(() => {
    document.body.classList.add('gf-printing-export');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('gf-printing-export');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  const section = 'mt-6 text-[15px] font-bold text-[#1B2A4E]';
  const row = 'border-t border-[#DDE0E6] py-2 text-[13px] text-[#363F48]';
  return createPortal(
    <div className="gf-export-sheet" role="dialog" aria-modal="true" aria-label={`Copy of ${doc.ref}`} data-export-sheet>
      <div className="gf-no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE0E6] bg-white px-4 py-3">
        <p className="text-[13px] font-bold text-[#1B2A4E]">Copy of {doc.ref}. Closing it removes it from this screen.</p>
        <div className="flex gap-2">
          <button type="button" className={btnMain} onClick={() => window.print()} data-export-print>
            Print or save as PDF
          </button>
          <button type="button" className={btnGhost} onClick={onClose} data-export-close>
            Close
          </button>
        </div>
      </div>
      <div className="relative mx-auto max-w-[760px] overflow-hidden px-6 py-8">
        {/* Real text rather than a background, so it prints even when backgrounds are off. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-around overflow-hidden" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <p key={i} className="-rotate-[24deg] whitespace-nowrap text-center text-[22px] font-bold text-[#1B2A4E] opacity-[0.07]">
              {doc.watermark}
            </p>
          ))}
        </div>
        <div className="relative">
          <p className="text-[12px] font-bold uppercase tracking-wide text-[#5C636B]" data-export-watermark>
            {doc.watermark}
          </p>
          <h1 className="mt-3 text-[22px] font-bold text-[#1B2A4E]">{doc.personName}</h1>
          <p className="mt-1 text-[13.5px] text-[#5C636B]">
            {doc.ref} · {doc.type} · {doc.status} · Lead carer {doc.lead}
          </p>

          <h2 className={section}>Notes</h2>
          {doc.notesLeftOut ? (
            <p className={row}>Each person's notes are kept apart in marriage and family care, so they are not in this copy.</p>
          ) : doc.notes.length ? (
            doc.notes.map((n) => (
              <p key={n.id} className={row}>
                <span className="font-bold">{fmtDay(n.at)} · {n.type} · {nameOf(n.authorId)}</span>
                <br />
                {n.text}
              </p>
            ))
          ) : (
            <p className={row}>No notes.</p>
          )}

          <h2 className={section}>Visits and sessions</h2>
          {doc.sessions.length ? doc.sessions.map((s) => <p key={s.id} className={row}>{fmtDay(s.date)} · {s.place} · {s.present}</p>) : <p className={row}>None.</p>}

          <h2 className={section}>Actions</h2>
          {doc.actions.length ? doc.actions.map((a) => <p key={a.id} className={row}>{a.done ? 'Done' : 'Open'} · {a.text} · {nameOf(a.ownerId)}{a.due ? ` · due ${fmtDay(a.due)}` : ''}</p>) : <p className={row}>None.</p>}

          <h2 className={section}>Referrals</h2>
          {doc.referrals.length ? doc.referrals.map((r) => <p key={r.id} className={row}>{fmtDay(r.date)} · {r.to} · {r.reason} · {r.consent ? 'person agreed' : 'no consent recorded'}</p>) : <p className={row}>None.</p>}

          <p className="mt-8 text-[12px] font-bold uppercase tracking-wide text-[#5C636B]">{doc.watermark}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
