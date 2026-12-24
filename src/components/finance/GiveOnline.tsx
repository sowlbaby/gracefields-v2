import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { IncomeCategory, LEDGERS, LedgerId, MOMO_NETWORKS, MomoNetwork, ONLINE_CATEGORIES, ONLINE_PROVIDER, fmtGhs, parseGhs } from '../../data/financeData';
import { PhaseChip } from './financeUi';

const CHIPS = [50, 100, 200, 500];
const SHORT: Partial<Record<IncomeCategory, string>> = { 'General offerings': 'Offering', 'Missions/outreaches/crusades': 'Missions', 'Welfare income': 'Welfare' };

/** FN19 / F10: member gives by MoMo or card; the provider confirms and the gift posts as a Payment link entry. */
export function GiveOnline({ person, onBack }: { person: { id: string; fullName: string; phone?: string; branchId?: string }; onBack: () => void }) {
  const { giveOnline, pledges } = useFinance();
  const [category, setCategory] = useState<IncomeCategory>('Tithes');
  const [chip, setChip] = useState<number | null>(100);
  const [custom, setCustom] = useState('');
  const [channel, setChannel] = useState<'momo' | 'card'>('momo');
  const [network, setNetwork] = useState<MomoNetwork>('MTN');
  const [phone, setPhone] = useState(person.phone ?? '');
  const [stage, setStage] = useState<'form' | 'pending' | 'done'>('form');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ reference: string; amount: number; receiptNo?: string } | null>(null);

  const ledgerId: LedgerId = LEDGERS.some((l) => l.id === person.branchId) ? (person.branchId as LedgerId) : 'ahodwo';
  const amount = chip ? chip * 100 : parseGhs(custom);
  const digits = phone.replace(/\D/g, '');
  const pledge = category === 'Pledges' ? pledges.find((p) => p.personId === person.id) : undefined;
  const label = channel === 'momo' ? `${network} MoMo ${digits.slice(0, 3)} *** ${digits.slice(-4)}` : 'Card';

  const give = () => {
    if (!amount) return setError('Choose or enter an amount above 0');
    if (channel === 'momo' && !/^0\d{9}$/.test(digits)) return setError('Enter a 10-digit MoMo number, e.g. 055 219 4012');
    setError('');
    setStage('pending');
  };

  // Stands in for the provider callback: in production the gift posts only when the provider confirms.
  useEffect(() => {
    if (stage !== 'pending' || !amount) return;
    const t = window.setTimeout(() => {
      const { entry, receiptNo } = giveOnline({ ledgerId, category, amount, giverId: person.id, giverName: person.fullName, channel: `Online · ${label}`, pledgeId: pledge?.id });
      setResult({ reference: entry.reference ?? '', amount, receiptNo });
      setStage('done');
    }, 2200);
    return () => window.clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  if (stage === 'pending')
    return (
      <div className="gf-card flex flex-col items-center gap-3 p-6 text-center" role="status">
        <Loader2 className="h-10 w-10 animate-spin text-[#2B4373]" />
        <p className="text-[16px] font-bold text-[#1B2A4E]">{channel === 'momo' ? 'Approve on your phone' : `Complete payment on ${ONLINE_PROVIDER.name}`}</p>
        <p className="text-[13px] text-[#5C636B]">{channel === 'momo' ? `Enter your MoMo PIN on the prompt sent to ${phone} to give ${fmtGhs(amount!)}.` : `Card details are entered on the secure ${ONLINE_PROVIDER.name} page, never in this app.`}</p>
        <p className="text-[11.5px] text-[#8A919A]">Waiting for {ONLINE_PROVIDER.name} to confirm…</p>
      </div>
    );

  if (stage === 'done' && result)
    return (
      <div className="gf-card flex flex-col items-center gap-2 p-6 text-center">
        <CheckCircle2 className="h-12 w-12 text-[#3BA776]" />
        <p className="text-[18px] font-bold text-[#1B2A4E]">Thank you, {person.fullName.split(' ')[0]}</p>
        <p className="text-[14px] text-[#363F48]">{fmtGhs(result.amount)} {category === 'General offerings' ? 'offering' : category.toLowerCase()} received</p>
        <dl className="mt-2 w-full space-y-1.5 rounded-[14px] bg-[#F2F4F8] p-4 text-left text-[12.5px]">
          <div className="flex justify-between gap-2"><dt className="text-[#5C636B]">Reference</dt><dd className="font-bold tabular-nums text-[#1B2A4E]">{result.reference}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-[#5C636B]">Paid with</dt><dd className="font-semibold text-[#1B2A4E]">{label}</dd></div>
          {pledge && <div className="flex justify-between gap-2"><dt className="text-[#5C636B]">Counts towards</dt><dd className="font-semibold text-[#1B2A4E]">Building fund pledge</dd></div>}
          <div className="flex justify-between gap-2"><dt className="text-[#5C636B]">Receipt</dt><dd className="font-semibold text-[#1B2A4E]">{result.receiptNo ? `SMS sent · ${result.receiptNo}` : 'Not switched on for your branch yet'}</dd></div>
        </dl>
        <button type="button" onClick={onBack} className="mt-3 min-h-[48px] w-full rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]">Done</button>
      </div>
    );

  return (
    <div className="gf-card space-y-5 p-5">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="Back to my giving" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#F2F4F8]">
          <ArrowLeft className="h-5 w-5 text-[#1B2A4E]" />
        </button>
        <h3 className="flex-1 text-[16px] font-bold text-[#1B2A4E]">Give online</h3>
        <PhaseChip phase={3} />
      </div>

      <fieldset>
        <legend className="mb-2 text-[12.5px] font-bold text-[#1B2A4E]">What for</legend>
        <div className="flex flex-wrap gap-2">
          {ONLINE_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`min-h-[40px] rounded-full px-3.5 text-[12.5px] font-bold ${category === c ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48]'}`}>
              {SHORT[c] ?? c}
            </button>
          ))}
        </div>
        {category === 'Pledges' && <p className="mt-2 text-[12px] text-[#5C636B]">{pledge ? 'Counts towards your Building fund pledge.' : 'You have no pledge on record; this is recorded as a pledge gift.'}</p>}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[12.5px] font-bold text-[#1B2A4E]">Amount</legend>
        <div className="grid grid-cols-4 gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" aria-pressed={chip === c} onClick={() => { setChip(c); setCustom(''); }} className={`min-h-[44px] rounded-full text-[13px] font-bold tabular-nums ${chip === c ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8] text-[#363F48]'}`}>
              {c}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center rounded-xl border border-[#DDE0E6] bg-white px-3.5 focus-within:border-[#2B4373]">
          <span className="text-[13px] font-bold text-[#5C636B]">GHS</span>
          <input aria-label="Other amount" inputMode="decimal" placeholder="Other amount" value={custom} onChange={(e) => { setCustom(e.target.value); setChip(null); }} className="h-11 w-full bg-transparent px-2 text-[14px] tabular-nums outline-none" />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[12.5px] font-bold text-[#1B2A4E]">Pay with</legend>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={channel === 'momo'} onClick={() => setChannel('momo')} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full text-[13px] font-bold ${channel === 'momo' ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48]'}`}>
            <Smartphone className="h-4 w-4" />
            MoMo
          </button>
          <button type="button" aria-pressed={channel === 'card'} onClick={() => setChannel('card')} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full text-[13px] font-bold ${channel === 'card' ? 'bg-[#1B2A4E] text-white' : 'bg-[#F2F4F8] text-[#363F48]'}`}>
            <CreditCard className="h-4 w-4" />
            Card
          </button>
        </div>
        {channel === 'momo' && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {MOMO_NETWORKS.map((n) => (
                <button key={n} type="button" aria-pressed={network === n} onClick={() => setNetwork(n)} className={`min-h-[40px] rounded-full text-[12px] font-bold ${network === n ? 'bg-[#2B4373] text-white' : 'bg-[#F2F4F8] text-[#363F48]'}`}>
                  {n}
                </button>
              ))}
            </div>
            <input aria-label="MoMo number" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 w-full rounded-xl border border-[#DDE0E6] px-3.5 text-[14px] tabular-nums outline-none focus:border-[#2B4373]" />
          </div>
        )}
      </fieldset>

      {error && <p role="alert" className="text-[12.5px] font-semibold text-[#B03A33]">{error}</p>}
      <button type="button" onClick={give} className="min-h-[48px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E]">
        Give {amount ? fmtGhs(amount) : ''}
      </button>
      <p className="flex items-start gap-1.5 text-[11.5px] text-[#8A919A]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Processed by {ONLINE_PROVIDER.name} (provider to confirm: {ONLINE_PROVIDER.name}, {ONLINE_PROVIDER.alternatives.join(' or ')}). Your gift goes to {LEDGERS.find((l) => l.id === ledgerId)!.name}.
      </p>
    </div>
  );
}
