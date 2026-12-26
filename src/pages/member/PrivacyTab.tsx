import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Download, FileText, UserX } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { OfficeRequest, askOffice, useRecords } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, card } from '../../components/member/memberUi';

const WHEN = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const KIND: Record<OfficeRequest['kind'], string> = { 'data-copy': 'Copy of my data', 'close-account': 'Close my account', correction: 'Attendance correction', giving: 'Question about giving' };

/** Part 9. Consent history, change choices, ask for a copy, a correction, or to close the account. */
export function PrivacyTab() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const rec = useRecords();
  const consents = rec.consents[a.userId] ?? [];
  // Giving questions stay behind the PIN, in Giving.
  const mine = rec.office.filter((o) => o.userId === a.userId && o.kind !== 'giving');
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const ask = (kind: OfficeRequest['kind'], done: string) => {
    const why = askOffice(a.userId, kind, '');
    if (why) return setError(why);
    setError('');
    setClosing(false);
    setNote(done);
  };
  const link = (id: string, text: string, Icon: typeof FileText, onClick: () => void) => (
    <button type="button" onClick={onClick} className="p-press flex min-h-16 w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-p-navy" data-privacy-item={id}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-p-ctl bg-p-soft-blue"><Icon className="h-5 w-5 text-p-navy" aria-hidden="true" /></span>
      <span className="flex-1 text-p-body font-semibold text-p-navy">{text}</span>
      <ChevronRight className="h-5 w-5 text-p-quiet" aria-hidden="true" />
    </button>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4" data-member-privacy>
      {note && <Note>{note}</Note>}
      <ErrorText>{error}</ErrorText>
      <section className={`${card} p-4`} aria-label="What you agreed to" data-consent-history>
        <h2 className="text-p-lead font-bold text-p-navy">What you agreed to</h2>
        {consents.length ? (
          <ul className="mt-1 divide-y divide-p-line">
            {consents.map((c, i) => (
              <li key={i} className="py-2.5">
                <p className="text-p-body text-p-navy">{c.text}</p>
                <p className="text-p-label text-p-quiet">{WHEN(c.at)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-p-body text-p-quiet">Nothing recorded yet.</p>
        )}
      </section>

      <section className={`${card} divide-y divide-p-line px-4`} aria-label="Your choices and requests">
        {link('choices', 'Change my choices', FileText, () => navigate('/mobile/member?tab=preferences'))}
        {link('correction', 'Ask for a correction', FileText, () => navigate('/mobile/member?tab=profile'))}
        {link('copy', 'Ask for a copy of my data', Download, () => ask('data-copy', 'Sent. The church office will send your data within 30 days.'))}
        {link('close', 'Ask to close my account', UserX, () => setClosing(true))}
      </section>
      {closing && (
        <section className={`${card} space-y-3 p-4`} data-close-confirm>
          <p className="text-p-body text-p-navy">The church office will contact you before closing your account. You will stop getting messages from the app.</p>
          <Primary onClick={() => ask('close-account', 'Sent. The church office will contact you.')} data-close-send>Ask to close my account</Primary>
          <Secondary onClick={() => setClosing(false)}>Cancel</Secondary>
        </section>
      )}
      <p className="px-1 text-p-body text-p-quiet" data-must-keep>The church must keep giving records for 7 years for tax and audit, even after an account is closed.</p>

      {mine.length > 0 && (
        <section className={`${card} p-4`} aria-label="My requests">
          <h2 className="text-p-lead font-bold text-p-navy">My requests</h2>
          <ul className="mt-1 divide-y divide-p-line">
            {mine.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-p-body text-p-navy">{KIND[o.kind]}</span>
                <span className="text-p-body font-bold text-p-quiet">{o.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
