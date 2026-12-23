import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Check,
  CheckCircle2,
  DoorOpen,
  KeyRound,
  LogOut,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar } from '../components/attendance/attendanceUi';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { CHILDREN_ROOMS, ChildCheckInRecord, ChildProfile, SAMPLE_CHILDREN, roomForAge } from '../data/attendanceData';

type Tab = 'checkin' | 'pickup' | 'rooms';

const TABS: { id: Tab; label: string; icon: typeof Baby }[] = [
  { id: 'checkin', label: 'Check in', icon: Ticket },
  { id: 'pickup', label: 'Pickup', icon: KeyRound },
  { id: 'rooms', label: 'In rooms', icon: DoorOpen },
];

const digits = (s: string) => s.replace(/\D/g, '');

/** Guardians are matched by name or phone; each guardian sees only the children they can drop off. */
function findGuardians(query: string) {
  const q = query.trim().toLowerCase();
  const qd = digits(query);
  if (q.length < 2) return [];
  const map = new Map<string, { name: string; phone: string; children: ChildProfile[] }>();
  SAMPLE_CHILDREN.forEach((child) =>
    child.guardians
      .filter((g) => g.relation !== 'Pickup adult')
      .forEach((g) => {
        const hit = g.name.toLowerCase().includes(q) || (qd.length >= 3 && digits(g.phone).includes(qd));
        if (!hit) return;
        const entry = map.get(g.name) ?? { name: g.name, phone: g.phone, children: [] };
        entry.children.push(child);
        map.set(g.name, entry);
      }),
  );
  return [...map.values()];
}

export function ChildrenCheckInPage() {
  const { childCheckIns, checkInChild, releaseChild } = useAttendanceOps();
  const [tab, setTab] = useState<Tab>('checkin');

  // Check in
  const [query, setQuery] = useState('');
  const [guardian, setGuardian] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [issued, setIssued] = useState<ChildCheckInRecord[]>([]);

  // Pickup
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState<ChildCheckInRecord | null>(null);
  const [codeError, setCodeError] = useState('');
  const [released, setReleased] = useState<ChildCheckInRecord | null>(null);

  const inRoom = childCheckIns.filter((c) => !c.pickedUp);
  const isIn = (childId: string) => inRoom.some((c) => c.childId === childId);
  const guardians = findGuardians(query);
  const activeGuardian = guardians.find((g) => g.name === guardian) ?? (guardians.length === 1 ? guardians[0] : undefined);

  const handleCheckIn = () => {
    if (!activeGuardian) return;
    const records = activeGuardian.children
      .filter((c) => selected.includes(c.id) && !isIn(c.id))
      .map((c) => checkInChild({ childId: c.id, childName: c.name, guardian: activeGuardian.name, room: roomForAge(c.age) }));
    setIssued(records);
    setSelected([]);
  };

  const startOver = () => {
    setIssued([]);
    setQuery('');
    setGuardian(null);
  };

  const handleVerify = (e: FormEvent) => {
    e.preventDefault();
    setReleased(null);
    const match = childCheckIns.find((c) => c.code === code.trim() && !c.pickedUp);
    if (match) {
      setVerified(match);
      setCodeError('');
    } else {
      setVerified(null);
      setCodeError(
        childCheckIns.some((c) => c.code === code.trim())
          ? 'This child has already been picked up.'
          : 'That code does not match any child in a room. Do not release; call the children’s ministry lead.',
      );
    }
  };

  const handleRelease = () => {
    if (!verified) return;
    const done = releaseChild(verified.code);
    setReleased(done);
    setVerified(null);
    setCode('');
  };

  const profileFor = (id: string) => SAMPLE_CHILDREN.find((c) => c.id === id);

  const kpis = [
    { label: 'In rooms now', value: inRoom.length, icon: Baby, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Picked up', value: childCheckIns.length - inRoom.length, icon: LogOut, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Rooms open', value: CHILDREN_ROOMS.length, icon: DoorOpen, tint: 'bg-[#E3F4F2] text-[#1D6E66]' },
    { label: 'Codes issued', value: childCheckIns.length, icon: Ticket, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <div className="gf-no-print">
        <AttendanceHeroCard
          title="Children check in"
          badge="Phase 2"
          subtitle="Guardian drops off, gets a pickup code; the code is verified before release"
          tooltip="Children never check themselves in. Only a matching pickup code releases a child."
          overlapBelow
        />
      </div>

      <section className="gf-no-print relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">{kpi.value}</p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="gf-no-print flex gap-1 overflow-x-auto rounded-full bg-white p-1.5 ring-1 ring-[#E6EAF2] sm:w-fit" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition-colors ${
              tab === t.id ? 'bg-[#1B2A4E] text-white' : 'text-[#5C636B] hover:bg-[#F2F4F8]'
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
            {t.id === 'rooms' && inRoom.length > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] ${tab === t.id ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'bg-[#F2F4F8]'}`}>{inRoom.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* === Check in === */}
      {tab === 'checkin' && issued.length === 0 && (
        <section className="gf-card p-4 sm:p-6">
          <CardHeader title="Find the guardian" />
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-[#8A919A]" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setGuardian(null);
                setSelected([]);
              }}
              placeholder="Guardian name or phone"
              aria-label="Guardian name or phone"
              className="h-14 w-full rounded-[16px] border-2 border-[#DDE0E6] bg-white pr-4 pl-13 text-[17px] text-[#1B2A4E] outline-none focus:border-[#A6CE39]"
            />
          </label>
          {!query && (
            <p className="mt-3 text-[12.5px] text-[#8A919A]">
              Try <button type="button" className="font-bold text-[#2B4373] underline" onClick={() => setQuery('Ama Owusu')}>Ama Owusu</button> or{' '}
              <button type="button" className="font-bold text-[#2B4373] underline" onClick={() => setQuery('0107')}>0107</button>
            </p>
          )}

          {query.trim().length >= 2 && guardians.length === 0 && (
            <p className="mt-6 rounded-[14px] bg-[#F4F6FA] p-5 text-center text-[13px] text-[#5C636B]">
              No guardian found. Register the family at the welcome desk first.
            </p>
          )}

          {guardians.length > 1 && !activeGuardian && (
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {guardians.map((g) => (
                <li key={g.name}>
                  <button
                    type="button"
                    onClick={() => setGuardian(g.name)}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-[#E6EAF2] p-4 text-left hover:border-[#A6CE39]"
                  >
                    <Avatar initials={g.name.split(' ').map((w) => w[0]).join('').slice(0, 2)} name={g.name} size={40} />
                    <span>
                      <span className="block text-[14px] font-bold text-[#1B2A4E]">{g.name}</span>
                      <span className="block text-[12px] text-[#5C636B]">
                        {g.phone} · {g.children.length} {g.children.length === 1 ? 'child' : 'children'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {activeGuardian && (
            <div className="mt-5 space-y-4">
              <div className="flex items-center gap-3 rounded-[14px] bg-[#F7F8FB] p-3">
                <ShieldCheck className="h-5 w-5 text-[#3BA776]" />
                <p className="text-[13px] font-semibold text-[#1B2A4E]">
                  {activeGuardian.name} · {activeGuardian.phone}
                </p>
              </div>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeGuardian.children.map((c) => {
                  const already = isIn(c.id);
                  const on = selected.includes(c.id);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        disabled={already}
                        aria-pressed={on}
                        onClick={() => setSelected((s) => (on ? s.filter((x) => x !== c.id) : [...s, c.id]))}
                        className={`flex w-full items-center gap-3 rounded-[16px] border-2 p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                          on ? 'border-[#A6CE39] bg-[#F1F8E0]/60' : 'border-[#E6EAF2] bg-white hover:border-[#C3CCD9]'
                        }`}
                      >
                        <Avatar initials={c.initials} name={c.name} size={48} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold text-[#1B2A4E]">{c.name}</span>
                          <span className="block text-[12px] text-[#5C636B]">
                            Age {c.age} · {roomForAge(c.age)}
                          </span>
                          {c.allergies && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#E5534B]/10 px-2 py-0.5 text-[11px] font-bold text-[#A42E27]">
                              <AlertTriangle className="h-3 w-3" />
                              {c.allergies}
                            </span>
                          )}
                        </span>
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                            already ? 'bg-[#3BA776]/14 text-[#246E4C]' : on ? 'bg-[#A6CE39] text-[#1B2A4E]' : 'border-2 border-[#DDE0E6]'
                          }`}
                        >
                          {(on || already) && <Check className="h-4 w-4" strokeWidth={3} />}
                        </span>
                      </button>
                      {already && <p className="mt-1 pl-2 text-[11.5px] font-semibold text-[#246E4C]">Already in {roomForAge(c.age)}</p>}
                    </li>
                  );
                })}
              </ul>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={selected.length === 0}
                  onClick={handleCheckIn}
                  className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#A6CE39] px-7 text-[15px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F] disabled:opacity-40"
                >
                  <Ticket className="h-5 w-5" />
                  Check in {selected.length > 1 ? `${selected.length} children` : selected.length === 1 ? '1 child' : ''}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {tab === 'checkin' && issued.length > 0 && (
        <section className="gf-card p-6">
          <div className="gf-no-print mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#3BA776]/14 text-[#246E4C]">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-[17px] font-bold text-[#1B2A4E]">Checked in</h3>
                <p className="text-[12.5px] text-[#5C636B]">Give the guardian the pickup code. It is needed to collect the child.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white"
              >
                <Printer className="h-4 w-4" />
                Print labels
              </button>
              <button
                type="button"
                onClick={startOver}
                className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
              >
                Next family
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {issued.map((r) => {
              const p = profileFor(r.childId);
              return (
                <div key={r.code} className="rounded-[18px] border-2 border-dashed border-[#C3CCD9] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[18px] font-extrabold text-[#1B2A4E]">{r.childName}</p>
                      <p className="text-[12.5px] text-[#5C636B]">
                        {r.room} · {r.time}
                      </p>
                      {p?.allergies && <p className="mt-1 text-[12px] font-bold text-[#A42E27]">⚠ {p.allergies}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-[10.5px] font-bold tracking-[0.14em] text-[#8A919A] uppercase">Pickup code</p>
                      <p data-no-count className="text-[34px] leading-none font-extrabold tracking-[0.12em] tabular-nums text-[#1B2A4E]">{r.code}</p>
                    </div>
                  </div>
                  <p className="mt-4 border-t border-[#EEF1F6] pt-3 text-[12px] text-[#5C636B]">Drop off: {r.guardian}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* === Pickup === */}
      {tab === 'pickup' && (
        <section className="gf-card mx-auto max-w-xl p-6">
          <CardHeader title="Verify pickup code" />
          <form onSubmit={handleVerify} className="flex gap-2">
            <input
              value={code}
              onChange={(e) => {
                setCode(digits(e.target.value).slice(0, 4));
                setCodeError('');
              }}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0000"
              aria-label="Pickup code"
              className="h-16 min-w-0 flex-1 rounded-[16px] border-2 border-[#DDE0E6] bg-white text-center text-[30px] font-extrabold tracking-[0.4em] tabular-nums text-[#1B2A4E] outline-none focus:border-[#A6CE39]"
            />
            <button
              type="submit"
              disabled={code.length !== 4}
              className="min-h-[64px] rounded-[16px] bg-[#1B2A4E] px-6 text-[15px] font-bold text-white disabled:opacity-40"
            >
              Verify
            </button>
          </form>

          {codeError && (
            <div role="alert" className="mt-4 flex items-start gap-3 rounded-[14px] bg-[#E5534B]/10 p-4 text-[13px] font-semibold text-[#A42E27]">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              {codeError}
            </div>
          )}

          {verified && (
            <div className="gf-feed-in mt-5 rounded-[16px] border-2 border-[#3BA776]/40 bg-[#3BA776]/[0.06] p-5">
              <p className="flex items-center gap-2 text-[12px] font-bold tracking-wide text-[#246E4C] uppercase">
                <ShieldCheck className="h-4 w-4" />
                Code matches
              </p>
              <p className="mt-2 text-[20px] font-extrabold text-[#1B2A4E]">{verified.childName}</p>
              <p className="text-[13px] text-[#5C636B]">
                {verified.room} · in since {verified.time}
              </p>
              <p className="mt-3 text-[12px] font-bold text-[#5C636B]">Allowed to collect</p>
              <ul className="mt-1.5 space-y-1">
                {profileFor(verified.childId)?.guardians.map((g) => (
                  <li key={g.name} className="text-[13px] text-[#1B2A4E]">
                    <span className="font-semibold">{g.name}</span> <span className="text-[#8A919A]">· {g.relation} · {g.phone}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleRelease}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
              >
                <LogOut className="h-5 w-5" />
                Release child
              </button>
            </div>
          )}

          {released && (
            <div role="status" className="gf-feed-in mt-5 flex items-center gap-3 rounded-[14px] bg-[#F1F8E0] p-4 text-[13.5px] font-semibold text-[#3F5D0A]">
              <CheckCircle2 className="h-5 w-5" />
              {released.childName} released at {released.pickedUp}
            </div>
          )}

          {inRoom.length === 0 && !verified && !released && (
            <p className="mt-4 text-[12.5px] text-[#8A919A]">No children are in a room yet. Check a child in first to get a code.</p>
          )}
        </section>
      )}

      {/* === In rooms === */}
      {tab === 'rooms' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {CHILDREN_ROOMS.map((room) => {
            const list = childCheckIns.filter((c) => c.room === room);
            return (
              <section key={room} className="gf-card p-5">
                <CardHeader
                  title={room}
                  action={
                    <span className="text-[12px] font-semibold text-[#8A919A]">
                      {list.filter((c) => !c.pickedUp).length} in room
                    </span>
                  }
                />
                {list.length === 0 ? (
                  <p className="py-6 text-center text-[12.5px] text-[#8A919A]">No children yet</p>
                ) : (
                  <ul className="divide-y divide-[#EEF1F6]">
                    {list.map((c) => (
                      <li key={c.code} className="flex items-center gap-3 py-2.5">
                        <Avatar initials={profileFor(c.childId)?.initials ?? '?'} name={c.childName} size={36} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{c.childName}</p>
                          <p className="truncate text-[11.5px] text-[#5C636B]">
                            In {c.time} · {c.guardian} · code ••{c.code.slice(-2)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            c.pickedUp ? 'bg-[#E8ECF5] text-[#5C636B]' : 'bg-[#3BA776]/12 text-[#246E4C]'
                          }`}
                        >
                          {c.pickedUp ? `Out ${c.pickedUp}` : 'In room'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
