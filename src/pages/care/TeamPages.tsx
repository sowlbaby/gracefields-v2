import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, HeartHandshake, Inbox, LucideIcon, UserX } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSettingValue } from '../../settings/useProcessRules';
import { USER_BY_ID } from '../../settings/people';
import { CareCtx } from '../../care/access';
import { careReport, shown, teamOverview } from '../../care/reports';
import { handlesRecords, markRecordReviewed, passToPastor, recordRequestsFor } from '../../care/portal';
import { SpecialRule } from '../../care/special';
import { approveTestimony, canApproveTestimony, canWithdraw, sharedTestimonies, testimoniesFor, withdrawTestimony } from '../../care/testimonies';
import { careCtx, readCare, useCare, writeCare } from '../../care/store';
import { colorAt } from '../../components/analytics/palette';
import { CCard, NotFound } from './careUi';
import { btnGhost, btnMain, fmtDay, ghs } from './careStyles';

const nameOf = (id?: string) => (id ? USER_BY_ID[id]?.name ?? 'Someone' : '');

function useView() {
  const { user } = useSettings();
  const { store } = useCare();
  const ctx: CareCtx = useMemo(() => ({ ...careCtx(), grants: store.grants }), [store.grants]);
  const rule = (useSettingValue<string>('prayer.specialDay') ?? 'Last Tuesday') as SpecialRule;
  return { user, store, ctx, rule };
}

function Kpi({ icon: Icon, value, label, tone, ...rest }: { icon: LucideIcon; value: number | string; label: string; tone: number } & Record<`data-${string}`, string>) {
  return (
    <div className="rounded-2xl border border-[#DDE0E6] bg-white p-5" {...rest}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: `${colorAt(tone)}1F`, color: colorAt(tone) }} aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 text-[26px] font-extrabold tabular-nums text-[#1B2A4E]">{value}</p>
      <p className="text-[13px] font-semibold text-[#5C636B]">{label}</p>
    </div>
  );
}

/* ---------------- PC2: Team overview ---------------- */

export function TeamOverviewPage() {
  const { user, store, ctx, rule } = useView();
  const t = useMemo(() => teamOverview(user, store, ctx, rule), [user, store, ctx, rule]);
  const [message, setMessage] = useState('');
  const max = Math.max(1, ...t.workload.map((w) => w.requests + w.cases));
  const href = (kind: 'request' | 'case', ref: string) => `/care/${kind === 'request' ? 'prayer/request' : 'cases/case'}/${ref}`;
  return (
    <div className="space-y-6" data-team>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={Inbox} value={t.kpi.open} label="Open requests" tone={0} data-kpi="open" />
        <Kpi icon={UserX} value={t.kpi.waiting} label="Waiting for an owner" tone={1} data-kpi="waiting" />
        <Kpi icon={Clock} value={t.kpi.noContact7} label="No contact in 7 days" tone={2} data-kpi="no-contact" />
        <Kpi icon={CalendarDays} value={t.kpi.visitsThisWeek} label="Visits this week" tone={3} data-kpi="visits" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <CCard title="Unassigned" action={t.unassigned.length ? <Link to="/care/prayer/unassigned" className={btnGhost}>Assign</Link> : undefined}>
          {t.unassigned.length ? (
            <ul className="divide-y divide-[#EEF0F4]" data-team-unassigned>
              {t.unassigned.map((r) => (
                <li key={r.id}>
                  <Link to={href('request', r.ref)} className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-[14px]">
                    <span className="font-bold text-[#1B2A4E]">{r.ref}</span>
                    <span className="text-[13px] text-[#5C636B]">
                      {r.category} · {fmtDay(r.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[#5C636B]">No one is waiting.</p>
          )}
        </CCard>
        <CCard title="Workload per carer">
          <p className="mb-3 text-[12.5px] text-[#5C636B]">Open requests and cases each carer leads. Numbers only.</p>
          {t.workload.length ? (
            <ul className="space-y-3" data-team-workload>
              {t.workload.map((w, i) => (
                <li key={w.userId}>
                  <div className="flex justify-between text-[13.5px]">
                    <span className="font-bold text-[#1B2A4E]">{nameOf(w.userId)}</span>
                    <span className="tabular-nums text-[#363F48]">
                      {w.requests} requests · {w.cases} cases
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-[#F4F6FA]">
                    <div className="h-2.5 rounded-full" style={{ width: `${((w.requests + w.cases) / max) * 100}%`, background: colorAt(i) }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[#5C636B]">No open work.</p>
          )}
        </CCard>
        <CCard title="Overdue">
          {t.overdue.length ? (
            <ul className="divide-y divide-[#EEF0F4]" data-team-overdue>
              {t.overdue.map((o) => (
                <li key={o.item.id} className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-[14px]">
                  {o.kind === 'request' ? (
                    <Link to={href('request', o.item.ref)} className="font-bold text-[#1B2A4E] underline-offset-2 hover:underline">
                      {o.item.ref}
                    </Link>
                  ) : (
                    <span className="font-bold text-[#1B2A4E]">{o.item.ref}</span>
                  )}
                  <span className="text-[13px] text-[#5C636B]">
                    {nameOf(o.kind === 'request' ? o.item.ownerId : o.item.leadId) || 'No owner'} · due {fmtDay(o.item.nextDate)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[#5C636B]">Nothing is overdue.</p>
          )}
        </CCard>
        <CCard title="Special Tuesday" action={<Link to="/care/prayer/special" className={btnGhost}>Open</Link>}>
          <p className="text-[14px] text-[#363F48]" data-team-special>
            {fmtDay(t.special.date)}: <b className="text-[#1B2A4E]">{t.special.prayed}</b> of <b className="text-[#1B2A4E]">{t.special.total}</b> prayed for
          </p>
          <div className="mt-3 h-2.5 rounded-full bg-[#F4F6FA]">
            <div className="h-2.5 rounded-full bg-[#A6CE39]" style={{ width: `${t.special.total ? (t.special.prayed / t.special.total) * 100 : 0}%` }} />
          </div>
        </CCard>
      </div>
      {t.recordRequests.length > 0 && (
        <CCard title="Members asking to see their record">
          <p className="mb-3 text-[13px] text-[#5C636B]">Administration passed these to you. Decide with the member what may be shared, then mark it reviewed.</p>
          <ul className="divide-y divide-[#EEF0F4]" data-team-records>
            {t.recordRequests.map((rr) => (
              <li key={rr.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span className="text-[14px] text-[#363F48]">
                  <b className="text-[#1B2A4E]">{rr.personName}</b> · asked {fmtDay(rr.at)}
                </span>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    const res = markRecordReviewed(user, rr, readCare(), ctx.now);
                    if (!res.ok) return setMessage(res.why);
                    writeCare(res.store);
                    setMessage('Marked reviewed.');
                  }}
                  data-record-reviewed
                >
                  Reviewed
                </button>
              </li>
            ))}
          </ul>
          {message && <p className="mt-2 text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
        </CCard>
      )}
    </div>
  );
}

/* ---------------- PC17: Reports, counts only ---------------- */

function Bars({ rows, ...rest }: { rows: { label: string; value: number }[] } & Record<`data-${string}`, string>) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3" {...rest}>
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="flex justify-between gap-3 text-[13.5px]">
            <span className="font-semibold text-[#363F48]">{r.label}</span>
            <span className="font-bold tabular-nums text-[#1B2A4E]">{shown(r.value)}</span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-[#F4F6FA]">
            {/* Hidden figures draw no bar, so the length gives nothing away. */}
            <div className="h-2.5 rounded-full" style={{ width: r.value >= 5 ? `${(r.value / max) * 100}%` : '0%', background: colorAt(i) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ReportsPage() {
  const { user, store, ctx, rule } = useView();
  const budget = Math.round((useSettingValue<number>('care.welfareBudget') ?? 0) * 100);
  const r = useMemo(() => careReport(user, store, ctx, { rule, welfareBudget: budget }), [user, store, ctx, rule, budget]);
  return (
    <div className="space-y-6" data-report>
      <CCard>
        <p className="text-[14px] text-[#363F48]">
          <b className="text-[#1B2A4E]">{r.scope}.</b> Counts only: no names, quotes or notes. Figures under 5 show as “Fewer than 5”.
        </p>
      </CCard>
      {r.pastoral && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi icon={Inbox} value={shown(r.waiting)} label="Waiting for an owner" tone={0} data-kpi="waiting" />
            <Kpi icon={Clock} value={r.firstContactHours === undefined ? 'Fewer than 5' : `${Math.round(r.firstContactHours)} h`} label="Time to first contact" tone={1} data-kpi="first-contact" />
            <Kpi icon={CalendarDays} value={shown(r.visitsThisMonth)} label="Visits this month" tone={2} data-kpi="visits" />
            <Kpi icon={HeartHandshake} value={r.special.total ? `${r.special.prayed} of ${shown(r.special.total)}` : '0'} label="Special Tuesday prayed for" tone={3} data-kpi="special" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <CCard title="Requests by category">
              <Bars rows={r.byCategory} data-report-category />
            </CCard>
            <CCard title="Requests by status">
              <Bars rows={r.byStatus} data-report-status />
            </CCard>
            <CCard title="Cases by type">
              <Bars rows={r.casesByType} />
            </CCard>
            <CCard title="Workload">
              {r.workload.length ? <Bars rows={r.workload} data-report-workload /> : <p className="text-[14px] text-[#5C636B]">No open work.</p>}
            </CCard>
            <CCard title="Welfare this year">
              <p className="text-[14px] text-[#363F48]" data-report-welfare>
                {r.welfare.count >= 5 ? (
                  <>
                    <b className="text-[#1B2A4E]">{ghs(r.welfare.total)}</b> given to {shown(r.welfare.count)} requests
                  </>
                ) : (
                  'Fewer than 5 requests paid, so the total is hidden.'
                )}
              </p>
              <p className="mt-1 text-[13px] text-[#5C636B]">Budget {ghs(r.welfare.budget)}</p>
            </CCard>
          </div>
        </>
      )}
      {r.safeguarding && (
        <CCard title="Safeguarding (only in your report)">
          <dl className="grid grid-cols-3 gap-4 text-center" data-report-safeguarding>
            {[
              ['Open', r.safeguarding.open],
              ['Closed', r.safeguarding.closed],
              ['Reported to authorities', r.safeguarding.reported],
            ].map(([k, v]) => (
              <div key={k as string}>
                <dd className="text-[22px] font-extrabold text-[#1B2A4E]">{shown(v as number)}</dd>
                <dt className="text-[12.5px] font-semibold text-[#5C636B]">{k}</dt>
              </div>
            ))}
          </dl>
        </CCard>
      )}
    </div>
  );
}

/* ---------------- PC15: Testimonies ---------------- */

export function TestimoniesPage({ media }: { media?: boolean }) {
  const { user, store, ctx } = useView();
  const [message, setMessage] = useState('');
  const shared = sharedTestimonies(user, store, ctx);
  if (media) {
    return (
      <CCard title="Approved to share" data-testimonies="media">
        <p className="mb-4 text-[13px] text-[#5C636B]">Use each one only where it says, and only until its date. If a person withdraws, it disappears from here and you are told.</p>
        {shared.length ? (
          <ul className="space-y-4">
            {shared.map((t) => (
              <li key={t.id} className="rounded-[14px] border border-[#EEF0F4] p-4" data-shared={t.id}>
                <p className="text-[15px] leading-relaxed text-[#363F48]">“{t.text}”</p>
                <p className="mt-2 text-[12.5px] font-bold text-[#5C636B]">
                  {t.name} · {t.where.join(', ')} · until {fmtDay(t.until)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-[#5C636B]">Nothing to share right now.</p>
        )}
      </CCard>
    );
  }
  const mine = testimoniesFor(user, store, ctx).filter((t) => t.status !== 'Withdrawn');
  const act = (res: ReturnType<typeof approveTestimony>, done: string) => {
    if (!res.ok) return setMessage(res.why);
    writeCare(res.store);
    setMessage(done);
  };
  return (
    <CCard title="Testimonies" data-testimonies="pastor">
      <p className="mb-4 text-[13px] text-[#5C636B]">People choose to share after an answer. A pastor other than the one who wrote it down approves it before Media can use it.</p>
      {mine.length ? (
        <ul className="space-y-4">
          {mine.map((t) => {
            const r = store.requests.find((x) => x.id === t.requestId)!;
            return (
              <li key={t.id} className="rounded-[14px] border border-[#EEF0F4] p-4" data-testimony={t.id}>
                <p className="text-[12px] font-bold text-[#8A919A]">
                  <Link to={`/care/prayer/request/${r.ref}`} className="underline-offset-2 hover:underline">
                    {r.ref}
                  </Link>{' '}
                  · {t.status} · {t.withName ? 'With name' : 'Without a name'} · {t.where.join(', ')} · until {fmtDay(t.until)}
                </p>
                <p className="mt-1 text-[14px] text-[#363F48]">“{t.text}”</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {canApproveTestimony(user, t, r, ctx) && (
                    <button type="button" className={btnMain} onClick={() => act(approveTestimony(user, t, r, readCare(), ctx), 'Approved. Media can now use it.')} data-testimony-approve>
                      Approve
                    </button>
                  )}
                  {canWithdraw(user, t, r, ctx) && (
                    <button type="button" className={btnGhost} onClick={() => act(withdrawTestimony(user, t, r, readCare(), ctx), 'Withdrawn and removed. Media has been told.')} data-testimony-withdraw>
                      Withdraw
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[14px] text-[#5C636B]">No testimonies yet.</p>
      )}
      {message && <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
    </CCard>
  );
}

/* ---------------- Record requests (Administration) ---------------- */

export function RecordRequestsPage() {
  const { user, store, ctx } = useView();
  const [message, setMessage] = useState('');
  if (!handlesRecords(user)) return <NotFound />;
  const list = recordRequestsFor(user, store);
  return (
    <CCard title="Record requests" data-records>
      <p className="mb-4 text-[13px] text-[#5C636B]">Members asking to see what the church holds about them. Pass each one to their Resident Pastor, who reviews it with them. You never see care records.</p>
      {list.length ? (
        <ul className="divide-y divide-[#EEF0F4]">
          {list.map((rr) => (
            <li key={rr.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-record={rr.id}>
              <span className="text-[14px] text-[#363F48]">
                <b className="text-[#1B2A4E]">{rr.personName}</b> · {fmtDay(rr.at)} · {rr.status}
                {rr.pastorId ? ` · ${nameOf(rr.pastorId)}` : ''}
              </span>
              {rr.status === 'With Administration' && (
                <button
                  type="button"
                  className={btnMain}
                  onClick={() => {
                    const res = passToPastor(user, rr, readCare(), ctx.now);
                    if (!res.ok) return setMessage(res.why);
                    writeCare(res.store);
                    setMessage(`Passed to ${nameOf(res.value.pastorId)}.`);
                  }}
                  data-record-pass
                >
                  Pass to the pastor
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-[#5C636B]">No one is waiting.</p>
      )}
      {message && <p className="mt-3 text-[13px] font-bold text-[#1B2A4E]" role="status">{message}</p>}
    </CCard>
  );
}
