import { FormEvent, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Percent,
  ScanLine,
  RotateCcw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar, METHOD_ICONS } from '../components/attendance/attendanceUi';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { EmptyState, Modal } from '../components/ui';
import { CheckInPerson, useServiceSession } from '../context/AttendanceContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { usePeople } from '../context/PeopleContext';
import { SERVICE_INSTANCES, SessionCheckIn, serviceById } from '../data/attendanceData';

interface DeskPerson extends CheckInPerson {
  key: string;
  branch: string;
  memberNo?: string;
}

const MAX_RESULTS = 9;

export function UsherDeskPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { role } = useAuthRole();
  const { people } = usePeople();
  const openServices = SERVICE_INSTANCES.filter((s) => s.status === 'Open');
  const svc = serviceById(searchParams.get('service') ?? undefined) ?? openServices[0];
  const session = useServiceSession(svc);
  const { closed, counts, present, checkIns, notCheckedIn, findCheckIn } = session;

  const [query, setQuery] = useState('');
  const [scanOpen, setScanOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'warn'; undoId?: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = (msg: string, tone: 'ok' | 'warn' = 'ok', undoId?: string) => {
    window.clearTimeout(toastTimer.current);
    setToast({ msg, tone, undoId });
    // Leave undoable toasts up longer so there is time to react.
    toastTimer.current = window.setTimeout(() => setToast(null), undoId ? 6000 : 2600);
  };

  // Everyone the desk can find: expected members, people already in, and the directory.
  const pool = useMemo<DeskPerson[]>(() => {
    const seen = new Set<string>();
    const list: DeskPerson[] = [];
    const add = (p: DeskPerson) => {
      const k = p.name.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      list.push(p);
    };
    notCheckedIn.forEach((m) =>
      add({ key: m.id, name: m.name, initials: m.initials, group: m.group, phone: m.phone, branch: svc?.branch ?? '' }),
    );
    checkIns.forEach((c) =>
      add({ key: c.id, name: c.name, initials: c.initials, group: c.group, phone: c.phone, branch: svc?.branch ?? '' }),
    );
    people
      .filter((p) => p.membershipStatus !== 'Deceased' && p.ageBand !== 'Child')
      .forEach((p) =>
        add({
          key: p.id,
          name: p.fullName,
          initials: p.initials,
          group: p.homecell || p.department || p.membershipStatus,
          phone: p.phone,
          branch: p.branchName,
          memberNo: p.membershipNo,
        }),
      );
    return list;
  }, [notCheckedIn, checkIns, people, svc]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Nothing typed yet: show who is still expected, so most check ins are one tap.
      const expected = new Set(notCheckedIn.map((m) => m.name.toLowerCase()));
      return pool.filter((p) => expected.has(p.name.toLowerCase())).slice(0, MAX_RESULTS);
    }
    const digits = q.replace(/\D/g, '');
    return pool
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (digits.length >= 3 && (p.phone ?? '').replace(/\D/g, '').includes(digits)) ||
          (p.memberNo ?? '').toLowerCase().includes(q),
      )
      .slice(0, MAX_RESULTS);
  }, [query, pool, notCheckedIn]);

  if (!svc) {
    return (
      <div className="space-y-6 pb-10">
        <AttendanceHeroCard title="Usher desk" subtitle="No service is open right now" />
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="No open service"
          description="The desk opens with the next check in window."
          action={
            <button
              type="button"
              onClick={() => navigate('/attendance')}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
            >
              Back to Overview
            </button>
          }
        />
      </div>
    );
  }

  const canCheckIn = svc.status === 'Open' && !closed;
  const pct = svc.expected ? Math.round((present / svc.expected) * 100) : 0;

  const handleCheckIn = (person: CheckInPerson) => {
    const result = session.checkIn(person, 'Usher desk', role.personaName);
    if (result.ok) {
      showToast(`${person.name} checked in`, 'ok', result.entry.id);
      setQuery('');
      searchRef.current?.focus();
    } else if (result.reason === 'duplicate') {
      showToast(`${person.name} already checked in at ${result.existing.time}`, 'warn');
    } else {
      showToast('Session is closed', 'warn');
    }
  };

  /** Only desk check ins can be reversed here; self check ins and roll call belong to their owners. */
  const canUndo = (entry: SessionCheckIn) => canCheckIn && entry.method === 'Usher desk';

  const handleUndo = (entry: SessionCheckIn) => {
    if (session.undoCheckIn(entry.id, role.personaName)) {
      showToast(`Undone · ${entry.name} is not checked in`);
    } else {
      showToast('Could not undo. The session may be closed.', 'warn');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const open = results.filter((r) => !findCheckIn(r.name));
    if (open.length === 1) handleCheckIn(open[0]);
  };

  const handleScan = () => {
    const next = notCheckedIn[0];
    setScanOpen(false);
    if (!next) {
      showToast('Card already used for this service', 'warn');
      return;
    }
    handleCheckIn({ name: next.name, initials: next.initials, group: next.group, phone: next.phone });
  };

  const kpis = [
    { label: `Present of ${svc.expected.toLocaleString('en-GH')}`, value: present, icon: Users, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'At usher desks', value: counts.usher, icon: ScanLine, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    { label: 'Check in rate', value: `${pct}%`, icon: Percent, tint: 'bg-[#E3F4F2] text-[#1D6E66]' },
    { label: 'Check in closes', value: svc.windowCloses, icon: Clock, tint: 'bg-[#FDF1E1] text-[#945B12]' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Usher desk"
        subtitle={`${svc.name} · ${svc.startTime} · ${svc.branch}`}
        status={
          canCheckIn ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3BA776]/25 px-3 py-1 text-xs font-bold text-white">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A6CE39] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#A6CE39]" />
              </span>
              Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
              <Lock className="h-3 w-3" />
              Closed
            </span>
          )
        }
        overlapBelow
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4" aria-live="polite">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="gf-card gf-card-float flex items-center gap-3.5 p-4 sm:p-5">
            <span className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-[14px] sm:flex ${kpi.tint}`}>
              <kpi.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[28px] font-extrabold leading-none tabular-nums text-[#1B2A4E]">
                {typeof kpi.value === 'number' ? kpi.value.toLocaleString('en-GH') : kpi.value}
              </p>
              <p className="mt-1 text-[12px] font-semibold leading-tight text-[#8A919A]">{kpi.label}</p>
            </div>
          </div>
        ))}
      </section>

      {!canCheckIn && (
        <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-[#DDE0E6] bg-white px-5 py-3 text-[13px] font-semibold text-[#1B2A4E]">
          <Lock className="h-4 w-4 text-[#5C636B]" />
          Session closed. Reopen it from the service page to keep checking people in.
        </div>
      )}

      {/* Search + scan */}
      <section className="gf-card p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 lg:flex-row">
          <label className="relative block flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-5 h-6 w-6 -translate-y-1/2 text-[#8A919A]" />
            <input
              ref={searchRef}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, phone or member number"
              aria-label="Search name, phone or member number"
              className="h-16 w-full rounded-[18px] border-2 border-[#DDE0E6] bg-[#F7F8FB] pr-14 pl-14 text-[20px] font-semibold text-[#1B2A4E] outline-none transition-colors placeholder:font-medium placeholder:text-[#8A919A] focus:border-[#A6CE39] focus:bg-white"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                className="absolute top-1/2 right-4 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#5C636B] hover:bg-[#EEF1F6]"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </label>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={!canCheckIn}
              onClick={() => setScanOpen(true)}
              className="inline-flex h-16 flex-1 items-center justify-center gap-2.5 rounded-[18px] bg-[#1B2A4E] px-7 text-[16px] font-bold text-white transition-colors hover:bg-[#2B4373] disabled:opacity-40 lg:flex-none"
            >
              <ScanLine className="h-6 w-6" />
              Scan card
            </button>
            <button
              type="button"
              onClick={() => navigate('/visitors/register')}
              className="inline-flex h-16 flex-1 items-center justify-center gap-2.5 rounded-[18px] border-2 border-[#DDE0E6] bg-white px-6 text-[16px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#F7F8FB] lg:flex-none"
            >
              <UserPlus className="h-6 w-6 text-[#2B4373]" />
              Register visitor
            </button>
          </div>
        </form>

        <div className="mt-6 mb-3 flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">{query ? 'Results' : 'Still expected'}</h3>
          <span className="text-[12px] font-semibold text-[#8A919A]">
            {query ? `${results.length} found` : `${notCheckedIn.length} to go`}
          </span>
        </div>

        {results.length === 0 ? (
          <EmptyState
            icon={query ? <Search className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6 text-[#246E4C]" />}
            title={query ? 'No one found' : 'Everyone expected is in'}
            description={query ? 'Try a phone number, or register them as a visitor.' : 'Search to check in anyone else.'}
            action={
              query ? (
                <button
                  type="button"
                  onClick={() => navigate('/visitors/register')}
                  className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E]"
                >
                  Register visitor
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((p) => {
              const done = findCheckIn(p.name);
              return (
                <li
                  key={p.key}
                  className={`flex flex-col rounded-[18px] border-2 p-4 transition-colors ${
                    done ? 'border-[#3BA776]/30 bg-[#3BA776]/[0.06]' : 'border-[#E8EBF1] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative">
                      <Avatar initials={p.initials} name={p.name} size={56} />
                      {done && (
                        <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#3BA776] text-white ring-2 ring-white">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold text-[#1B2A4E]">{p.name}</p>
                      <p className="truncate text-[12.5px] text-[#5C636B]">
                        {p.branch} · {p.group}
                      </p>
                      {p.memberNo && <p className="truncate text-[11.5px] tabular-nums text-[#8A919A]">{p.memberNo}</p>}
                    </div>
                  </div>
                  {done ? (
                    <div className="mt-4 flex h-14 items-center justify-between gap-2 rounded-[14px] bg-white/70 pr-1.5 pl-4">
                      <span className="inline-flex min-w-0 items-center gap-2 text-[14px] font-bold text-[#246E4C]">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <span className="truncate">
                          Checked in {done.time}
                          {done.method !== 'Usher desk' && <span className="font-semibold text-[#5C636B]"> · {done.method}</span>}
                        </span>
                      </span>
                      {canUndo(done) && (
                        <button
                          type="button"
                          onClick={() => handleUndo(done)}
                          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[12px] border border-[#DDE0E6] bg-white px-3.5 text-[13.5px] font-bold text-[#1B2A4E] hover:bg-[#F7F8FB]"
                        >
                          <RotateCcw className="h-4 w-4" />
                          Undo
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canCheckIn}
                      onClick={() => handleCheckIn(p)}
                      className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-[14px] bg-[#A6CE39] text-[16px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F] disabled:opacity-40"
                    >
                      <Check className="h-5 w-5" strokeWidth={3} />
                      Present
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Recent check ins strip */}
      <section className="gf-card p-6">
        <CardHeader title="Recent check ins" />
        <ul className="flex gap-3 overflow-x-auto pb-1 gf-no-scrollbar">
          {checkIns.slice(0, 14).map((c) => {
            const Icon = METHOD_ICONS[c.method];
            return (
              <li
                key={c.id}
                className={`flex shrink-0 items-center gap-2.5 rounded-full border border-[#E8EBF1] bg-[#F7F8FB] py-1.5 pr-4 pl-1.5 ${
                  c.id === session.freshId ? 'gf-feed-in' : ''
                }`}
              >
                <Avatar initials={c.initials} name={c.name} size={32} />
                <span className="text-[13px] font-bold whitespace-nowrap text-[#1B2A4E]">{c.name}</span>
                <Icon className="h-3.5 w-3.5 text-[#2B4373]" />
                <span className="text-[12px] font-semibold tabular-nums text-[#8A919A]">{c.time}</span>
                {canUndo(c) && (
                  <button
                    type="button"
                    onClick={() => handleUndo(c)}
                    aria-label={`Undo check in for ${c.name}`}
                    title="Undo"
                    className="-mr-2 flex h-8 w-8 items-center justify-center rounded-full text-[#5C636B] hover:bg-white hover:text-[#1B2A4E]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Card scanner */}
      <Modal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Scan member card"
        description="Hold the card's QR inside the frame"
        icon={<ScanLine className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setScanOpen(false)}
              className="rounded-full bg-[#F2F4F8] px-5 py-2.5 text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#E8ECF5]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleScan}
              className="rounded-full bg-[#A6CE39] px-5 py-2.5 text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
            >
              Simulate scan
            </button>
          </>
        }
      >
        <div className="relative mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-[20px] bg-[#0F1B35]">
          <div className="absolute inset-8 rounded-[16px] border-2 border-dashed border-white/40" />
          {['top-6 left-6 border-t-4 border-l-4', 'top-6 right-6 border-t-4 border-r-4', 'bottom-6 left-6 border-b-4 border-l-4', 'right-6 bottom-6 border-r-4 border-b-4'].map(
            (pos) => (
              <span key={pos} className={`absolute h-10 w-10 rounded-[6px] border-[#A6CE39] ${pos}`} />
            ),
          )}
          <span className="gf-scan-line absolute inset-x-10 h-0.5 bg-[#A6CE39] shadow-[0_0_12px_#A6CE39]" />
          <p className="absolute inset-x-0 bottom-3 text-center text-[11.5px] font-semibold text-white/60">Camera preview</p>
        </div>
      </Modal>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 text-[14px] font-semibold text-white shadow-xl lg:bottom-6 ${
            toast.tone === 'ok' ? 'bg-[#1B2A4E]' : 'bg-[#A42E27]'
          }`}
        >
          <CheckCircle2 className={`h-5 w-5 ${toast.tone === 'ok' ? 'text-[#A6CE39]' : 'text-white'}`} />
          {toast.msg}
          {toast.undoId && (
            <button
              type="button"
              onClick={() => {
                const entry = checkIns.find((c) => c.id === toast.undoId);
                if (entry) handleUndo(entry);
              }}
              className="-mr-2 ml-1 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/14 px-3.5 text-[13px] font-bold text-[#A6CE39] hover:bg-white/22"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
