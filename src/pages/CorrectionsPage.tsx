import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, FileClock, History, Lock, PencilLine, ShieldCheck, X } from 'lucide-react';
import { AttendanceHeroCard } from '../components/attendance/AttendanceHeroCard';
import { Avatar } from '../components/attendance/attendanceUi';
import { EditsLogTable } from '../components/attendance/EditsLogTable';
import { CardHeader } from '../components/dashboard/ZonePrimitives';
import { Modal } from '../components/ui';
import { useAttendanceOps } from '../context/AttendanceOpsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import {
  ATTENDANCE_STATUSES,
  MarkStatus,
  PAST_SERVICES,
  PastServiceRecord,
  RequestStatus,
  daysAgo,
  isWithinCorrectionWindow,
} from '../data/attendanceData';
import { UserRoleId } from '../types';
import { useSettingValue } from '../settings/useProcessRules';

const APPROVER_ROLES: UserRoleId[] = ['leadership', 'pastor', 'admin'];

const STATUS_ACTIVE: Record<MarkStatus, string> = {
  Present: 'bg-[#A6CE39] text-[#1B2A4E] border-[#A6CE39]',
  Absent: 'bg-[#E5534B] text-white border-[#E5534B]',
  Excused: 'bg-[#F0A23B] text-[#1B2A4E] border-[#F0A23B]',
};

const REQUEST_STYLES: Record<RequestStatus, string> = {
  Pending: 'bg-[#F0A23B]/15 text-[#945B12]',
  Approved: 'bg-[#3BA776]/12 text-[#246E4C]',
  Declined: 'bg-[#E5534B]/12 text-[#A42E27]',
};

export function CorrectionsPage() {
  const { role, roleId } = useAuthRole();
  const { pastRecords, editLog, requests, applyCorrection, requestCorrection, decideRequest } = useAttendanceOps();
  const [params, setParams] = useSearchParams();
  const serviceId = PAST_SERVICES.some((s) => s.id === params.get('service')) ? params.get('service')! : PAST_SERVICES[0].id;
  const svc = PAST_SERVICES.find((s) => s.id === serviceId)!;
  const records = pastRecords[serviceId] ?? [];
  const windowDays = useSettingValue<number>('attendance.correctionDays', svc.branch);
  const inWindow = isWithinCorrectionWindow(svc.date, windowDays);
  const canApprove = APPROVER_ROLES.includes(roleId);

  const [pending, setPending] = useState<{ record: PastServiceRecord; next: MarkStatus } | null>(null);
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2800);
  };

  const pendingFor = (name: string) => requests.find((r) => r.serviceId === serviceId && r.person === name && r.status === 'Pending');

  const handleMark = (record: PastServiceRecord, next: MarkStatus) => {
    if (record.status === next) return;
    if (inWindow) {
      applyCorrection(serviceId, record.personId, next, role.personaName);
      showToast(`${record.name} · ${record.status} → ${next}`);
    } else {
      setReason('');
      setPending({ record, next });
    }
  };

  const submitRequest = () => {
    if (!pending || reason.trim().length < 5) return;
    requestCorrection(serviceId, pending.record.personId, pending.next, reason.trim(), role.personaName);
    showToast(`Request sent for ${pending.record.name}`);
    setPending(null);
  };

  const openRequests = requests.filter((r) => r.status === 'Pending');
  const kpis = [
    { label: 'Correction window', value: `${windowDays} days`, icon: Clock, tint: 'bg-[#E8ECF5] text-[#1B2A4E]' },
    { label: 'Pending requests', value: openRequests.length, icon: FileClock, tint: 'bg-[#FDF1E1] text-[#945B12]' },
    { label: 'Edits logged', value: editLog.length, icon: History, tint: 'bg-[#F1F8E0] text-[#4A6114]' },
    {
      label: 'Approved requests',
      value: requests.filter((r) => r.status === 'Approved').length,
      icon: ShieldCheck,
      tint: 'bg-[#E3F4F2] text-[#1D6E66]',
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <AttendanceHeroCard
        title="Corrections"
        subtitle={`Edit past services directly within ${windowDays} days; after that, edits go to an approver`}
        tooltip="Every change is written to the edits log with who made it, the old and new value, and who approved it."
        overlapBelow
      />

      <section className="relative z-10 -mt-12 grid grid-cols-2 gap-4 px-1 sm:px-4 xl:grid-cols-4">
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

      {/* Toolbar: service picker + window state */}
      <div className="flex flex-col gap-2 rounded-[20px] bg-white p-1.5 ring-1 ring-[#E6EAF2] sm:flex-row sm:items-center">
        <select
          aria-label="Service"
          value={serviceId}
          onChange={(e) => setParams({ service: e.target.value }, { replace: true })}
          className="h-11 min-w-0 flex-1 rounded-[14px] border-0 bg-[#F2F4F8] pr-9 pl-4 text-[13.5px] font-semibold text-[#1B2A4E] outline-none focus:ring-2 focus:ring-[#A6CE39] sm:max-w-[360px]"
        >
          {PAST_SERVICES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.date}
            </option>
          ))}
        </select>
        <span
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[14px] px-4 text-[12.5px] font-bold ${
            inWindow ? 'bg-[#3BA776]/10 text-[#246E4C]' : 'bg-[#F0A23B]/12 text-[#945B12]'
          }`}
        >
          {inWindow ? <PencilLine className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {inWindow
            ? `${daysAgo(svc.date)} days ago · edits apply directly`
            : `${daysAgo(svc.date)} days ago · outside the window, edits need approval`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="gf-card p-4 sm:p-6 xl:col-span-7">
          <CardHeader title="Marks" action={<span className="text-[12px] font-semibold text-[#8A919A]">{svc.branch}</span>} />
          <ul className="divide-y divide-[#EEF1F6]">
            {records.map((r) => {
              const req = pendingFor(r.name);
              return (
                <li key={r.personId} className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar initials={r.initials} name={r.name} size={40} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#1B2A4E]">{r.name}</p>
                      <p className="truncate text-[11.5px] text-[#5C636B]">
                        {req ? (
                          <span className="font-semibold text-[#945B12]">Requested {req.newValue} · awaiting approval</span>
                        ) : (
                          <>
                            {r.group}
                            {r.method !== '—' && ` · ${r.method} · ${r.recordedBy}`}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:w-[288px]" role="radiogroup" aria-label={`Mark ${r.name}`}>
                    {ATTENDANCE_STATUSES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        role="radio"
                        aria-checked={r.status === st}
                        disabled={!!req}
                        onClick={() => handleMark(r, st)}
                        className={`min-h-[44px] rounded-[12px] border text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          r.status === st ? STATUS_ACTIVE[st] : 'border-[#E6EAF2] bg-white text-[#5C636B] hover:border-[#C3CCD9]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="gf-card p-4 sm:p-6 xl:col-span-5">
          <CardHeader
            title="Approval requests"
            action={
              !canApprove && (
                <span className="text-[11.5px] font-semibold text-[#8A919A]">Approvers: Leadership, Pastor, Admin</span>
              )
            }
          />
          {requests.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#8A919A]">No requests</p>
          ) : (
            <ul className="space-y-3">
              {requests.map((r) => (
                <li key={r.id} className="rounded-[14px] border border-[#E6EAF2] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#1B2A4E]">{r.person}</p>
                      <p className="text-[11.5px] text-[#5C636B]">{r.serviceLabel}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${REQUEST_STYLES[r.status]}`}>{r.status}</span>
                  </div>
                  <p className="mt-2 text-[13px]">
                    <span className="text-[#8A919A] line-through">{r.oldValue}</span>
                    <span className="mx-1.5 text-[#8A919A]">→</span>
                    <span className="font-semibold text-[#1B2A4E]">{r.newValue}</span>
                  </p>
                  <p className="mt-1.5 rounded-[10px] bg-[#F7F8FB] px-3 py-2 text-[12.5px] text-[#363F48]">“{r.reason}”</p>
                  <p className="mt-2 text-[11.5px] text-[#8A919A]">
                    {r.requestedBy} · {r.requestedAt}
                    {r.decidedBy && ` · ${r.status} by ${r.decidedBy}`}
                  </p>
                  {r.status === 'Pending' && canApprove && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          decideRequest(r.id, true, role.personaName);
                          showToast(`Approved · ${r.person} is now ${r.newValue}`);
                        }}
                        className="min-h-[40px] flex-1 rounded-full bg-[#A6CE39] text-[13px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          decideRequest(r.id, false, role.personaName);
                          showToast(`Declined · ${r.person}`);
                        }}
                        className="min-h-[40px] flex-1 rounded-full border border-[#DDE0E6] bg-white text-[13px] font-semibold text-[#1B2A4E] hover:bg-[#F7F8FB]"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="gf-card p-6">
        <CardHeader title="Edits log" />
        <EditsLogTable edits={editLog} />
      </section>

      <Modal
        open={!!pending}
        onClose={() => setPending(null)}
        title="Request a correction"
        description={
          pending
            ? `${svc.name} on ${svc.date} is outside the ${windowDays} day window, so this change needs an approver.`
            : undefined
        }
        icon={<FileClock className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="min-h-[44px] rounded-full border border-[#DDE0E6] bg-white px-5 text-[13px] font-semibold text-[#1B2A4E]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={reason.trim().length < 5}
              onClick={submitRequest}
              className="min-h-[44px] rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] disabled:opacity-40"
            >
              Send request
            </button>
          </>
        }
      >
        {pending && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[14px] bg-[#F7F8FB] p-3">
              <Avatar initials={pending.record.initials} name={pending.record.name} size={40} />
              <div>
                <p className="text-[14px] font-bold text-[#1B2A4E]">{pending.record.name}</p>
                <p className="text-[13px]">
                  <span className="text-[#8A919A] line-through">{pending.record.status}</span>
                  <span className="mx-1.5 text-[#8A919A]">→</span>
                  <span className="font-semibold text-[#1B2A4E]">{pending.next}</span>
                </p>
              </div>
            </div>
            <label className="block">
              <span className="text-[12px] font-bold text-[#5C636B]">Reason</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                autoFocus
                placeholder="Why does this record need to change?"
                className="mt-1.5 w-full rounded-[12px] border border-[#DDE0E6] bg-[#F7F8FB] px-4 py-3 text-[13px] outline-none focus:border-[#A6CE39] focus:bg-white"
              />
            </label>
          </div>
        )}
      </Modal>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] py-2 pr-2 pl-5 text-[13px] font-semibold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/14">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
