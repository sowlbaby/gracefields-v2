import { useMemo, useState } from 'react';
import { BookOpenCheck, Bookmark, Clock, EyeOff, Headphones, Lightbulb, Lock, LucideIcon, MapPin, Share2, Sparkles, Users } from 'lucide-react';
import { TINT, WordHead, WordKpis } from '../../components/word/WordHeroCard';
import { explain, insightsFor, MIN_PEOPLE, sampleTotals, Scope, Shown } from '../../word/insights';
import { todayIso } from '../../word/management';

const SCOPES: { id: string; label: string; scope: Scope }[] = [
  { id: 'all', label: 'Whole church', scope: {} },
  { id: 'ahodwo', label: 'Ahodwo (Main)', scope: { branchId: 'ahodwo' } },
  { id: 'branch-1', label: 'Branch 1', scope: { branchId: 'branch-1' } },
  { id: 'youth', label: 'Youth group', scope: { branchId: 'ahodwo', groupId: 'grp-youth' } },
  { id: 'ayeduase', label: 'Ayeduase Homecell', scope: { branchId: 'ahodwo', groupId: 'grp-ayeduase' } },
];

const show = (n: Shown, suffix = '') => (n === null ? `Fewer than ${MIN_PEOPLE}` : `${n.toLocaleString()}${suffix}`);
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

function Row({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: Shown; }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex items-center gap-2.5 text-[14px] font-semibold text-[#1B2A4E]"><Icon className="h-4 w-4 text-[#5C636B]" aria-hidden="true" />{label}</span>
      <span className={`text-[14px] tabular-nums ${value === null ? 'text-[#8A919A]' : 'font-bold text-[#1B2A4E]'}`}>{show(value)}</span>
    </div>
  );
}

/** M8: totals only. Figures under 5 people are hidden, by branch and group too. No names and no export of individuals. */
export function InsightsTab() {
  const [scopeId, setScopeId] = useState('all');
  const { days, plans } = useMemo(() => sampleTotals(todayIso()), []);
  const scope = SCOPES.find((s) => s.id === scopeId)!.scope;
  const i = useMemo(() => insightsFor(days, plans, scope), [days, plans, scope]);
  const lines = explain(i);
  const peak = Math.max(1, ...i.byHour.map((n) => n ?? 0));

  return (
    <div className="space-y-6" data-word-insights>
      <section className="gf-card flex flex-wrap items-center justify-between gap-4 p-6">
        <WordHead icon={Lock} tint={TINT.teal} title="Totals only, last 14 days" detail={`No names, no "not reading" list, no export of individuals. Figures under ${MIN_PEOPLE} people are hidden. Use this to improve the content, not to judge people.`} />
        <label className="flex items-center gap-2 text-[13px] font-semibold text-[#1B2A4E]">
          <MapPin className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Show for</span>
          <select value={scopeId} onChange={(e) => setScopeId(e.target.value)} className="h-10 rounded-lg border border-[#DDE0E6] bg-white px-3 text-[13px]" data-insights-scope>
            {SCOPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      </section>

      <div className="[&_[data-word-kpis]]:mt-0 [&_[data-word-kpis]]:px-0 [&_[data-word-kpis]]:sm:px-0">
        <WordKpis
          items={[
            { label: 'Opened', value: show(i.opened), icon: BookOpenCheck, tint: TINT.navy },
            { label: 'Finished', value: i.finishRate === null ? show(i.finished) : `${i.finishRate}%`, icon: Sparkles, tint: TINT.lemon },
            { label: 'Readers on the busiest day', value: show(i.activeReaders), icon: Users, tint: TINT.teal },
            { label: 'Best time of day', value: i.bestHour === null ? '—' : hourLabel(i.bestHour), icon: Clock, tint: TINT.amber },
          ]}
        />
      </div>

      <section className="gf-card p-6" data-insights-explain>
        <WordHead icon={Lightbulb} tint={TINT.lemon} title="What this tells us" />
        <ul className="mt-4 space-y-2">
          {lines.map((l) => <li key={l} className="rounded-xl bg-[#F8F9FB] px-4 py-3 text-[14px] text-[#1B2A4E]">{l}</li>)}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="gf-card p-6">
          <WordHead icon={Clock} tint={TINT.amber} title="When people open it" detail="Hours with fewer than 5 people are left empty." />
          <div className="mt-5 flex h-40 items-end gap-1" role="img" aria-label={i.bestHour === null ? 'Not enough readers to show' : `Busiest around ${hourLabel(i.bestHour)}`}>
            {i.byHour.map((n, h) => (
              <div key={h} className="flex flex-1 flex-col items-center gap-1">
                <div className={`w-full rounded-t ${n === null ? 'bg-transparent' : h === i.bestHour ? 'bg-[#A6CE39]' : 'bg-[#C9D3E8]'}`} style={{ height: `${n === null ? 0 : Math.max(4, (n / peak) * 140)}px` }} />
                <span className="text-[9px] text-[#8A919A]">{h % 6 === 0 ? hourLabel(h) : ''}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="gf-card p-6">
          <WordHead icon={BookOpenCheck} tint={TINT.navy} title="Totals" />
          <div className="mt-2 divide-y divide-[#ECEEF2]">
            <Row icon={BookOpenCheck} label="Opened" value={i.opened} />
            <Row icon={Sparkles} label="Finished" value={i.finished} />
            <Row icon={Bookmark} label="Saved" value={i.saved} />
            <Row icon={Share2} label="Shared" value={i.shared} />
            <Row icon={Headphones} label="Listened (audio is not switched on)" value={i.listened} />
            <Row icon={Users} label="Read in English" value={i.language.en} />
            <Row icon={Users} label="Read in Twi" value={i.language.tw} />
          </div>
        </section>
      </div>

      {i.planStarts.length > 0 && (
        <section className="gf-card p-6">
          <WordHead icon={MapPin} tint={TINT.purple} title="Reading plans" detail="Starts, active readers, and where readers who stop tend to stop." />
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead className="text-[11px] uppercase tracking-wide text-[#8A919A]">
                <tr><th className="py-2">Plan</th><th>Started</th><th>Active</th><th>Where readers stop</th></tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2]">
                {i.planStarts.map((p) => (
                  <tr key={p.name}>
                    <td className="py-3 font-semibold text-[#1B2A4E]">{p.name}</td>
                    <td className={p.starts === null ? 'text-[#8A919A]' : 'tabular-nums'}>{show(p.starts)}</td>
                    <td className={p.active === null ? 'text-[#8A919A]' : 'tabular-nums'}>{show(p.active)}</td>
                    <td className="text-[#5C636B]">{i.whereStop.filter((w) => w.plan === p.name && w.n !== null).map((w) => `${w.label} (${w.n})`).join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="flex items-center gap-2 text-[12px] font-medium text-[#8A919A]"><EyeOff className="h-4 w-4" aria-hidden="true" />Sample figures. These totals are never used for activity status, follow up or leadership choices.</p>
    </div>
  );
}
