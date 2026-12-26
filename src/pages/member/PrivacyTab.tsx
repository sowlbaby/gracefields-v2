import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Download, FileText, UserX } from 'lucide-react';
import { useMemberAccount } from '../../member/useMemberApp';
import { OfficeRequest, askOffice, useRecords } from '../../member/records';
import { ErrorText, Note, Primary, Secondary, card } from '../../components/member/memberUi';

const WHEN = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const KIND: Record<OfficeRequest['kind'], string> = { 'data-copy': 'Copy of my data', 'close-account': 'Close my account', correction: 'Attendance correction' };

/** Part 9. Consent history, change choices, ask for a copy, a correction, or to close the account. */
export function PrivacyTab() {
  const navigate = useNavigate();
  const a = useMemberAccount();
  const rec = useRecords();
  const consents = rec.consents[a.userId] ?? [];
  const mine = rec.office.filter((o) => o.userId === a.userId);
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
    <button type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 text-left" data-privacy-item={id}>
      <Icon className="h-5 w-5 shrink-0 text-[#2B4373]" aria-hidden="true" />
      <span className="flex-1 text-[16px] font-bold text-[#1B2A4E]">{text}</span>
      <ChevronRight className="h-5 w-5 text-[#8A919A]" aria-hidden="true" />
    </button>
  );

  return (
    <div className="space-y-4" data-member-privacy>
      {note && <Note>{note}</Note>}
      <ErrorText>{error}</ErrorText>
      <section className={`${card} p-4`} aria-label="What you agreed to" data-consent-history>
        <h2 className="text-[18px] font-bold text-[#1B2A4E]">What you agreed to</h2>
        {consents.length ? (
          <ul className="mt-1 divide-y divide-[#E3E7EE]">
            {consents.map((c, i) => (
              <li key={i} className="py-2.5">
                <p className="text-[16px] text-[#1B2A4E]">{c.text}</p>
                <p className="text-[14px] text-[#5C636B]">{WHEN(c.at)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[16px] text-[#5C636B]">Nothing recorded yet.</p>
        )}
      </section>

      <section className={`${card} divide-y divide-[#E3E7EE] px-4`} aria-label="Your choices and requests">
        {link('choices', 'Change my choices', FileText, () => navigate('/mobile/member?tab=preferences'))}
        {link('correction', 'Ask for a correction', FileText, () => navigate('/mobile/member?tab=profile'))}
        {link('copy', 'Ask for a copy of my data', Download, () => ask('data-copy', 'Sent. The church office will send your data within 30 days.'))}
        {link('close', 'Ask to close my account', UserX, () => setClosing(true))}
      </section>
      {closing && (
        <section className={`${card} space-y-3 p-4`} data-close-confirm>
          <p className="text-[16px] text-[#1B2A4E]">The church office will contact you before closing your account. You will stop getting messages from the app.</p>
          <Primary onClick={() => ask('close-account', 'Sent. The church office will contact you.')} data-close-send>Ask to close my account</Primary>
          <Secondary onClick={() => setClosing(false)}>Cancel</Secondary>
        </section>
      )}
      <p className="px-1 text-[15px] text-[#5C636B]" data-must-keep>The church must keep giving records for 7 years for tax and audit, even after an account is closed.</p>

      {mine.length > 0 && (
        <section className={`${card} p-4`} aria-label="My requests">
          <h2 className="text-[18px] font-bold text-[#1B2A4E]">My requests</h2>
          <ul className="mt-1 divide-y divide-[#E3E7EE]">
            {mine.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-[16px] text-[#1B2A4E]">{KIND[o.kind]}</span>
                <span className="text-[15px] font-bold text-[#5C636B]">{o.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
