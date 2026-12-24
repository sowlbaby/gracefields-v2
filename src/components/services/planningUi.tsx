import { useServices } from '../../context/ServicesContext';
import { ChurchEvent, Scope, ServiceOccurrence, fmtDay, fmtTime, segmentStarts, segmentTotals, typeById } from '../../data/servicesData';

const monthEnd = (period: string) => new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).toISOString().slice(0, 10);
const inScope = (scope: Scope, s: Scope) => s === scope || s === 'Church wide';

/** Read-only order of service for a reviewer. */
export function OrderPreview({ s }: { s: ServiceOccurrence }) {
  const starts = segmentStarts(s);
  const totals = segmentTotals(s);
  return (
    <div className="space-y-3">
      {totals.map(({ session, planned, slot }) => (
        <p key={session.id} className={`text-[12.5px] font-semibold ${planned > slot ? 'text-[#A42E27]' : 'text-[#5C636B]'}`}>
          {session.name}: {planned} of {slot} min{planned > slot ? ` · ${planned - slot} over` : ''}
        </p>
      ))}
      <ol className="divide-y divide-[#EEF1F6] rounded-[12px] border border-[#DDE0E6]">
        {s.order.map((o, i) => (
          <li key={o.id} className="flex min-h-[44px] items-center gap-3 px-3 py-1.5 text-[13px]">
            <span className="w-[64px] shrink-0 font-bold tabular-nums text-[#2B4373]">{fmtTime(starts[i])}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-[#1B2A4E]">{o.name}</span>
              {o.notes && <span className="block text-[12px] text-[#5C636B]">{o.notes}</span>}
            </span>
            <span className="truncate text-[12.5px] text-[#5C636B]">{o.person ?? 'Unassigned'}</span>
            <span className="w-10 text-right tabular-nums text-[#5C636B]">{o.minutes}′</span>
          </li>
        ))}
      </ol>
      {s.roster.length > 0 && (
        <p className="text-[12.5px] text-[#5C636B]">
          Roster: {s.roster.filter((r) => r.person && r.status !== 'Declined').length} of {s.roster.length} filled
          {s.roster.some((r) => r.status === 'Declined') ? ` · ${s.roster.filter((r) => r.status === 'Declined').length} declined` : ''}
        </p>
      )}
    </div>
  );
}

/** Everything planned for a branch in a month, by date. */
export function MonthPreview({ period, scope, compact = false }: { period: string; scope: Scope; compact?: boolean }) {
  const { instances, events } = useServices();
  const from = `${period}-01`;
  const to = monthEnd(period);
  const list = instances.filter((s) => s.date >= from && s.date <= to && inScope(scope, s.branch));
  const evs = events.filter((e) => e.start <= to && e.end >= from);
  const dates = [...new Set([...list.map((s) => s.date), ...evs.map((e) => (e.start < from ? from : e.start))])].sort();
  if (!dates.length) return <p className="py-6 text-center text-[13px] text-[#5C636B]">Nothing planned yet. Approving the calendar generates the month's services from the service types.</p>;
  return (
    <ul className="divide-y divide-[#EEF1F6]">
      {dates.map((d) => (
        <li key={d} className="flex gap-3 py-2">
          <span className="w-16 shrink-0 text-[12.5px] font-bold text-[#1B2A4E]">{fmtDay(d, { weekday: 'short', day: 'numeric' })}</span>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {evs.filter((e) => (e.start < from ? from : e.start) === d).map((e) => (
              <span key={e.id} className="rounded-md px-2 py-0.5 text-[11.5px] font-bold text-white" style={{ backgroundColor: e.color }}>{e.name}</span>
            ))}
            {list.filter((s) => s.date === d).map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-semibold text-[#1B2A4E]" style={{ backgroundColor: `${typeById(s.typeId).color}1A` }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeById(s.typeId).color }} />
                {compact ? s.name.replace(' Service', '') : `${fmtTime(s.start)} ${s.name}`}
              </span>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Year grid: 12 month columns of programmes and events (weekly services left out). */
export function AlmanacGrid({ year }: { year: string }) {
  const { instances, events } = useServices();
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[1100px] grid-cols-12 gap-2">
        {months.map((m) => {
          const from = `${m}-01`;
          const to = monthEnd(m);
          const evs: ChurchEvent[] = events.filter((e) => e.start <= to && e.end >= from);
          const byType = new Map<string, string[]>();
          instances
            .filter((s) => s.date >= from && s.date <= to && typeById(s.typeId).recurrence.kind !== 'weekly' && (s.branch === 'Ahodwo (Main)' || s.branch === 'Church wide'))
            .forEach((s) => byType.set(s.typeId, [...new Set([...(byType.get(s.typeId) ?? []), String(Number(s.date.slice(8)))])]));
          return (
            <div key={m} className="rounded-[12px] border border-[#DDE0E6] p-2.5">
              <p className="mb-2 text-[12.5px] font-bold text-[#1B2A4E]">{fmtDay(from, { month: 'short' })}</p>
              <ul className="space-y-1.5">
                {evs.map((e) => (
                  <li key={e.id} className="rounded-md px-1.5 py-1 text-[11px] font-bold leading-tight text-white" style={{ backgroundColor: e.color }}>
                    {e.name}
                    <span className="block font-semibold opacity-85">{Number(e.start.slice(8))}{e.end !== e.start ? `–${Number(e.end.slice(8))}` : ''}</span>
                  </li>
                ))}
                {[...byType.entries()].map(([id, days]) => (
                  <li key={id} className="text-[11px] leading-tight text-[#363F48]">
                    <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeById(id).color }} />
                    {typeById(id).name}
                    <span className="block text-[#8A919A]">{days.join(', ')}</span>
                  </li>
                ))}
                {evs.length === 0 && byType.size === 0 && <li className="text-[11px] text-[#8A919A]">Nothing yet</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
