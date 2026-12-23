import { useNavigate } from 'react-router-dom';
import { FollowUpHub } from '../components/assimilation/FollowUpHub';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { VisitorsSubNav } from '../components/visitors/VisitorsSubNav';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';

export function FollowUpTasksPage() {
  const navigate = useNavigate();
  const { tasks, logAttempt, closeTask, handOffHomecell, moveTaskColumn, reassignTask } = useVisitors();
  const { role } = useAuthRole();

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="Follow up tasks"
        subtitle="My queue · Fish Model 3-attempt SLA"
        tooltip="Call or WhatsApp auto-logs an attempt. Tasks require an approved outcome or 3 unreachable attempts before closing."
      />

      <VisitorsSubNav />

      <FollowUpHub
        tasks={tasks}
        defaultView="my"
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
