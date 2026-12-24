import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MessageSquareText, Smartphone } from 'lucide-react';
import { Modal } from '../components/ui';
import { FinanceToast } from '../components/finance/FinanceRecordActions';
import { financeAccess, financeRole } from '../components/finance/financeAccess';
import { ghostButton, inputClass, labelClass, primaryButton } from '../components/finance/financeForm';
import { FinCard, FinanceHeroCard, HeroPhaseChip, heroPrimaryButtonClass, useToast } from '../components/finance/financeUi';
import { useAuthRole } from '../context/AuthRoleContext';
import { useFinance } from '../context/FinanceContext';
import { DEMO_TODAY, LEDGERS, LedgerId, fillSms, fmtDate, formatReceiptNo } from '../data/financeData';

const SAMPLE = { first_name: 'Ama', amount: '250.00', category: 'tithe', date: fmtDate(DEMO_TODAY), ref: '3245678901' };
const MERGE = ['{first_name}', '{amount}', '{category}', '{date}', '{ref}'];

/** FN17: per-branch receipts, SMS template with phone preview, PDF receipt template. Switched on only after church approval. */
export function ReceiptsPage() {
  const { roleId, role } = useAuthRole();
  const access = financeAccess(roleId);
  const { receipts, updateReceipts } = useFinance();
  const [sms, setSms] = useState(receipts.sms);
  const [header, setHeader] = useState(receipts.header);
  const [format, setFormat] = useState(receipts.numberFormat);
  const [approve, setApprove] = useState(false);
  const [toast, showToast] = useToast();

  useEffect(() => {
    setSms(receipts.sms);
    setHeader(receipts.header);
    setFormat(receipts.numberFormat);
  }, [receipts]);

  if (!access?.views.includes('church') || access.statusOnly || access.consolidatedOnly || financeRole(roleId).isHeadAdmin) return <Navigate to="/finance" replace />;

  const canEdit = financeRole(roleId).isChurchTreasurer;
  const isGO = financeRole(roleId).isGO;
  const preview = fillSms(sms, SAMPLE);
  const segments = Math.max(1, Math.ceil(preview.length / 160));
  const unknown = (sms.match(/\{[^}]*\}/g) ?? []).filter((m) => !MERGE.includes(m));
  const dirty = sms !== receipts.sms || format !== receipts.numberFormat || JSON.stringify(header) !== JSON.stringify(receipts.header);
  const formatOk = /\{seq(:\d)?\}/.test(format);

  const toggle = (l: LedgerId) => {
    updateReceipts({ enabled: { ...receipts.enabled, [l]: !receipts.enabled[l] } }, role.personaName);
    showToast(`Receipts ${receipts.enabled[l] ? 'off' : 'on'} for ${LEDGERS.find((x) => x.id === l)!.name}`);
  };

  return (
    <div className="pb-10">
      <FinanceHeroCard
        title="Receipts"
        status={<HeroPhaseChip phase={2} />}
        subtitle="SMS and PDF acknowledgements sent to givers after an entry is posted. Anonymous gifts never get a receipt."
        tooltip="Needs church approval before any branch is switched on."
        actions={
          isGO &&
          !receipts.churchApproved && (
            <button type="button" onClick={() => setApprove(true)} className={heroPrimaryButtonClass}>
              <CheckCircle2 className="h-4 w-4" />
              Approve receipts
            </button>
          )
        }
      />

      {!receipts.churchApproved && (
        <p className="mt-6 flex items-start gap-2 rounded-2xl bg-[#F0A23B]/12 px-4 py-3 text-[13px] font-semibold text-[#8A5A12]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Waiting for church approval from the General Overseer. Templates can be prepared now; branches switch on after approval.
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <FinCard title="Branches">
            <ul className="divide-y divide-[#EEF1F6]">
              {LEDGERS.map((l) => (
                <li key={l.id} className="flex h-14 items-center justify-between gap-3">
                  <span className="text-[13.5px] font-semibold text-[#1B2A4E]">{l.name}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={receipts.enabled[l.id]}
                    aria-label={`Receipts for ${l.name}`}
                    disabled={!canEdit || !receipts.churchApproved}
                    onClick={() => toggle(l.id)}
                    title={!receipts.churchApproved ? 'Needs church approval first' : undefined}
                    className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${receipts.enabled[l.id] ? 'bg-[#3BA776]' : 'bg-[#DDE0E6]'}`}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${receipts.enabled[l.id] ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </li>
              ))}
            </ul>
          </FinCard>

          <FinCard title="SMS receipt">
            <label htmlFor="rc-sms" className={labelClass}>Template</label>
            <textarea id="rc-sms" rows={4} value={sms} disabled={!canEdit} onChange={(e) => setSms(e.target.value)} className={`${inputClass} h-auto py-2.5 disabled:bg-[#F7F8FB]`} />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {MERGE.map((m) => (
                <button key={m} type="button" disabled={!canEdit} onClick={() => setSms(`${sms}${sms.endsWith(' ') ? '' : ' '}${m}`)} className="rounded-full bg-[#EEF1F6] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[#2B4373] hover:bg-[#E2E7F0] disabled:opacity-50">
                  {m}
                </button>
              ))}
              <span className="ml-auto text-[12px] text-[#5C636B] tabular-nums">{preview.length} chars · {segments} SMS</span>
            </div>
            {unknown.length > 0 && <p className="mt-2 text-[12px] font-semibold text-[#B03A33]">Unknown field{unknown.length > 1 ? 's' : ''}: {unknown.join(', ')}</p>}
          </FinCard>

          <FinCard title="PDF receipt">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="rc-name" className={labelClass}>Church name</label>
                <input id="rc-name" value={header.name} disabled={!canEdit} onChange={(e) => setHeader({ ...header, name: e.target.value })} className={`${inputClass} disabled:bg-[#F7F8FB]`} />
              </div>
              <div>
                <label htmlFor="rc-addr" className={labelClass}>Address</label>
                <input id="rc-addr" value={header.address} disabled={!canEdit} onChange={(e) => setHeader({ ...header, address: e.target.value })} className={`${inputClass} disabled:bg-[#F7F8FB]`} />
              </div>
              <div>
                <label htmlFor="rc-phone" className={labelClass}>Phone</label>
                <input id="rc-phone" value={header.phone} disabled={!canEdit} onChange={(e) => setHeader({ ...header, phone: e.target.value })} className={`${inputClass} disabled:bg-[#F7F8FB]`} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rc-format" className={labelClass}>Receipt number format</label>
                <input id="rc-format" value={format} disabled={!canEdit} onChange={(e) => setFormat(e.target.value)} className={`${inputClass} font-mono disabled:bg-[#F7F8FB]`} />
                <p className="mt-1.5 text-[12px] text-[#5C636B]">
                  Fields: <span className="font-mono">{'{branch}'} {'{yyyy}'} {'{mm}'} {'{seq:5}'}</span>. Next: <span className="font-bold text-[#1B2A4E] tabular-nums">{formatOk ? formatReceiptNo(format, 'ahodwo', receipts.nextNumber) : 'needs {seq}'}</span>
                </p>
              </div>
            </div>
          </FinCard>

          {canEdit && (
            <div className="flex justify-end gap-2">
              <button type="button" disabled={!dirty} onClick={() => { setSms(receipts.sms); setHeader(receipts.header); setFormat(receipts.numberFormat); }} className={ghostButton}>Discard</button>
              <button
                type="button"
                disabled={!dirty || unknown.length > 0 || !formatOk || !sms.trim()}
                onClick={() => {
                  updateReceipts({ sms, header, numberFormat: format }, role.personaName);
                  showToast('Receipt templates saved');
                }}
                className={primaryButton}
              >
                Save templates
              </button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <FinCard title={<><Smartphone className="h-4 w-4" />Phone preview</>}>
            <div className="mx-auto w-[260px] rounded-[32px] border-[6px] border-[#1B2A4E] bg-[#F4F6FA] p-4">
              <p className="text-center text-[11px] font-semibold text-[#8A919A]">GRACEFIELDS</p>
              <div className="mt-3 flex gap-2">
                <MessageSquareText className="mt-1 h-4 w-4 shrink-0 text-[#2B4373]" />
                <p className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-[12.5px] leading-snug text-[#1B2A4E] shadow-sm">{preview}</p>
              </div>
            </div>
          </FinCard>
          <FinCard title="Receipt preview">
            <div className="rounded-xl border border-[#DDE0E6] p-4 text-[12px]">
              <div className="border-b border-[#EEF1F6] pb-3 text-center">
                <p className="text-[14px] font-bold text-[#1B2A4E]">{header.name}</p>
                <p className="text-[#5C636B]">{header.address}</p>
                <p className="text-[#5C636B]">{header.phone}</p>
              </div>
              <div className="mt-3 flex justify-between">
                <span className="font-bold text-[#1B2A4E]">Official receipt</span>
                <span className="font-mono tabular-nums text-[#363F48]">{formatOk ? formatReceiptNo(format, 'ahodwo', receipts.nextNumber) : '—'}</span>
              </div>
              <dl className="mt-3 space-y-1.5">
                {[['Received from', 'Ama Owusu'], ['Category', 'Tithes'], ['Method', 'MoMo · 3245678901'], ['Date', fmtDate(DEMO_TODAY)], ['Branch', 'Ahodwo (Main)']].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-[#5C636B]">{k}</dt><dd className="font-semibold text-[#1B2A4E]">{v}</dd></div>
                ))}
              </dl>
              <div className="mt-3 flex justify-between border-t border-[#EEF1F6] pt-3 text-[14px] font-bold text-[#1B2A4E]">
                <span>Amount</span>
                <span className="tabular-nums">GHS 250.00</span>
              </div>
            </div>
          </FinCard>
        </div>
      </div>

      <Modal
        open={approve}
        onClose={() => setApprove(false)}
        title="Approve giving receipts?"
        description="Church approval for SMS and PDF receipts"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApprove(false)} className={ghostButton}>Cancel</button>
            <button type="button" onClick={() => { updateReceipts({ churchApproved: true }, role.personaName); setApprove(false); showToast('Receipts approved. The Church Treasurer can switch branches on.'); }} className={primaryButton}>Approve</button>
          </div>
        }
      >
        <p className="text-[13px] text-[#363F48]">Givers with a phone number will receive an SMS after each named gift is posted, using the template shown. Branches are switched on one at a time by the Church Treasurer.</p>
      </Modal>
      <FinanceToast message={toast} />
    </div>
  );
}
