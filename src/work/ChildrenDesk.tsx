import { useState } from 'react';
import { Baby, Delete, Search } from 'lucide-react';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { ChildProfile, SAMPLE_CHILDREN, roomForAge } from '../data/attendanceData';
import { Button, EmptyState, StatusPill } from '../components/pwa';
import { card, field } from '../components/member/memberUi';
import { ResultCard, at12 } from './UsherDesk';

type Result = { tone: 'ok' | 'wait' | 'stop'; title: string; detail: string };

/** 4 digit pad, 64px keys, for the pickup code. */
export function NumberPad({ value, max, onChange }: { value: string; max: number; onChange: (v: string) => void }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return (
    <div className="grid grid-cols-3 gap-2" data-number-pad>
      {keys.map((k, i) =>
        k === '' ? <span key="gap" /> : (
          <button key={k} type="button" onClick={() => onChange(k === 'del' ? value.slice(0, -1) : (value + k).slice(0, max))} aria-label={k === 'del' ? 'Delete' : k} className="p-press flex min-h-16 items-center justify-center rounded-p-card border border-p-line bg-p-card text-p-hero font-bold text-p-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-p-navy" data-key={k}>
            {k === 'del' ? <Delete className="h-6 w-6" aria-hidden="true" /> : k}
          </button>
        ),
      )}
    </div>
  );
}

/** Children's church desk (T6): find the parent, tick the children, hand over the codes; at pickup, type the code. */
export function ChildrenDesk({ view }: { view: 'checkin' | 'pickup' }) {
  const { childCheckIns, checkInChild, releaseChild } = useAttendanceOps();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [given, setGiven] = useState<{ name: string; code: string; room: string }[]>([]);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const inRoom = childCheckIns.filter((c) => !c.pickedUp);

  if (view === 'pickup') {
    const check = () => {
      const r = releaseChild(code);
      setResult(r ? { tone: 'ok', title: `Release ${r.childName}`, detail: `${r.room} · to ${r.guardian}` } : { tone: 'stop', title: 'Do not release', detail: 'That code does not match a child in the rooms. Call the lead.' });
      setCode('');
    };
    return (
      <div className="space-y-4" data-children-pickup>
        <p className="text-p-body text-p-quiet"><strong className="text-p-navy">{inRoom.length}</strong> {inRoom.length === 1 ? 'child' : 'children'} in the rooms</p>
        <div className="flex justify-center gap-3" aria-label="Pickup code" role="img" data-pickup-entry={code}>
          {[0, 1, 2, 3].map((i) => <span key={i} className={`flex h-16 w-14 items-center justify-center rounded-p-card border-2 text-p-hero font-bold text-p-navy ${code[i] ? 'border-p-navy bg-p-card' : 'border-p-line bg-p-field'}`}>{code[i] ?? ''}</span>)}
        </div>
        {result && <ResultCard r={result} />}
        <NumberPad value={code} max={4} onChange={(v) => { setCode(v); setResult(null); }} />
        <Button onClick={check} disabled={code.length !== 4} data-pickup-check>Check code</Button>
      </div>
    );
  }

  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, '');
  const families = term.length >= 2 ? SAMPLE_CHILDREN.filter((c) => c.name.toLowerCase().includes(term) || c.guardians.some((g) => g.name.toLowerCase().includes(term) || (digits.length >= 3 && g.phone.replace(/\D/g, '').includes(digits)))) : [];
  const isIn = (c: ChildProfile) => inRoom.some((r) => r.childId === c.id);
  const go = () => {
    const kids = families.filter((c) => picked.includes(c.id));
    const guardian = kids[0]?.guardians.find((g) => g.name.toLowerCase().includes(term))?.name ?? kids[0]?.guardians[0]?.name ?? '';
    setGiven(kids.map((c) => { const r = checkInChild({ childId: c.id, childName: c.name, guardian, room: roomForAge(c.age) }); return { name: c.name, code: r.code, room: r.room }; }));
    setPicked([]);
    setQ('');
  };

  return (
    <div className="space-y-4" data-children-desk>
      <p className="text-p-body text-p-quiet"><strong className="text-p-navy">{inRoom.length}</strong> in the rooms now</p>
      {given.length > 0 && (
        <section className="space-y-2" aria-label="Pickup codes" data-desk-codes>
          {given.map((g) => (
            <div key={g.code} className="flex items-center justify-between rounded-p-card bg-p-navy p-4 text-p-on-navy">
              <div className="min-w-0"><p className="text-p-lead font-semibold">{g.name}</p><p className="text-p-label text-p-on-navy-quiet">{g.room}</p></div>
              <p className="text-right"><span className="block text-p-label text-p-on-navy-quiet">Pickup code</span><span className="text-p-hero font-bold tracking-widest text-p-lemon" data-desk-code>{g.code}</span></p>
            </div>
          ))}
          <p className="text-p-label font-medium text-p-quiet">Give the parent these codes. The child goes home only with the code.</p>
        </section>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-p-quiet" aria-hidden="true" />
        <label htmlFor="cd-q" className="sr-only">Parent or child name, or phone</label>
        <input id="cd-q" value={q} onChange={(e) => { setQ(e.target.value); setPicked([]); setGiven([]); }} className={`${field} min-h-14 pl-12`} placeholder="Parent, child or phone" autoComplete="off" />
      </div>
      {families.length > 0 && (
        <ul className="space-y-2">
          {families.map((c) => {
            const already = isIn(c);
            const on = picked.includes(c.id);
            return (
              <li key={c.id}>
                <button type="button" disabled={already} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])} className={`p-press flex min-h-16 w-full items-center gap-3 rounded-p-card border-2 p-3 text-left disabled:opacity-60 ${on ? 'border-p-navy bg-p-soft-blue' : 'border-p-line bg-p-card'}`} data-desk-child={c.id}>
                  <Baby className="h-6 w-6 shrink-0 text-p-navy" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-p-lead font-semibold text-p-navy">{c.name}</span>
                    <span className="block text-p-label font-medium text-p-quiet">Age {c.age} · {roomForAge(c.age)} · {c.guardians.map((g) => g.name).join(', ')}</span>
                  </span>
                  {already ? <StatusPill tone="ok">In</StatusPill> : c.allergies ? <StatusPill tone="wait">Allergy: {c.allergies}</StatusPill> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {term.length >= 2 && !families.length && <EmptyState art="children" title="No child found" detail="Register the child on the full system first." />}
      {picked.length > 0 && <Button onClick={go} data-desk-go>Check in {picked.length} {picked.length === 1 ? 'child' : 'children'}</Button>}
      {!term && !given.length && inRoom.length > 0 && (
        <div className={`${card} divide-y divide-p-line px-4`}>
          {inRoom.slice(0, 8).map((r) => <p key={r.code} className="flex min-h-14 items-center justify-between gap-3 py-2 text-p-body"><span className="font-semibold text-p-navy">{r.childName}</span><span className="text-p-label text-p-quiet">{r.room} · {at12(r.time)}</span></p>)}
        </div>
      )}
    </div>
  );
}
