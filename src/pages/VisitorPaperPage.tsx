import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AkwaabaBulkEntry } from '../components/assimilation/AkwaabaBulkEntry';
import { VisitorsHeroCard } from '../components/visitors/VisitorsHeroCard';
import { VisitorsSubNav } from '../components/visitors/VisitorsSubNav';
import { usePeople } from '../context/PeopleContext';
import { useVisitors } from '../context/VisitorsContext';
import { useAuthRole } from '../context/AuthRoleContext';
import { AssimPersonCard } from '../data/assimilationData';
import { AkwaabaSubmission, SERVICE_QR_OPTIONS } from '../data/akwaabaData';
import { BRANCHES } from '../data/mockData';
import { inputBaseClasses } from '../components/ui';

export function VisitorPaperPage() {
  const { people } = usePeople();
  const { tasks, metaByTaskId, registerVisitor } = useVisitors();
  const { role } = useAuthRole();

  const [branchName, setBranchName] = useState('Ahodwo (Main)');
  const [service, setService] = useState(SERVICE_QR_OPTIONS[1].label);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [toast, setToast] = useState<string | null>(null);

  // Map both PeopleContext and VisitorsContext into AssimPersonCard[] for duplicate check
  const knownPeople = useMemo<AssimPersonCard[]>(() => {
    const fromTasks: AssimPersonCard[] = tasks.map((t) => ({
      id: t.personId,
      name: t.name,
      initials: t.initials,
      phone: t.phone,
      branch: t.branch,
      locality: t.locality,
      stage: t.stage,
      assignedTo: t.assignedTo,
      assignedInitials: t.assignedInitials,
      lastActivity: metaByTaskId[t.id]?.lastVisitDate ?? 'Recent',
      daysInStage: 2,
      progressDone: metaByTaskId[t.id]?.visitCount ?? 1,
      progressTotal: 3,
      progressLabel: 'visits',
      dueStatus: t.isOverdue ? 'overdue' : 'on-track',
    }));

    const seenPhones = new Set(fromTasks.map((p) => p.phone.replace(/\D/g, '')));
    const fromPeople: AssimPersonCard[] = people
      .filter((p) => !seenPhones.has(p.phone.replace(/\D/g, '')))
      .map((p) => ({
        id: p.id,
        name: p.fullName,
        initials: p.initials,
        phone: p.phone,
        branch: p.branchName,
        locality: p.locality,
        stage: 'member',
        assignedTo: 'Efua Mensah',
        assignedInitials: 'EM',
        lastActivity: p.lastAttended,
        daysInStage: 1,
        progressDone: p.visitCount ?? 1,
        progressTotal: 3,
        progressLabel: 'visits',
        dueStatus: 'on-track',
      }));

    return [...fromTasks, ...fromPeople];
  }, [tasks, metaByTaskId, people]);

  const handleSaveBulk = (submissions: AkwaabaSubmission[]) => {
    let created = 0;
    let returning = 0;
    const formattedDate = new Date(serviceDate).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    submissions.forEach((sub) => {
      const parts = sub.name.trim().split(/\s+/);
      const res = registerVisitor(
        {
          firstName: parts[0] ?? sub.name,
          lastName: parts.slice(1).join(' ') || 'Visitor',
          phone: sub.phone,
          whatsapp: sub.whatsapp,
          whatsappSameAsPhone: true,
          locality: sub.locality,
          branchName,
          serviceAttended: service,
          howHeard: sub.howHeard,
          invitedBy: sub.invitedBy,
          consent: true,
          source: 'Paper entry',
          visitDate: formattedDate,
        },
        role.personaName,
      );
      if (res.mode === 'returning') returning += 1;
      else created += 1;
    });

    setToast(`Saved ${created} new & ${returning} returning visitor${returning === 1 ? '' : 's'}`);
    window.setTimeout(() => setToast(null), 3500);
  };

  return (
    <div className="space-y-6 pb-10">
      <VisitorsHeroCard
        title="Paper form entry"
        subtitle="Batch capture for Sunday visitor slips"
        tooltip="Use Tab to jump between cells. Phone numbers matching existing records automatically log a returning visit."
      />

      <VisitorsSubNav />

      {/* Service & Date bar */}
      <section className="gf-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
        <div>
          <label htmlFor="pp-branch" className="mb-1 block text-[11.5px] font-bold text-[#8A919A]">
            Branch
          </label>
          <select
            id="pp-branch"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            className={inputBaseClasses}
          >
            {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pp-service" className="mb-1 block text-[11.5px] font-bold text-[#8A919A]">
            Service
          </label>
          <select
            id="pp-service"
            value={service}
            onChange={(e) => setService(e.target.value)}
            className={inputBaseClasses}
          >
            {SERVICE_QR_OPTIONS.map((s) => (
              <option key={s.id} value={s.label}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pp-date" className="mb-1 block text-[11.5px] font-bold text-[#8A919A]">
            Date
          </label>
          <input
            id="pp-date"
            type="date"
            value={serviceDate}
            onChange={(e) => setServiceDate(e.target.value)}
            className={`${inputBaseClasses} tabular-nums`}
          />
        </div>
      </section>

      <AkwaabaBulkEntry branch={branchName} people={knownPeople} onSaveBulk={handleSaveBulk} />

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
