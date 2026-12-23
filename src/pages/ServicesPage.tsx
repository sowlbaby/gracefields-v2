import { useState } from 'react';
import { CalendarClock, Check } from 'lucide-react';
import { PENDING_SCHEDULE_SLOTS } from '../data/pastorData';
import { StatusPill } from '../components/ui';

const EVENTS = [
  { date: '06 Dec', title: 'Koinonia Service', time: '8:30 AM', branch: 'All branches' },
  { date: '20 Dec', title: 'Multiplied Grace', time: '8:30 AM', branch: 'Ahodwo (Main)' },
  { date: '27 Dec', title: 'Multiplied Grace', time: '8:30 AM', branch: 'Ahodwo (Main)' },
  { date: '29 Dec', title: 'Special Prayer Requests', time: '6:00 PM', branch: 'Pastors' },
  { date: '31 Dec', title: 'Charis Watch Night', time: '8:00 PM', branch: 'All branches' },
];

const ROSTER = [
  { role: 'Praise & Worship', person: 'Ama Owusu', status: 'Confirmed' },
  { role: 'Prayer Leader', person: 'Rev. Daniel Mensah', status: 'Confirmed' },
  { role: 'Akwaaba Lead', person: 'Efua Mensah', status: 'Pending' },
  { role: 'Media Engineer', person: 'Yaw Boakye', status: 'Confirmed' },
  { role: 'Protocol & Ushers', person: 'Kwabena Boateng', status: 'Confirmed' },
];

const APPROVAL_STEPS = [
  { step: '1. Resident Pastor', who: 'Rev. Daniel Mensah', done: true },
  { step: '2. Head of Admin', who: 'Abena Osei', done: true },
  { step: '3. General Overseer', who: 'Rev. Kwabena Asante', done: false },
];

export function ServicesPage() {
  const [approved, setApproved] = useState(false);

  return (
    <div className="space-y-6">
      <section className="gf-hero-gradient rounded-[28px] px-6 py-7 text-white sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#A6CE39] text-[#1B2A4E]">
              <CalendarClock className="h-5 w-5" />
            </span>
            <h2 className="text-[22px] font-bold text-white sm:text-[26px]">
              Services &amp; Planning
            </h2>
            <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/80">
              Sample data
            </span>
          </div>
          <button
            type="button"
            onClick={() => setApproved(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E]"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
            {approved ? 'Schedule approved' : 'Approve Sun 27 Dec'}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Order of Service */}
        <section className="gf-card p-6 lg:col-span-8">
          <div className="flex items-center justify-between pb-4">
            <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
              Order of service · Sun 27 Dec
            </h3>
            <StatusPill
              label={approved ? 'Approved' : 'Awaiting GO'}
              variant={approved ? 'active' : 'warning'}
            />
          </div>
          <div className="space-y-3">
            {PENDING_SCHEDULE_SLOTS.map((slot) => (
              <div
                key={slot.time}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#F2F4F8] px-4 py-3.5 text-[14px]"
              >
                <div className="flex items-center gap-4">
                  <span className="tabular-nums font-bold text-[#1B2A4E]">
                    {slot.time}
                  </span>
                  <span className="font-semibold text-[#363F48]">
                    {slot.segment}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-[#8A919A]">{slot.owner}</span>
                  <StatusPill label={slot.duration} variant="info" />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Approval chain */}
        <section className="gf-card space-y-4 p-6 lg:col-span-4">
          <h3 className="text-[16px] font-semibold text-[#1B2A4E]">
            Approval chain
          </h3>
          {APPROVAL_STEPS.map((st, idx) => {
            const done = st.done || (idx === 2 && approved);
            return (
              <div
                key={st.step}
                className={`flex items-center justify-between rounded-[14px] p-4 ${
                  done ? 'bg-[#F1F8E0]' : 'bg-[#F2F4F8]'
                }`}
              >
                <div>
                  <p className="text-[13px] font-bold text-[#1B2A4E]">{st.step}</p>
                  <p className="text-xs text-[#8A919A]">{st.who}</p>
                </div>
                <StatusPill
                  label={done ? 'Approved' : 'Pending'}
                  variant={done ? 'active' : 'warning'}
                />
              </div>
            );
          })}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Duty roster */}
        <section className="gf-card p-6 lg:col-span-7">
          <h3 className="pb-4 text-[16px] font-semibold text-[#1B2A4E]">
            Duty roster
          </h3>
          <div className="space-y-3">
            {ROSTER.map((r) => (
              <div
                key={r.role}
                className="flex items-center justify-between rounded-[14px] bg-[#F2F4F8] px-4 py-3 text-[14px]"
              >
                <div>
                  <p className="font-bold text-[#1B2A4E]">{r.role}</p>
                  <p className="text-xs text-[#8A919A]">{r.person}</p>
                </div>
                <StatusPill
                  label={r.status}
                  variant={r.status === 'Confirmed' ? 'active' : 'warning'}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Calendar list */}
        <section className="gf-card p-6 lg:col-span-5">
          <h3 className="pb-4 text-[16px] font-semibold text-[#1B2A4E]">
            December calendar
          </h3>
          <ul className="space-y-3">
            {EVENTS.map((ev) => (
              <li
                key={ev.date + ev.title}
                className="flex items-center justify-between rounded-[14px] bg-[#E8ECF5]/70 px-4 py-3 text-[13px]"
              >
                <div>
                  <p className="font-bold text-[#1B2A4E]">{ev.title}</p>
                  <p className="text-xs text-[#8A919A]">{ev.branch}</p>
                </div>
                <span className="tabular-nums font-bold text-[#1B2A4E]">
                  {ev.date}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
