import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Home, MapPin, Phone, UserCheck } from 'lucide-react';
import { HomecellHandOffStatus, useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { HOMECELL_BY_LOCALITY } from '../data/followUpData';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { VisitorsSubNav } from '../components/visitors/VisitorsSubNav';
import { StatusPill } from '../components/ui';

const NEXT_STATUS: Record<HomecellHandOffStatus, HomecellHandOffStatus | null> = {
  Pending: 'Handed off',
  'Handed off': 'Accepted',
  Accepted: 'Joined',
  Joined: null,
};

const ACTION_LABEL: Record<HomecellHandOffStatus, string> = {
  Pending: 'Hand off',
  'Handed off': 'Mark accepted',
  Accepted: 'Mark joined',
  Joined: 'Joined',
};

export function HomecellHandOffPage() {
  const navigate = useNavigate();
  const { tasks, metaByTaskId, handOffHomecell, updateHomecellStatus } = useVisitors();
  const { role } = useAuthRole();
  const [toast, setToast] = useState<string | null>(null);

  // Group regular visitors & NMC candidates by Kumasi locality
  const grouped = useMemo(() => {
    const candidates = tasks.filter((t) => t.stage === 'regular' || t.stage === 'nmc');
    const map: Record<string, typeof candidates> = {};
    candidates.forEach((t) => {
      const key = t.locality || 'Ahodwo';
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return Object.entries(map);
  }, [tasks]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="Homecell hand off"
        subtitle="Placement queue grouped by Kumasi locality"
        tooltip="Regular visitors grouped by Kumasi locality with the nearest suggested Homecell leader."
      />

      <VisitorsSubNav />

      <div className="space-y-5">
        {grouped.map(([locality, list]) => {
          const cell = HOMECELL_BY_LOCALITY[locality] ?? HOMECELL_BY_LOCALITY.Ahodwo;
          return (
            <section key={locality} className="gf-card space-y-4 p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-[#F2F4F8] pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-[#F1F8E0] text-[#3F5D0A]">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-[17px] font-bold text-[#1B2A4E]">{locality}</h3>
                    <p className="text-[12.5px] font-medium text-[#8A919A]">
                      Suggested: <strong className="text-[#1B2A4E]">{cell.cellName}</strong> · {cell.leader}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F6FA] px-3.5 py-1.5 text-[12px] font-semibold tabular-nums text-[#2B4373]">
                  <Phone className="h-3.5 w-3.5" />
                  {cell.phone}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {list.map((task) => {
                  const status: HomecellHandOffStatus = metaByTaskId[task.id]?.homecellStatus ?? 'Pending';
                  const nextStatus = NEXT_STATUS[status];
                  return (
                    <article
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#F4F6FA] p-4"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/visitors/${task.id}`)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B2A4E] text-[12px] font-bold text-white">
                          {task.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[#1B2A4E] hover:underline">
                            {task.name}
                          </p>
                          <p className="text-[11.5px] text-[#8A919A]">
                            Visit {metaByTaskId[task.id]?.visitCount ?? 3} · {task.branch}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2">
                        <StatusPill
                          label={status}
                          variant={
                            status === 'Joined'
                              ? 'active'
                              : status === 'Accepted'
                                ? 'accent'
                                : status === 'Handed off'
                                  ? 'info'
                                  : 'warning'
                          }
                        />
                        {nextStatus ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (status === 'Pending') {
                                handOffHomecell(task.id, cell.cellName, cell.leader, role.personaName);
                              } else {
                                updateHomecellStatus(task.id, nextStatus, role.personaName);
                              }
                              showToast(`${task.name} → ${nextStatus}`);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#A6CE39] px-4 text-[12px] font-bold text-[#1B2A4E] hover:bg-[#96BC2F]"
                          >
                            <Home className="h-3.5 w-3.5" />
                            {ACTION_LABEL[status]}
                          </button>
                        ) : (
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#3BA776]/15 text-[#1F6B4A]">
                            <UserCheck className="h-4 w-4" />
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
