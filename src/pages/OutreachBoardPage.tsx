import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { FollowUpHub } from '../components/assimilation/FollowUpHub';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { VisitorsSubNav } from '../components/visitors/VisitorsSubNav';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { OUTREACH_TEAM } from '../data/followUpData';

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

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="Outreach lead board"
        subtitle="Team board, escalations & SLA"
        tooltip="Drag tasks across stages or drop onto a team member pill to reassign. Overdue tasks escalate automatically."
      />

      <VisitorsSubNav />

      {/* Team performance card */}
      <section className="gf-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#F1F8E0] text-[#3F5D0A]">
            <TrendingUp className="h-4 w-4" />
          </span>
          <h3 className="text-[15.5px] font-bold text-[#1B2A4E]">Team performance</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {teamPerf.map((m) => (
            <div key={m.name} className="rounded-[16px] bg-[#F4F6FA] p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1B2A4E] text-[11px] font-bold text-white">
                  {m.initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-bold text-[#1B2A4E]">{m.name}</p>
                  <p className="text-[11px] font-semibold text-[#8A919A] tabular-nums">
                    {m.total} tasks · {m.closed} closed
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#5C636B]">On-time</span>
                <span
                  className={`font-extrabold tabular-nums ${
                    m.overdue > 0 ? 'text-[#A42E27]' : 'text-[#1F6B4A]'
                  }`}
                >
                  {m.onTimePct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
                <div
                  className={`h-full rounded-full ${m.overdue > 0 ? 'bg-[#F0A23B]' : 'bg-[#A6CE39]'}`}
                  style={{ width: `${m.onTimePct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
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
