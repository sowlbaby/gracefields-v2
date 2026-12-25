import * as E8 from '../../analytics/explore8';
import { useMemo, useState } from 'react';
import { scopeName } from '../../settings/branches';
import { controlBase } from '../../components/settings/settingsUi';
import { Ctx } from '../../analytics/service';
import * as Y from '../../analytics/explore4';
import { fmtCount, fmtGhs, fmtPct } from '../../analytics/rules';
import { fmtDay } from '../../analytics/time';
import { AttentionItem, AttentionList, BarList, ChartCard, CurveChart, DetailTable, KeyMessage, KpiRow } from '../../components/analytics/AnalyticsCharts';
import { BRAND, colorAt } from '../../components/analytics/palette';
import { InsightPanel } from '../../components/analytics/InsightPanel';
import { usePageCtx, usePeople } from './pageKit';

type Open = ReturnType<typeof usePeople>['open'];

function useServices(ctx: Ctx) {
  const pc = usePageCtx(ctx);
  const { period, branches } = pc;
  return useMemo(() => {
    const schedules = Y.scheduleParts(ctx, period, branches, scopeName);
    const upcoming = Y.upcomingRoster(ctx, branches);
    const teams = Y.teamParts(ctx, period, branches);
    // Every event the viewer can see, newest first; the period picks which ones the totals cover.
    const events = Y.eventsIn(ctx, branches).sort((a, b) => b.start.localeCompare(a.start)).map((e) => Y.eventSummary(ctx, e, branches));
    const inPeriod = events.filter((s) => s.event.start >= period.from && s.event.start <= period.to);
    // Fees and costs follow the finance totals rule for events.fees.
    const money = pc.metric('events.fees').state !== 'no-access';
    return { ...pc, schedules, upcoming, teams, events, inPeriod, money };
  }, [ctx, pc, period, branches]);
}

type SData = ReturnType<typeof useServices>;

const days = (x: number) => (x === 0 ? 'Event day' : x > 0 ? `Day ${x + 1} of the event` : `${-x} days before`);

function servicesAttention(d: SData): AttentionItem[] {
  const lateBranches = d.schedules.filter((s) => s.total && s.onTime / s.total < 0.8);
  const next = d.upcoming[0];
  const unpaid = d.money ? d.inPeriod.filter((s) => s.outstanding > 0) : [];
  const items: AttentionItem[] = [
    { key: 'late', title: 'branches approved fewer than 8 in 10 schedules on time', detail: lateBranches.map((b) => `${b.label} (${fmtPct(b.onTime / b.total)})`).join(', ') || 'None.', count: lateBranches.length, actions: [{ label: 'Open services', to: '/services' }] },
    { key: 'roster', title: next ? `duties on ${fmtDay(next.date)} still waiting for a reply or with nobody` : 'duties coming up without a confirmed person', detail: next ? `${next.waiting} waiting for a reply, ${next.declined} declined, ${next.unfilled} with nobody.` : 'No rosters coming up.', count: next ? next.waiting + next.declined + next.unfilled : 0, actions: [{ label: 'Open rosters', to: '/services' }] },
    { key: 'owed', title: 'events in the period still have fees owed', detail: unpaid.map((s) => `${s.event.name}: ${fmtGhs(s.outstanding)}`).join(', ') || 'None.', count: unpaid.length, actions: [{ label: 'Open events', to: '/events' }] },
  ];
  return d.money ? items : items.filter((i) => i.key !== 'owed');
}

function ScheduleCard({ d, search, accent }: { d: SData; search: string; accent: string }) {
  const rows = d.schedules.filter((s) => s.total);
  const worst = [...rows].sort((a, b) => a.value - b.value)[0];
  return (
    <ChartCard
      accent={accent}
      title={worst && worst.value < 0.8 ? `${worst.label} approved ${fmtPct(worst.value)} of its schedules on time` : 'Schedules approved on time by branch'}
      unit="Share of service schedules approved by the deadline (3 days before)"
      period={d.period.label}
      metricKey="services.schedulesOnTime"
      tab="services"
      search={search}
      summary={rows.map((r) => `${r.label}: ${fmtPct(r.value)}`).join('; ')}
      table={{ headers: ['Branch', 'Schedules', 'On time', 'Late', 'Not approved'], rows: rows.map((r) => [r.label, r.total, r.onTime, r.late, r.missing]) }}
    >
      <BarList max={1} items={rows.map((r) => ({ key: r.key, label: r.label, value: r.value, display: fmtPct(r.value), sub: `${r.late} late${r.missing ? `, ${r.missing} not approved` : ''}` }))} colors={rows.map((r) => (r.value < 0.8 ? BRAND.coral : r.value < 0.9 ? BRAND.amber : '#3BA776'))} />
    </ChartCard>
  );
}

function UpcomingCard({ d, search, accent }: { d: SData; search: string; accent: string }) {
  return (
    <ChartCard
      accent={accent}
      title="Coming Sundays: who has confirmed"
      unit="Duties on the roster"
      period="Next 2 weeks"
      metricKey="services.rosterFilled"
      tab="services"
      search={search}
      summary={d.upcoming.map((u) => `${fmtDay(u.date)}: ${u.confirmed} of ${u.slots} confirmed`).join('; ')}
      table={{ headers: ['Sunday', 'Duties', 'Confirmed', 'Waiting', 'Declined', 'Nobody'], rows: d.upcoming.map((u) => [fmtDay(u.date), u.slots, u.confirmed, u.waiting, u.declined, u.unfilled]) }}
    >
      {d.upcoming.length ? (
        <div className="space-y-4">
          {d.upcoming.map((u) => (
            <div key={u.date}>
              <p className="mb-1.5 text-[13px] font-bold text-[#1B2A4E]">{fmtDay(u.date)} <span className="font-semibold text-[#5C636B]">· {fmtPct(u.confirmed / u.slots)} confirmed</span></p>
              <div className="flex h-4 overflow-hidden rounded-full bg-[#EEF0F4]" aria-hidden="true">
                {[['#3BA776', u.confirmed], [BRAND.amber, u.waiting], [BRAND.coral, u.declined + u.unfilled]].map(([c, n]) => <div key={c as string} style={{ width: `${((n as number) / u.slots) * 100}%`, backgroundColor: c as string }} />)}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5C636B]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#3BA776]" />Confirmed</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BRAND.amber }} />Waiting for a reply</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BRAND.coral }} />Declined or nobody</span>
          </div>
        </div>
      ) : (
        <p className="text-[13px] text-[#5C636B]">No rosters for the coming Sundays yet.</p>
      )}
    </ChartCard>
  );
}

function PlannedActualCard({ ctx, d, search, accent }: { ctx: Ctx; d: ReturnType<typeof useServices>; search: string; accent: string }) {
  const segs = E8.segmentRows(E8.timingsIn(ctx, d.period, d.branches));
  const on = d.metric('services.onTime');
  const diff = (x: E8.SegmentRow) => Math.round((x.actual - x.planned) * 10) / 10;
  const worst = [...segs].sort((a, b) => diff(b) - diff(a))[0];
  return (
    <ChartCard
      accent={accent}
      title={worst && diff(worst) > 0 ? `${worst.name} runs over most: ${diff(worst)} minutes on average` : 'Planned and actual time by part of the service'}
      unit="Minutes over or under the plan, average"
      period={d.period.label}
      metricKey="services.onTime"
      tab="services"
      search={search}
      summary={segs.map((x) => `${x.name}: planned ${Math.round(x.planned)} minutes, actual ${Math.round(x.actual)}`).join('; ') || 'No services in the service log for this period.'}
      table={{ headers: ['Part of the service', 'Planned (average minutes)', 'Actual (average minutes)', 'Services'], rows: segs.map((x) => [x.name, Math.round(x.planned), Math.round(x.actual), x.services]) }}
      note={on.state === 'ok' ? `${on.display.replace(/ \(.*\)/, '')} of services started within 5 minutes of the plan. ${on.note ?? ''} Sample data from the service log, kept from July 2026.` : on.note}
    >
      {segs.length ? (
        <BarList items={segs.map((x) => ({ key: x.name, label: x.name, value: Math.abs(diff(x)), display: `${diff(x) > 0 ? '+' : diff(x) < 0 ? '−' : ''}${Math.abs(diff(x))} min` }))} colors={segs.map((x) => (diff(x) > 1 ? BRAND.amber : '#3BA776'))} />
      ) : (
        <div className="rounded-[12px] bg-[#F4F6FA] px-4 py-6 text-center text-[13px] text-[#5C636B]">No service in this period is in the service log. It is kept from July 2026 for Sunday services.</div>
      )}
    </ChartCard>
  );
}

function EventsTotalsCard({ d, search, accent }: { d: SData; search: string; accent: string }) {
  const list = d.inPeriod;
  return (
    <ChartCard
      accent={accent}
      title={list.length ? `${list.length} event${list.length === 1 ? '' : 's'} in the period: ${fmtCount(list.reduce((n, s) => n + s.attended, 0))} attended of ${fmtCount(list.reduce((n, s) => n + s.registered, 0))} registered` : 'No events in this period'}
      unit="People"
      period={d.period.label}
      metricKey="events.registration"
      tab="services"
      search={search}
      summary={list.map((s) => `${s.event.name}: ${s.registered} registered, ${s.attended} attended`).join('; ')}
      table={{ headers: ['Event', 'Registered', 'Attended', 'Did not come'], rows: list.map((s) => [s.event.name, s.registered, s.attended, s.noShow]) }}
    >
      {list.length ? <BarList items={list.map((s) => ({ key: s.event.id, label: s.event.name, value: s.attended, display: `${fmtCount(s.attended)} of ${fmtCount(s.registered)}`, sub: `${fmtDay(s.event.start)} · ${s.registered ? fmtPct(s.attended / s.registered) : '0%'} came` }))} /> : <p className="text-[13px] text-[#5C636B]">Choose a longer period to include past events.</p>}
    </ChartCard>
  );
}

function EventTable({ d }: { d: SData }) {
  return (
    <DetailTable<Y.EventSummary>
      title="Events"
      download="events"
      caption="Events with registration, attendance and fees"
      rows={d.events}
      empty="No events."
      columns={[
        { key: 'name', label: 'Event', value: (s) => s.event.name },
        { key: 'date', label: 'Date', value: (s) => fmtDay(s.event.start) },
        { key: 'scope', label: 'For', value: (s) => (s.event.scope === 'church' ? 'Whole church' : scopeName(s.event.scope)) },
        { key: 'reg', label: 'Registered', numeric: true, value: (s) => s.registered },
        { key: 'att', label: 'Attended', numeric: true, value: (s) => s.attended },
        { key: 'noshow', label: 'Did not come', numeric: true, value: (s) => s.noShow },
        ...(d.money
          ? [
              { key: 'collected', label: 'Fees collected', numeric: true, value: (s: Y.EventSummary) => (s.event.fee ? fmtGhs(s.collected) : 'Free') },
              { key: 'owed', label: 'Still owed', numeric: true, value: (s: Y.EventSummary) => (s.event.fee ? fmtGhs(s.outstanding) : '') },
              { key: 'cost', label: 'Cost per attendee', numeric: true, value: (s: Y.EventSummary) => (s.costPerAttendee === null ? '' : fmtGhs(s.costPerAttendee)) },
            ]
          : []),
        { key: 'fb', label: 'Feedback (out of 5)', numeric: true, value: (s) => (s.feedback ? s.feedback.average.toFixed(1) : 'Too few answers') },
      ]}
    />
  );
}

/* ---------------- pages ---------------- */

export function ServicesOverview({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useServices(ctx);
  const { open, modal } = usePeople(ctx);
  const on = d.metric('services.schedulesOnTime');
  const rf = d.metric('services.rosterFilled');
  return (
    <>
      <KpiRow search={search} results={['services.schedulesOnTime', 'services.rosterFilled', 'events.registration', 'events.fees'].map((k) => d.metric(k))} />
      <KeyMessage>
        {on.state === 'ok' ? `${on.display.replace(/ \(.*\)/, '')} of service schedules were approved on time` : 'Schedules: not available'}
        {rf.state === 'ok' ? ` and ${rf.display.replace(/ \(.*\)/, '')} of roster duties had someone.` : '.'} {d.inPeriod.length ? `${d.inPeriod.length} event${d.inPeriod.length === 1 ? '' : 's'} in the period.` : ''}
      </KeyMessage>
      <ScheduleCard d={d} search={search} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <UpcomingCard d={d} search={search} accent={colorAt(1)} />
        <EventsTotalsCard d={d} search={search} accent={colorAt(2)} />
      </div>
      <InsightPanel ctx={ctx} page="services" onPeople={open} />
      <AttentionList items={servicesAttention(d)} empty="Nothing needs attention right now." />
      <EventTable d={d} />
      {modal}
    </>
  );
}

export function ServicesSchedules({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useServices(ctx);
  const { open, modal } = usePeople(ctx);
  const on = d.metric('services.schedulesOnTime');
  return (
    <>
      <KpiRow search={search} results={['services.schedulesOnTime', 'services.rosterFilled', 'services.onTime', 'groups.overload'].map((k) => d.metric(k))} />
      <KeyMessage>{on.state === 'ok' ? `${on.display.replace(/ \(.*\)/, '')} of service schedules were approved by the deadline, 3 days before the service.` : `Schedules on time: ${on.display}.`}</KeyMessage>
      <ScheduleCard d={d} search={search} accent={colorAt(0)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <UpcomingCard d={d} search={search} accent={colorAt(1)} />
        <ChartCard
          accent={colorAt(2)}
          title="Roster duties with someone, by team"
          unit="Share of duties with someone on the roster"
          period={d.period.label}
          metricKey="services.rosterFilled"
          tab="services"
          search={search}
          summary={d.teams.map((t) => `${t.team}: ${fmtPct(t.filled / t.slots)}`).join('; ')}
          table={{ headers: ['Team', 'Duties', 'Filled'], rows: d.teams.map((t) => [t.team, t.slots, fmtPct(t.filled / t.slots)]) }}
        >
          <BarList max={1} items={d.teams.map((t) => ({ key: t.team, label: t.team, value: t.filled / t.slots, display: fmtPct(t.filled / t.slots) }))} colors={d.teams.map((t) => (t.filled / t.slots < 0.95 ? BRAND.amber : '#3BA776'))} />
        </ChartCard>
        <PlannedActualCard ctx={ctx} d={d} search={search} accent={colorAt(3)} />
      </div>
      <InsightPanel ctx={ctx} page="services" onPeople={open} />
      <AttentionList items={servicesAttention(d).slice(0, 2)} empty="Nothing needs attention right now." />
      {modal}
    </>
  );
}

export function ServicesEvents({ ctx, search }: { ctx: Ctx; search: string }) {
  const d = useServices(ctx);
  const { open, modal } = usePeople(ctx);
  const [id, setId] = useState<string>('');
  const pick = d.events.find((s) => s.event.id === id) ?? d.events.find((s) => s.event.start <= ctx.idx.ds.today) ?? d.events[0];
  const prev = pick ? Y.lastEdition(ctx, pick.event) : undefined;
  const prevSum = prev ? Y.eventSummary(ctx, prev, d.branches) : undefined;
  const curve = useMemo(() => (pick ? Y.registrationCurve(ctx, pick.event, d.branches) : []), [ctx, pick, d.branches]);
  const prevCurve = useMemo(() => (prev ? Y.registrationCurve(ctx, prev, d.branches) : []), [ctx, prev, d.branches]);
  if (!pick) return <KeyMessage>No events to show.</KeyMessage>;
  const e = pick.event;
  const half = curve.find((c) => c.total >= pick.registered / 2);
  return (
    <>
      <KpiRow search={search} results={['events.registration', 'events.fees', 'events.toPathway', 'services.rosterFilled'].map((k) => d.metric(k))} />
      <KeyMessage>
        {e.name}: {fmtCount(pick.registered)} registered and {fmtCount(pick.attended)} came ({pick.registered ? fmtPct(pick.attended / pick.registered) : '0%'}).
        {prevSum ? ` Last time ${fmtCount(prevSum.registered)} registered and ${fmtCount(prevSum.attended)} came.` : ''}
        {half ? ` Half had registered by ${days(half.day).toLowerCase()}.` : ''}
      </KeyMessage>
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#D3D8E0] bg-white p-4">
        <label htmlFor="ev-pick" className="block">
          <span className="block text-[11.5px] font-bold uppercase tracking-wide text-[#2B4373]">Event</span>
          <select id="ev-pick" value={e.id} onChange={(x) => setId(x.target.value)} className={`${controlBase} mt-1 min-w-[260px]`}>
            {d.events.map((s) => <option key={s.event.id} value={s.event.id}>{s.event.name} ({fmtDay(s.event.start)})</option>)}
          </select>
        </label>
        <p className="pb-2 text-[12.5px] text-[#5C636B]">{e.scope === 'church' ? 'Whole church' : scopeName(e.scope)} · {e.fee ? `${fmtGhs(e.fee)} per person` : 'Free'} · capacity {fmtCount(e.capacity)}{d.branches.length < 6 && e.scope === 'church' ? ' · showing people from your branches only' : ''}</p>
      </div>
      <ChartCard
        accent={colorAt(0)}
        title={half ? `Half of the registrations came in the last ${-half.day} days` : 'Registrations before the event'}
        unit="Registrations so far, including at the door"
        period={`6 weeks to ${fmtDay(e.start)}`}
        metricKey="events.registration"
        tab="services"
        search={search}
        summary={`${pick.registered} registered by the event day${prevSum ? `; last edition ${prevSum.registered}` : ''}.`}
        table={{ headers: ['Days before', e.name, ...(prev ? [prev.name] : [])], rows: curve.filter((c) => c.day % 7 === 0 || c.day === curve[curve.length - 1].day).map((c) => [days(c.day), c.total, ...(prev ? [prevCurve.find((p) => p.day === c.day)?.total ?? ''] : [])]) }}
        note={prev ? `The dashed line is ${prev.name}.` : undefined}
      >
        <CurveChart unit="registered" xFormat={(x) => (x === 0 ? 'Event' : x > 0 ? `+${x}d` : `${-x}d`)} curves={[{ key: 'now', label: e.name, color: BRAND.sky, points: curve.map((c) => ({ x: c.day, y: c.total })) }, ...(prev ? [{ key: 'prev', label: prev.name, color: '#8A919A', dashed: true, points: prevCurve.map((c) => ({ x: c.day, y: c.total })) }] : [])]} />
      </ChartCard>
      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          accent={colorAt(1)}
          title={`${fmtCount(pick.noShow)} registered but did not come`}
          unit="People"
          period={fmtDay(e.start)}
          metricKey="events.registration"
          tab="services"
          search={search}
          summary={`Registered ${pick.registered}, paid ${pick.paid}, attended ${pick.attended}.`}
          table={{ headers: ['Step', 'People'], rows: [['Registered', pick.registered], ...(e.fee ? [['Paid in full', pick.paid]] : []), ['Attended', pick.attended]] as (string | number)[][] }}
        >
          <BarList colors={[BRAND.blue, BRAND.sky, '#3BA776']} items={[{ key: 'reg', label: 'Registered', value: pick.registered }, ...(e.fee ? [{ key: 'paid', label: 'Paid in full', value: pick.paid }] : []), { key: 'att', label: 'Attended', value: pick.attended }]} />
        </ChartCard>
        <ChartCard
          accent={colorAt(2)}
          title="Attendance by session"
          unit="People present"
          period={fmtDay(e.start)}
          metricKey="events.registration"
          tab="services"
          search={search}
          summary={pick.sessions.map((s) => `${s.name}: ${s.present}`).join('; ')}
          table={{ headers: ['Session', 'Date', 'Present'], rows: pick.sessions.map((s) => [s.name, fmtDay(s.date), s.present]) }}
        >
          <BarList items={pick.sessions.map((s) => ({ key: s.name, label: s.name, value: s.present }))} />
        </ChartCard>
        <ChartCard
          accent={colorAt(3)}
          title={prevSum ? `Compared with ${prev!.name}` : 'Registration and feedback'}
          unit="This event and its last edition"
          period={fmtDay(e.start)}
          metricKey="events.fees"
          tab="services"
          search={search}
          summary="Registration, attendance, fees, cost and feedback."
          table={{ headers: ['', e.name, ...(prevSum ? [prev!.name] : [])], rows: eventRows(pick, prevSum, d.money) }}
        >
          <dl className="grid grid-cols-1 gap-x-6 text-[13px] sm:grid-cols-[1fr_auto_auto]">
            <dt className="hidden sm:block" />
            <dd className="hidden px-2 pb-1 text-right text-[12px] font-bold text-[#2B4373] sm:block">This time</dd>
            <dd className="hidden px-2 pb-1 text-right text-[12px] font-bold text-[#5C636B] sm:block">{prevSum ? 'Last time' : ''}</dd>
            {eventRows(pick, prevSum, d.money).map(([label, a, b]) => (
              <div key={label as string} className="contents">
                <dt className="border-t border-[#EEF0F4] py-1.5 font-semibold text-[#363F48]">{label}</dt>
                <dd className="border-t border-[#EEF0F4] px-2 py-1.5 text-right font-bold tabular-nums text-[#1B2A4E]">{a}</dd>
                <dd className="border-t border-[#EEF0F4] px-2 py-1.5 text-right tabular-nums text-[#5C636B]">{b ?? ''}</dd>
              </div>
            ))}
          </dl>
        </ChartCard>
        <ChartCard
          accent={colorAt(4)}
          title={pick.firstVisits.length ? `${fmtCount(pick.firstVisits.length)} first time visitors came through this event` : 'First time visitors'}
          unit="Visitors"
          period={fmtDay(e.start)}
          metricKey="events.toPathway"
          tab="services"
          search={search}
          summary={`${pick.firstVisits.length} first time visitors; ${pick.joinedPathway.length} became regular.`}
          table={{ headers: ['Step', 'People'], rows: [['First visit at the event', pick.firstVisits.length], ['Became regular visitors', pick.pathwayReady ? pick.joinedPathway.length : 'Too early']] }}
          note={pick.pathwayReady ? undefined : 'Visitors need 6 weeks after the event to show whether they came back.'}
        >
          {pick.firstVisits.length ? (
            <BarList colors={[BRAND.sky, '#3BA776']} items={[{ key: 'fv', label: 'First visit at the event', value: pick.firstVisits.length, onOpen: () => open({ title: `First visit at ${e.name}`, people: pick.firstVisits, kind: 'visitors' }) }, { key: 'reg', label: 'Became regular visitors', value: pick.pathwayReady ? pick.joinedPathway.length : 0, display: pick.pathwayReady ? undefined : 'Too early', onOpen: pick.pathwayReady ? () => open({ title: `Regular visitors from ${e.name}`, people: pick.joinedPathway, kind: 'visitors' }) : undefined }]} />
          ) : (
            <p className="text-[13px] text-[#5C636B]">No first time visitors were recorded at this event.</p>
          )}
        </ChartCard>
      </div>
      <InsightPanel ctx={ctx} page="services" onPeople={open} />
      <AttentionList
        items={[
          { key: 'noshow', title: 'people registered and did not come', detail: 'A short call shows you noticed.', count: pick.noShow, actions: [{ label: 'See people', onClick: () => open({ title: `Did not come to ${e.name}`, people: Y.registrationsIn(ctx, e, d.branches).filter((r) => !r.attended).map((r) => r.person), kind: 'people' }) }] },
                { key: 'owed', title: 'people still owe part of their fee', detail: e.fee ? `${fmtGhs(pick.outstanding)} in total.` : 'This event is free.', count: e.fee ? Y.registrationsIn(ctx, e, d.branches).filter((r) => r.paid < r.due).length : 0, actions: [{ label: 'See people', onClick: () => open({ title: `Owing for ${e.name}`, people: Y.registrationsIn(ctx, e, d.branches).filter((r) => r.paid < r.due).map((r) => r.person), kind: 'people' }) }] },
        ].filter((i) => d.money || i.key !== 'owed')}
        empty="Nothing needs attention for this event."
      />
      <EventTable d={d} />
      {modal}
    </>
  );
}

function eventRows(a: Y.EventSummary, b: Y.EventSummary | undefined, money: boolean): (string | number)[][] {
  const row = (label: string, f: (s: Y.EventSummary) => string) => [label, f(a), ...(b ? [f(b)] : [])];
  return [
    row('Registered', (s) => fmtCount(s.registered)),
    row('Attended', (s) => `${fmtCount(s.attended)} (${s.registered ? fmtPct(s.attended / s.registered) : '0%'})`),
    ...(money
      ? [
          row('Fees collected', (s) => (s.event.fee ? fmtGhs(s.collected) : 'Free')),
          row('Still owed', (s) => (s.event.fee ? fmtGhs(s.outstanding) : '')),
          row('Cost per attendee', (s) => (s.costPerAttendee === null ? '' : fmtGhs(s.costPerAttendee))),
        ]
      : []),
    row('Feedback (out of 5)', (s) => (s.feedback ? `${s.feedback.average.toFixed(1)} from ${s.feedback.answers}` : 'Too few answers')),
  ];
}
