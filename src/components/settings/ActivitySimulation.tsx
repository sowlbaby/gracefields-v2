import { ArrowRight } from 'lucide-react';
import { SampleDataBadge } from '../ui';
import { ActivityRule, activityRuleText, SimCounts, simulateActivity } from '../../settings/processes';

const STATES: (keyof SimCounts)[] = ['Active', 'At risk', 'Inactive'];

function Delta({ from, to }: { from: number; to: number }) {
  const d = to - from;
  return (
    <span className="tabular-nums">
      {from.toLocaleString()}
      {d !== 0 && (
        <>
          <ArrowRight className="mx-1 inline h-3 w-3 text-[#8A919A]" aria-label="becomes" />
          <strong className="text-[#1B2A4E]">{to.toLocaleString()}</strong>
          <span className="ml-1 text-[11.5px] font-semibold text-[#5C636B]">({d > 0 ? `+${d}` : d})</span>
        </>
      )}
    </span>
  );
}

/** Active, At risk and Inactive by branch now, and with the proposed rule. Required before publishing a rule change. */
export function ActivitySimulation({ current, proposed }: { current: ActivityRule; proposed: ActivityRule }) {
  const rows = simulateActivity(current, proposed);
  const total = rows.reduce((n, r) => n + r.changed, 0);
  const people = rows.reduce((n, r) => n + r.now.Active + r.now['At risk'] + r.now.Inactive, 0);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="text-[13.5px] font-bold text-[#1B2A4E]" role="status">
          {total === 0 ? 'Nobody would change status.' : `${total.toLocaleString()} of ${people.toLocaleString()} people would change status.`}
        </p>
        <SampleDataBadge />
      </div>
      <dl className="mb-3 grid gap-2 text-[12.5px] md:grid-cols-2">
        <div className="rounded-[12px] border border-[#D8DDE5] bg-[#F7F8FB] p-3">
          <dt className="font-bold text-[#8A919A]">Now</dt>
          <dd className="mt-1 text-[#363F48]">{activityRuleText(current)}</dd>
        </div>
        <div className="rounded-[12px] border border-[#A6CE39] bg-[#F6FAEE] p-3">
          <dt className="font-bold text-[#4A6114]">With the change</dt>
          <dd className="mt-1 text-[#1B2A4E]">{activityRuleText(proposed)}</dd>
        </div>
      </dl>
      <div className="relative overflow-x-auto">
        <table className="gf-table w-full min-w-[620px] text-left text-[13px]">
          <caption className="sr-only">Members by activity status in each branch, now and with the proposed rule</caption>
          <thead className="text-[11.5px] font-bold text-[#8A919A]">
            <tr>
              <th scope="col" className="py-2 pr-3">Branch</th>
              {STATES.map((s) => <th key={s} scope="col" className="py-2 pr-3">{s}</th>)}
              <th scope="col" className="py-2 text-right">Would change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.branchId}>
                <th scope="row" className="py-2.5 pr-3 font-semibold text-[#1B2A4E]">{r.branch}</th>
                {STATES.map((s) => <td key={s} className="py-2.5 pr-3 text-[#363F48]"><Delta from={r.now[s]} to={r.next[s]} /></td>)}
                <td className="py-2.5 text-right font-bold tabular-nums text-[#1B2A4E]">{r.changed.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] text-[#5C636B]">Worked out from a modelled membership the size of each branch. Exempt people are left out.</p>
    </div>
  );
}
