import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Coins, Lock } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useSettings } from '../context/SettingsContext';
import { useFinanceLists, useSettingValue } from '../settings/useProcessRules';
import { COUNTERS, CollectionSheet as Sheet, DEMO_NOW, DENOMINATIONS, SheetRow, UNALLOCATED, denominationTotal, fmtGhs, sheetTotal } from '../data/financeData';
import { SERVICE_INSTANCES } from '../data/attendanceData';
import { BottomSheet, Button, EmptyState, HeroCard, StatusPill, SuccessScreen } from '../components/pwa';
import { ErrorText, card, segBox, segBtn } from '../components/member/memberUi';
import { NumberPad } from './ChildrenDesk';
import { workLink } from './WorkPage';

const LEDGER = 'ahodwo';
const TODAY = DEMO_NOW.slice(0, 10);
const STATUS_TONE = { Counting: 'wait', Signed: 'info', Posted: 'ok' } as const;

/** Today (T1): this desk's sheets for today, and Start a count. */
export function CountHome() {
  const navigate = useNavigate();
  const { sheets, createSheet } = useFinance();
  const { user } = useSettings();
  const today = sheets.filter((s) => s.ledgerId === LEDGER && s.date === TODAY);
  const open = today.find((s) => s.status === 'Counting');
  const start = () => {
    const svc = SERVICE_INSTANCES.find((s) => s.status === 'Open')?.name ?? 'Sunday Service';
    const id = createSheet({ ledgerId: LEDGER, service: svc, date: TODAY, createdBy: user.name });
    navigate(workLink('counter', 'sheet', `&id=${id}`));
  };
  return (
    <div className="space-y-6" data-count-home>
      <HeroCard eyebrow="Counting" title={open ? `${open.service} is being counted` : 'Ready to count'} detail={open ? `${fmtGhs(sheetTotal(open.grid))} so far` : 'Two counters count and sign together.'} art="offering"
        action={open ? <Button block={false} onClick={() => navigate(workLink('counter', 'sheet', `&id=${open.id}`))} data-count-continue>Continue</Button> : <Button block={false} icon={Coins} onClick={start} data-count-start>Start a count</Button>} />
      <section className="space-y-2" aria-label="Today">
        <h2 className="text-p-title font-bold text-p-navy">Today</h2>
        {today.length ? (
          <ul className="space-y-2">
            {today.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => navigate(workLink('counter', 'sheet', `&id=${s.id}`))} className={`${card} p-press flex min-h-16 w-full items-center justify-between gap-3 p-4 text-left`} data-count-sheet={s.id}>
                  <span className="min-w-0"><span className="block text-p-lead font-semibold text-p-navy">{s.service}</span><span className="text-p-label font-medium text-p-quiet">{fmtGhs(sheetTotal(s.grid))}</span></span>
                  <StatusPill tone={STATUS_TONE[s.status]}>{s.status}</StatusPill>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`${card} p-4 text-p-body text-p-quiet`}>No sheets yet today.</p>
        )}
      </section>
      <p className="text-p-label font-medium text-p-quiet">The treasurer posts signed sheets from the full system.</p>
    </div>
  );
}

type Part = 'notes' | 'amounts' | 'sign';
type Edit = { kind: 'note'; note: (typeof DENOMINATIONS)[number] } | { kind: 'coins' } | { kind: 'cell'; row: SheetRow; method: string };

/** Collection sheet (T6): count the notes, enter amounts by category, then both counters sign with their PIN. */
export function CollectionSheet() {
  const navigate = useNavigate();
  const { sheets, updateSheet } = useFinance();
  const twoCounters = useSettingValue<boolean>('finance.twoCounters', LEDGER);
  const { incomeAll, methods } = useFinanceLists(LEDGER);
  const id = useSearchParams()[0].get('id');
  // Keep the sheet that was opened, so it still shows once it is signed.
  const [openId] = useState(() => id ?? sheets.find((s) => s.ledgerId === LEDGER && s.date === TODAY && s.status === 'Counting')?.id);
  const sheet = sheets.find((s) => s.id === openId);
  const [part, setPart] = useState<Part>('notes');
  const [edit, setEdit] = useState<Edit | null>(null);
  const [typed, setTyped] = useState('');
  if (!sheet) return <EmptyState art="offering" title="No count open" detail="Start a count from Today." action={<Button tone="navy" onClick={() => navigate(workLink('counter', 'home'))}>Today</Button>} />;
  if (sheet.status !== 'Counting')
    return <SuccessScreen fill={false} title={sheet.status === 'Posted' ? 'Posted' : 'Signed'} detail={`${sheet.service} · ${fmtGhs(sheetTotal(sheet.grid))}. ${sheet.status === 'Signed' ? 'The treasurer posts it next.' : ''}`} action={<Button tone="navy" onClick={() => navigate(workLink('counter', 'home'))}>Back to today</Button>} />;

  const locked = sheet.counters.some(Boolean);
  const d = sheet.denominations ?? { notes: {}, coins: 0 };
  const counted = denominationTotal(d);
  const cash = sheetTotal(sheet.grid, 'Cash');
  const total = sheetTotal(sheet.grid);
  const unallocated = Object.values(sheet.grid[UNALLOCATED] ?? {}).reduce((a, v) => a + (v ?? 0), 0);
  const rows: SheetRow[] = [...incomeAll.filter((c) => (sheet.grid[c as SheetRow] ? true : ['General offerings', 'Tithes', 'Thanksgiving'].includes(c))), UNALLOCATED] as SheetRow[];
  const cols = methods.filter((m) => m === 'Cash' || m === 'MoMo');

  const openPad = (e: Edit) => {
    if (locked) return;
    setEdit(e);
    setTyped(e.kind === 'note' ? String(d.notes[e.note] ?? '') : e.kind === 'coins' ? (d.coins ? String(d.coins / 100) : '') : String((sheet.grid[e.row]?.[e.method] ?? 0) / 100 || ''));
  };
  const save = () => {
    if (!edit) return;
    const n = Number(typed || 0);
    if (edit.kind === 'note') updateSheet(sheet.id, { denominations: { ...d, notes: { ...d.notes, [edit.note]: n } } });
    else if (edit.kind === 'coins') updateSheet(sheet.id, { denominations: { ...d, coins: n * 100 } });
    else updateSheet(sheet.id, { grid: { ...sheet.grid, [edit.row]: { ...(sheet.grid[edit.row] ?? {}), [edit.method]: n * 100 } } });
    setEdit(null);
  };

  return (
    <div className="space-y-4" data-collection-sheet={sheet.id}>
      <div className="rounded-p-hero bg-p-navy p-5 text-p-on-navy" aria-live="polite">
        <p className="text-p-label font-bold text-p-on-navy-quiet">{sheet.service} · running total</p>
        <p className="text-p-hero font-bold text-p-lemon" data-sheet-total>{fmtGhs(total)}</p>
        <p className="text-p-label text-p-on-navy-quiet">Cash {fmtGhs(cash)} · notes counted {fmtGhs(counted)}</p>
      </div>
      <div className={segBox.replace("grid-cols-2", "grid-cols-3")} role="tablist" aria-label="Part">
        {([['notes', 'Notes'], ['amounts', 'Amounts'], ['sign', 'Sign']] as [Part, string][]).map(([p, l]) => <button key={p} type="button" role="tab" aria-selected={part === p} onClick={() => setPart(p)} className={segBtn(part === p)} data-sheet-part={p}>{l}</button>)}
      </div>
      {locked && part !== 'sign' && <p className="flex items-center gap-2 text-p-label font-semibold text-p-quiet"><Lock className="h-4 w-4" aria-hidden="true" />Locked while counters sign.</p>}

      {part === 'notes' && (
        <div className="grid grid-cols-2 gap-2">
          {DENOMINATIONS.map((v) => (
            <button key={v} type="button" onClick={() => openPad({ kind: 'note', note: v })} disabled={locked} className={`${card} p-press flex min-h-16 items-center justify-between px-4 text-left disabled:opacity-70`} data-note={v}>
              <span className="text-p-lead font-bold text-p-navy">GHS {v}</span>
              <span className="text-right"><span className="block text-p-lead font-bold text-p-navy">× {d.notes[v] ?? 0}</span><span className="text-p-label text-p-quiet">{fmtGhs((d.notes[v] ?? 0) * v * 100)}</span></span>
            </button>
          ))}
          <button type="button" onClick={() => openPad({ kind: 'coins' })} disabled={locked} className={`${card} p-press col-span-2 flex min-h-16 items-center justify-between px-4 disabled:opacity-70`} data-note="coins">
            <span className="text-p-lead font-bold text-p-navy">Coins</span><span className="text-p-lead font-bold text-p-navy">{fmtGhs(d.coins)}</span>
          </button>
        </div>
      )}

      {part === 'amounts' && (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row} className={`${card} p-3`}>
              <p className="mb-2 text-p-body font-semibold text-p-navy">{row}</p>
              <div className="grid grid-cols-2 gap-2">
                {cols.map((m) => (
                  <button key={m} type="button" onClick={() => openPad({ kind: 'cell', row, method: m })} disabled={locked} className="p-press flex min-h-12 items-center justify-between rounded-p-ctl bg-p-field px-3 disabled:opacity-70" data-cell={`${row}|${m}`}>
                    <span className="text-p-label font-semibold text-p-quiet">{m}</span>
                    <span className="text-p-body font-bold text-p-navy">{fmtGhs(sheet.grid[row]?.[m] ?? 0)}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {part === 'sign' && <SignOff sheet={sheet} two={twoCounters} block={total === 0 ? 'Enter the amounts first' : cash !== counted ? `Cash (${fmtGhs(cash)}) must match the notes counted (${fmtGhs(counted)})` : ''} unallocated={unallocated} onSign={(counters) => updateSheet(sheet.id, { counters, status: (twoCounters ? counters.every(Boolean) : counters.some(Boolean)) ? 'Signed' : 'Counting' })} onClear={() => updateSheet(sheet.id, { counters: [null, null], status: 'Counting' })} />}

      {edit && (
        <BottomSheet open title={edit.kind === 'note' ? `How many GHS ${edit.note} notes?` : edit.kind === 'coins' ? 'Coins in cedis' : `${edit.row} · ${edit.method} in cedis`} onClose={() => setEdit(null)}>
          <div className="space-y-4" data-sheet-pad>
            <p className="rounded-p-card bg-p-field py-4 text-center text-p-hero font-bold text-p-navy" data-pad-value>{edit.kind === 'note' ? typed || '0' : `GHS ${typed || '0'}`}</p>
            <NumberPad value={typed} max={edit.kind === 'note' ? 4 : 7} onChange={setTyped} />
            <Button onClick={save} data-pad-save>Save</Button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

/** Two different counters, each with their own PIN. Signing locks the amounts. */
function SignOff({ sheet, two, block, unallocated, onSign, onClear }: { sheet: Sheet; two: boolean; block: string; unallocated: number; onSign: (c: Sheet['counters']) => void; onClear: () => void }) {
  const crew = COUNTERS[LEDGER];
  const slots = two ? [0, 1] : [0];
  const [slot, setSlot] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const other = slot === null ? undefined : sheet.counters[slot === 0 ? 1 : 0]?.name;
  const sign = () => {
    const c = crew.find((x) => x.name === name);
    if (!c) return setError('Choose who is signing.');
    if (name === other) return setError('The second counter must be a different person.');
    if (pin !== c.pin) { setPin(''); return setError('Wrong PIN.'); }
    const counters: Sheet['counters'] = [...sheet.counters];
    counters[slot!] = { name, at: new Date(Math.max(Date.now(), Date.parse(DEMO_NOW))).toISOString() };
    onSign(counters);
    setSlot(null); setName(''); setPin(''); setError('');
  };
  return (
    <div className="space-y-3" data-sign-off>
      {unallocated > 0 && <p className="rounded-p-card bg-p-wait-soft p-3 text-p-label font-semibold text-p-navy">{fmtGhs(unallocated)} is not yet in a category. The treasurer allocates it before posting.</p>}
      {block && <ErrorText>{block}</ErrorText>}
      {slots.map((i) => {
        const s = sheet.counters[i];
        return (
          <div key={i} className={`${card} flex min-h-16 items-center justify-between gap-3 p-4`} data-counter-slot={i}>
            <div className="min-w-0"><p className="text-p-label font-bold text-p-quiet">Counter {i + 1}</p><p className="text-p-lead font-semibold text-p-navy">{s ? s.name : 'Not signed'}</p></div>
            {s ? <CheckCircle2 className="h-7 w-7 text-p-ok" aria-label="Signed" /> : <Button block={false} disabled={!!block} onClick={() => setSlot(i)} data-counter-sign={i}>Sign</Button>}
          </div>
        );
      })}
      {sheet.counters.some(Boolean) && <Button tone="ghost" onClick={onClear} data-sign-clear>Clear signatures to edit</Button>}
      {slot !== null && (
        <BottomSheet open title={`Counter ${slot + 1} signs`} onClose={() => setSlot(null)}>
          <div className="space-y-4" data-sign-sheet>
            <div className="space-y-2" role="radiogroup" aria-label="Who is signing">
              {crew.map((c) => <button key={c.name} type="button" role="radio" aria-checked={name === c.name} disabled={c.name === other} onClick={() => { setName(c.name); setError(''); }} className={`p-press flex min-h-12 w-full items-center rounded-p-ctl border-2 px-4 text-p-body font-semibold disabled:opacity-40 ${name === c.name ? 'border-p-navy bg-p-soft-blue text-p-navy' : 'border-p-line bg-p-card text-p-navy'}`} data-signer={c.name}>{c.name}</button>)}
            </div>
            <div className="flex justify-center gap-3" aria-label="PIN" role="img">{[0, 1, 2, 3].map((k) => <span key={k} className={`h-4 w-4 rounded-full ${pin[k] ? 'bg-p-navy' : 'bg-p-line'}`} />)}</div>
            <NumberPad value={pin} max={4} onChange={(v) => { setPin(v); setError(''); }} />
            <ErrorText>{error}</ErrorText>
            <Button onClick={sign} disabled={pin.length !== 4} data-sign-confirm>Sign</Button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
