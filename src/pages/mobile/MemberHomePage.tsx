import { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  HeartHandshake,
  Home,
  Wallet,
} from 'lucide-react';
import { MobilePreviewFrame } from '../../components/mobile/MobilePreviewFrame';
import { MyGivingCard, useMyGiving } from '../../components/finance/MyGivingCard';
import { usePeople } from '../../context/PeopleContext';
import { fmtGhsShort } from '../../data/financeData';
import {
  FormField,
  ProgressRing,
  StatusPill,
  inputBaseClasses,
} from '../../components/ui';

type MemberTab = 'home' | 'attendance' | 'giving' | 'prayer';

const VISIBILITY_OPTIONS = ['Private', 'Pastoral only', 'Anonymous', 'Public'];

export function MemberHomePage() {
  const [tab, setTab] = useState<MemberTab>('home');
  // The member persona is Kofi Agyemang (p-5).
  const { people } = usePeople();
  const me = people.find((p) => p.id === 'p-5') ?? { id: 'p-5', fullName: 'Kofi Agyemang', membershipNo: '', phone: '055 219 4012', branchId: 'branch-2', branchName: 'Branch 2' };
  const giving = useMyGiving(me);
  const [checkedIn, setCheckedIn] = useState(false);

  const [prayerText, setPrayerText] = useState('');
  const [visibility, setVisibility] = useState('Private');
  const [prayerSent, setPrayerSent] = useState(false);

  const handleSendPrayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prayerText.trim()) return;
    setPrayerSent(true);
    setPrayerText('');
  };

  return (
    <MobilePreviewFrame>
      <div className="flex min-h-[720px] flex-col">
        {/* Top Header */}
        <header className="gf-hero-gradient px-6 pt-8 pb-10 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-white/75">{me.branchName ?? 'Branch 2'} · Sample data</p>
              <h2 className="mt-0.5 text-[20px] font-bold text-white">
                Hi, Kofi
              </h2>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#A6CE39] text-sm font-bold text-[#1B2A4E]">
              KA
            </span>
          </div>
        </header>

        {/* Scrollable Tab Body */}
        <div className="-mt-5 flex-1 space-y-4 px-4 pb-6">
          {tab === 'home' && (
            <>
              {/* Self Check-in Card */}
              <div className="gf-card p-5 text-center">
                <p className="text-xs font-semibold text-[#8A919A]">
                  Multiplied Grace Service · 8:30 AM
                </p>
                {checkedIn ? (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3BA776]/[0.12] text-[#246E4C]">
                      <CheckCircle2 className="h-7 w-7" />
                    </span>
                    <p className="text-[16px] font-bold text-[#1B2A4E]">
                      Checked in
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCheckedIn(true)}
                    className="mt-4 min-h-[50px] w-full rounded-full bg-[#A6CE39] text-[15px] font-bold text-[#1B2A4E]"
                  >
                    Self check in
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTab('attendance')}
                  className="gf-card flex flex-col items-center gap-2 p-4"
                >
                  <ProgressRing value={88} size={56} strokeWidth={5} progressColor="#A6CE39" />
                  <p className="text-[13px] font-bold text-[#1B2A4E]">
                    Attendance
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('giving')}
                  className="gf-card flex flex-col items-center justify-center gap-2 p-4"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8ECF5] text-[#1B2A4E]">
                    <Wallet className="h-6 w-6" />
                  </span>
                  <p className="text-[13px] font-bold tabular-nums text-[#1B2A4E]">
                    {fmtGhsShort(giving.total)}
                  </p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setTab('prayer')}
                className="gf-card flex min-h-[56px] w-full items-center justify-between px-5 py-4"
              >
                <span className="text-[14px] font-bold text-[#1B2A4E]">
                  Send prayer request
                </span>
                <HeartHandshake className="h-5 w-5 text-[#2B4373]" />
              </button>
            </>
          )}

          {tab === 'attendance' && (
            <div className="gf-card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                  My attendance
                </h3>
                <StatusPill label="88%" variant="active" />
              </div>
              {[
                { d: '20 Dec', s: 'Multiplied Grace', st: 'Present' },
                { d: '16 Dec', s: 'Ayeduase Cell', st: 'Present' },
                { d: '13 Dec', s: 'Multiplied Grace', st: 'Present' },
                { d: '06 Dec', s: 'Koinonia Service', st: 'Excused' },
              ].map((row) => (
                <div
                  key={row.d}
                  className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[13px]"
                >
                  <div>
                    <p className="font-bold text-[#1B2A4E]">{row.s}</p>
                    <p className="text-xs text-[#8A919A]">{row.d}</p>
                  </div>
                  <StatusPill
                    label={row.st}
                    variant={row.st === 'Present' ? 'active' : 'warning'}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'giving' && <MyGivingCard person={me} />}

          {tab === 'prayer' && (
            <form onSubmit={handleSendPrayer} className="gf-card space-y-4 p-5">
              <h3 className="text-[16px] font-bold text-[#1B2A4E]">
                Prayer request
              </h3>

              {prayerSent && (
                <div className="rounded-[12px] bg-[#3BA776]/[0.12] px-4 py-3 text-xs font-bold text-[#246E4C]">
                  Sent securely ({visibility}).
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {VISIBILITY_OPTIONS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVisibility(v)}
                    className={`min-h-[44px] rounded-full px-3 text-xs font-bold ${
                      visibility === v
                        ? 'bg-[#1B2A4E] text-white'
                        : 'bg-[#F2F4F8] text-[#363F48]'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>

              <FormField id="mem-prayer" label="Your request" required>
                <textarea
                  id="mem-prayer"
                  rows={4}
                  required
                  value={prayerText}
                  onChange={(e) => setPrayerText(e.target.value)}
                  placeholder="Share how pastors can pray with you..."
                  className={inputBaseClasses}
                />
              </FormField>

              <button
                type="submit"
                className="min-h-[48px] w-full rounded-full bg-[#A6CE39] text-[14px] font-bold text-[#1B2A4E]"
              >
                Send request
              </button>
            </form>
          )}
        </div>

        {/* Bottom Tab Bar (44px+ targets) */}
        <nav
          aria-label="Member portal tabs"
          className="grid grid-cols-4 bg-white px-2 py-2"
          style={{ boxShadow: '0 -6px 20px rgba(27,42,78,0.06)' }}
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'attendance', label: 'Check-in', icon: CalendarCheck },
              { id: 'giving', label: 'Giving', icon: Wallet },
              { id: 'prayer', label: 'Prayer', icon: HeartHandshake },
            ] as { id: MemberTab; label: string; icon: typeof Home }[]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[14px] text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#F1F8E0] text-[#1B2A4E]'
                    : 'text-[#8A919A]'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </MobilePreviewFrame>
  );
}
