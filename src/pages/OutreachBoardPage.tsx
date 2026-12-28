import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Trophy } from 'lucide-react';
import { ProgressRing } from '../components/ui';
import { FollowUpHub } from '../components/assimilation/FollowUpHub';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { OUTREACH_TEAM } from '../data/followUpData';

/** First lemon, second blue, third soft blue. */
const RANK_TONE = ['bg-[#A6CE39] text-[#1B2A4E]', 'bg-[#2B4373] text-white', 'bg-[#DCE6F7] text-[#1B2A4E]'];

export function OutreachBoardPage() {
  const navigate = useNavigate();
  const { tasks, logAttempt, closeTask, handOffHomecell, moveTaskColumn, reassignTask } = useVisitors();
  const { role } = useAuthRole();

  const teamPerf = useMemo(
    () =>
      OUTREACH_TEAM.map((m) => {
        const mine = tasks.filter((t) => t.assignedTo === m.name);
        const overdue = mine.filter((t) => t.isOverdue && t.column !== 'closed').length;
        const closed = mine.filter((t) => t.column === 'closed').length;
        const onTimePct = mine.length === 0 ? 100 : Math.round(((mine.length - overdue) / mine.length) * 100);
        return { ...m, total: mine.length, overdue, closed, onTimePct };
      }),
    [tasks],
  );
  const ranked = useMemo(
    () => [...teamPerf].sort((a, b) => b.onTimePct - a.onTimePct || b.closed - a.closed || a.overdue - b.overdue),
    [teamPerf],
  );

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="Outreach lead board"
        subtitle="Team board, escalations & SLA"
        tooltip="Drag tasks across stages or drop onto a team member pill to reassign. Overdue tasks escalate automatically."
      />

      {/* Team leaderboard: best on-time first, then most closed. */}
      <section className="gf-card p-5">
        <div className="-mx-5 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6DCE8] px-5 pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#F1F8E0] text-[#3F5D0A]">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[15.5px] font-bold leading-tight text-[#1B2A4E]">Team leaderboard</h3>
              <p className="text-[11.5px] font-medium text-[#8A919A]">Ranked by on-time follow up, then tasks closed</p>
            </div>
          </div>
        </div>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ranked.map((m, i) => {
            const top = i === 0 && m.total > 0;
            const open = m.total - m.closed;
            return (
              <li
                key={m.name}
                className={`relative flex flex-col gap-3 rounded-[18px] border p-4 ${
                  top ? 'border-[#A6CE39] bg-[#F6FAEC] ring-1 ring-[#A6CE39]' : 'border-[#C9D2E0] bg-[#F5F7FB]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="relative shrink-0">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2A4E] text-[12px] font-bold text-white ring-[3px] ring-white">
                      {m.initials}
                    </span>
                    <span
                      className={`absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold ring-2 ring-white ${RANK_TONE[i] ?? 'bg-[#E8ECF5] text-[#1B2A4E]'}`}
                      aria-label={`Rank ${i + 1}`}
                    >
                      {i + 1}
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[13.5px] font-bold text-[#1B2A4E]">
                      <span className="truncate">{m.name}</span>
                      {top && <Crown className="h-3.5 w-3.5 shrink-0 text-[#5E8A12]" aria-label="Top of the board" />}
                    </p>
                    <p className="text-[11px] font-semibold tabular-nums text-[#8A919A]">
                      {m.total} {m.total === 1 ? 'task' : 'tasks'}
                    </p>
                  </div>
                  <ProgressRing
                    value={m.onTimePct}
                    size={46}
                    strokeWidth={4.5}
                    progressColor={m.overdue > 0 ? '#F0A23B' : '#A6CE39'}
                    label={`${m.name} on time`}
                  />
                </div>
                <dl className="grid grid-cols-3 gap-1.5 border-t border-[#DDE3EC] pt-3 text-center">
                  {[
                    { label: 'Open', value: open, tone: 'text-[#1B2A4E]' },
                    { label: 'Overdue', value: m.overdue, tone: m.overdue > 0 ? 'text-[#A42E27]' : 'text-[#1B2A4E]' },
                    { label: 'Closed', value: m.closed, tone: 'text-[#1F6B4A]' },
                  ].map((x) => (
                    <div key={x.label} className="rounded-[12px] border border-[#D3DAE6] bg-white px-1 py-1.5">
                      <dt className="sr-only">{x.label}</dt>
                      <dd className={`text-[14px] font-extrabold leading-tight tabular-nums ${x.tone}`}>{x.value}</dd>
                      <dd aria-hidden="true" className="text-[10.5px] font-medium text-[#5C636B]">{x.label}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ol>
      </section>

      <FollowUpHub
        tasks={tasks}
        defaultView="board"
        branch="All branches"
        onLogAttempt={(id, att) => logAttempt(id, att, role.personaName)}
        onCloseTask={(id) => closeTask(id, role.personaName)}
        onHandOffHomecell={(id, cell, leader) => handOffHomecell(id, cell, leader, role.personaName)}
        onMoveColumn={(id, col) => moveTaskColumn(id, col, role.personaName)}
        onReassignTask={(id, name, initials) => reassignTask(id, name, initials, role.personaName)}
        onOpenPerson={(personId) => {
          const t = tasks.find((x) => x.personId === personId);
          navigate(t ? `/visitors/${t.id}` : `/people/${personId}`);
        }}
      />
    </div>
  );
}
