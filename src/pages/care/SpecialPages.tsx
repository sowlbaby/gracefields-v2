import { FormEvent, useMemo, useState } from 'react';
import { CheckCircle2, Printer } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { DEMO_USERS, USER_BY_ID } from '../../settings/people';
import { CareCtx, isResidentPastor, visibleCare } from '../../care/access';
import { addToList, canKeepLists, createList, listItems, listLine, listsFor, removeFromList } from '../../care/lists';
import { branchPastors, displayName, homeBranch } from '../../care/requests';
import { assignSpecial, balanceSpecial, finishSession, markPrayed, SpecialRule, specialFor } from '../../care/special';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { PrayerList } from '../../care/types';
import { CCard, NotFound } from './careUi';
import { PrayerMode } from './PrayerMode';

const input = 'h-11 w-full rounded-[12px] border border-[#DDE0E6] bg-white px-3 text-[13.5px] text-[#1B2A4E] focus:outline-none focus:ring-2 focus:ring-[#A6CE39]';
const btnMain = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#A6CE39] px-5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]';
const btnGhost = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#DDE0E6] bg-white px-4 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#F4F6FA] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A6CE39]';
const fmtLong = (d: string) => new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  return { user, store, ctx };
}

/* ---------------- PC6: Special Tuesday ---------------- */

export function SpecialTuesdayPage() {
  const { user, store, ctx } = useView();
  const rule = (useSettingValue<string>('prayer.specialDay') ?? 'Last Tuesday') as SpecialRule;
  const branch = homeBranch(user);
  const rp = isResidentPastor(user, branch);
  const sp = useMemo(() => specialFor(user, store, ctx, branch, rule), [user, store, ctx, branch, rule]);
  const pastors = useMemo(() => branchPastors(DEMO_USERS, branch), [branch]);
  const [mode, setMode] = useState(false);
  const [carry, setCarry] = useState<'next' | 'owner'>('next');
  const [message, setMessage] = useState('');
  const run = <T,>(res: { ok: true; store: typeof store; value: T } | { ok: false; why: string }, done: (v: T) => string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done(res.value));
  };
  const mine = sp.requests.filter((r) => !sp.done.includes(r.id) && (rp || r.specialPastorId === user.id || r.ownerId === user.id));
  const canPray = (id: string) => {
    const r = sp.requests.find((x) => x.id === id);
    return !!r && (rp || r.specialPastorId === user.id || r.ownerId === user.id);
  };

  return (
    <div className="space-y-6" data-special>
      <CCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold text-[#1B2A4E]">Special Tuesday</h1>
            <p className="mt-1 text-[14px] text-[#5C636B]" data-special-date>
              {fmtLong(sp.date)} · {sp.daysLeft === 0 ? 'today' : sp.daysLeft === 1 ? '1 day left' : `${sp.daysLeft} days left`} · {sp.requests.length} {sp.requests.length === 1 ? 'request' : 'requests'}, {sp.done.length} prayed for
            </p>
          </div>
          <button type="button" onClick={() => setMode(true)} className={btnMain} disabled={!mine.length} data-open-prayer-mode>
            Open Prayer mode
          </button>
        </div>
        {message && (
          <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status" data-special-message>
            {message}
          </p>
        )}
      </CCard>

      <CCard
        title="Requests for this session"
        action={
          rp && sp.requests.some((r) => !r.specialPastorId) ? (
            <button type="button" className={btnGhost} onClick={() => run(balanceSpecial(user, branch, pastors, readCare(), ctx, rule), (n) => `Shared out ${n} ${n === 1 ? 'request' : 'requests'}.`)} data-balance>
              Balance the load
            </button>
          ) : undefined
        }
      >
        {sp.requests.length ? (
          <ul className="divide-y divide-[#EEF0F4]">
            {sp.requests.map((r) => {
              const done = sp.done.includes(r.id);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3" data-special-row={r.ref}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold text-[#1B2A4E]">{displayName(user, r, ctx)}</span>
                    <span className="block truncate text-[12.5px] text-[#5C636B]">
                      {r.category} · {r.specialPastorId ? USER_BY_ID[r.specialPastorId]?.name : 'No pastor yet'}
                    </span>
                  </span>
                  {rp && !done && (
                    <select aria-label={`Pastor for ${r.ref}`} className={`${input} w-[200px]`} value={r.specialPastorId ?? ''} onChange={(e) => e.target.value && run(assignSpecial(user, readCare().requests.find((x) => x.id === r.id)!, e.target.value, readCare(), ctx), () => 'Pastor set.')} data-special-assign>
                      <option value="">Choose a pastor</option>
                      {pastors.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {done ? (
                    <span className="inline-flex h-11 items-center gap-1.5 text-[13px] font-bold text-[#3F5D0A]" data-special-done>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Prayed
                    </span>
                  ) : (
                    canPray(r.id) && (
                      <button type="button" className={btnGhost} onClick={() => run(markPrayed(user, readCare().requests.find((x) => x.id === r.id)!, readCare(), ctx, rule), () => 'Recorded.')} data-mark-prayed>
                        Mark prayed
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">No special requests yet. Add one from a request with “Add to Special Tuesday”.</p>
        )}
      </CCard>

      {rp && sp.requests.length > 0 && (
        <CCard title="Finish the session">
          <p className="text-[14px] text-[#5C636B]">Requests not prayed for are never dropped. Choose where they go.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Unfinished requests">
            {(
              [
                ['next', 'Move to the next session'],
                ['owner', 'Return to their owner with a next step'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={carry === v} onClick={() => setCarry(v)} className={`min-h-[56px] rounded-[14px] border px-4 text-left text-[14px] font-bold ${carry === v ? 'border-[#1B2A4E] bg-[#F4F6FA] text-[#1B2A4E]' : 'border-[#DDE0E6] text-[#363F48]'}`} data-carry={v}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className={`${btnGhost} mt-4`} onClick={() => run(finishSession(user, branch, carry, readCare(), ctx, rule), (v) => `Session finished: ${v.prayed} prayed for, ${v.moved} ${carry === 'next' ? 'moved to the next session' : 'returned to their owner'}.`)} data-finish>
            Finish session
          </button>
        </CCard>
      )}

      {mode && (
        <PrayerMode
          items={mine.map((r) => ({ id: r.id, title: `${r.category} · ${displayName(user, r, ctx)}`, text: r.text }))}
          onClose={() => setMode(false)}
          onPrayed={(id) => {
            const res = markPrayed(user, readCare().requests.find((x) => x.id === id)!, readCare(), ctx, rule);
            if (res.ok) writeCare(res.store);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- PC7: prayer lists ---------------- */

function PrintSheet({ list, lines, by, onClose }: { list: PrayerList; lines: { title: string; text: string }[]; by: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[200] overflow-y-auto bg-white p-8" role="dialog" aria-modal="true" aria-label="Print prayer list" data-print-sheet>
      <style>{`@media print { body * { visibility: hidden; } [data-print-sheet], [data-print-sheet] * { visibility: visible; } [data-print-sheet] { position: absolute; inset: 0; } [data-print-hide] { display: none; } }`}</style>
      <div className="mx-auto max-w-[720px]">
        <div className="flex flex-wrap justify-end gap-2" data-print-hide>
          <button type="button" onClick={() => window.print()} className={btnMain}>
            <Printer className="h-4 w-4" aria-hidden="true" /> Print
          </button>
          <button type="button" onClick={onClose} className={btnGhost}>
            Close
          </button>
        </div>
        <h1 className="mt-6 text-[22px] font-bold text-[#1B2A4E]">{list.name}</h1>
        <p className="mt-1 text-[13px] font-bold text-[#363F48]" data-print-footer>
          Printed by {by} · Not valid after {fmtLong(list.expiresOn)} · Destroy after use
        </p>
        <ol className="mt-6 space-y-4">
          {lines.map((l, i) => (
            <li key={i} className="border-b border-[#DDE0E6] pb-3">
              <p className="text-[14px] font-bold text-[#1B2A4E]">{l.title}</p>
              <p className="mt-1 text-[14px] text-[#363F48]">{l.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function PrayerListPage() {
  const { user, store, ctx } = useView();
  const lists = useMemo(() => listsFor(user, store, ctx), [user, store, ctx]);
  const [openId, setOpenId] = useState<string>('');
  const open = lists.find((l) => l.id === openId) ?? lists[0];
  const items = useMemo(() => (open ? listItems(user, open, store, ctx) : []), [user, open, store, ctx]);
  const addable = useMemo(() => (open ? visibleCare(user, store.requests, ctx).filter((r) => r.privacy === 'team' && r.status !== 'Closed' && !open.items.includes(r.id)) : []), [user, store.requests, ctx, open]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PrayerList['kind']>('GEM');
  const [expires, setExpires] = useState('');
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState(false);
  const [print, setPrint] = useState(false);
  if (!canKeepLists(user, ctx)) return <NotFound />;

  const create = (e: FormEvent) => {
    e.preventDefault();
    const res = createList(user, { name, kind, expiresOn: expires }, readCare(), ctx);
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setOpenId(res.value.id);
    setName('');
    setExpires('');
    setMessage('List created.');
  };
  const lines = items.map(listLine);

  return (
    <div className="space-y-6" data-prayer-lists>
      <CCard title="Prayer lists">
        <p className="text-[14px] text-[#5C636B]">Only Prayer team requests can go on a list. Each line shows the category and first name, or no name if the person asked.</p>
        {lists.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Lists">
            {lists.map((l) => (
              <button key={l.id} type="button" role="tab" aria-selected={open?.id === l.id} onClick={() => setOpenId(l.id)} className={`h-11 rounded-full px-4 text-[13px] font-bold ${open?.id === l.id ? 'bg-[#1B2A4E] text-white' : 'bg-[#F4F6FA] text-[#363F48]'}`} data-list-tab={l.name}>
                {l.name}
              </button>
            ))}
          </div>
        )}
        {message && (
          <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">
            {message}
          </p>
        )}
      </CCard>

      {open && (
        <CCard
          title={open.name}
          action={
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnMain} disabled={!items.length} onClick={() => setMode(true)} data-list-prayer-mode>
                Prayer mode
              </button>
              <button type="button" className={btnGhost} disabled={!items.length} onClick={() => setPrint(true)} data-list-print>
                <Printer className="h-4 w-4" aria-hidden="true" /> Print
              </button>
            </div>
          }
          data-list={open.id}
        >
          <p className="text-[12.5px] text-[#8A919A]">
            {open.kind} · expires {fmtLong(open.expiresOn)}
          </p>
          {items.length ? (
            <ul className="mt-3 divide-y divide-[#EEF0F4]">
              {items.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3" data-list-item>
                  <span className="text-[14px] font-bold text-[#1B2A4E]">{listLine(r).title}</span>
                  <button type="button" className={btnGhost} onClick={() => {
                    const res = removeFromList(user, open.id, r.id, readCare(), ctx);
                    if (res.ok) writeCare(res.store);
                  }}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[14px] text-[#5C636B]">Nothing on this list yet.</p>
          )}
          {addable.length > 0 && (
            <label className="mt-4 block text-[12px] font-bold text-[#5C636B]">
              Add a Prayer team request
              <select className={`${input} mt-1`} value="" onChange={(e) => {
                const r = readCare().requests.find((x) => x.id === e.target.value);
                const res = r && addToList(user, open.id, r, readCare(), ctx);
                if (res && res.ok) writeCare(res.store);
                else if (res) setMessage(res.why);
              }} data-list-add>
                <option value="">Choose a request</option>
                {addable.map((r) => (
                  <option key={r.id} value={r.id}>
                    {listLine(r).title} · {r.ref}
                  </option>
                ))}
              </select>
            </label>
          )}
        </CCard>
      )}

      <CCard title="New list">
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
          <label className="text-[12px] font-bold text-[#5C636B]">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} className={`${input} mt-1`} placeholder="For example: All Night Prayer, January" required data-list-name />
          </label>
          <label className="text-[12px] font-bold text-[#5C636B]">
            For
            <select value={kind} onChange={(e) => setKind(e.target.value as PrayerList['kind'])} className={`${input} mt-1`}>
              <option>GEM</option>
              <option>All Night Prayer</option>
              <option>Service</option>
            </select>
          </label>
          <label className="text-[12px] font-bold text-[#5C636B]">
            Expires on
            <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className={`${input} mt-1`} required data-list-expires />
          </label>
          <div className="sm:col-span-3">
            <button type="submit" className={btnGhost} data-list-create>
              Create list
            </button>
          </div>
        </form>
      </CCard>

      {mode && <PrayerMode items={items.map((r) => ({ id: r.id, ...listLine(r) }))} onClose={() => setMode(false)} />}
      {print && open && <PrintSheet list={open} lines={lines} by={user.name} onClose={() => setPrint(false)} />}
    </div>
  );
}
