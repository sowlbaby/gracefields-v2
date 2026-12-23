import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AssimPersonCard, INITIAL_ASSIM_PEOPLE } from '../../data/assimilationData';
import { AkwaabaSubmission, makeInitials } from '../../data/akwaabaData';
import { AkwaabaMobileForm } from '../../components/assimilation/AkwaabaMobileForm';

export function AkwaabaCapturePage() {
  const [people, setPeople] = useState<AssimPersonCard[]>(INITIAL_ASSIM_PEOPLE);
  const [toast, setToast] = useState<string | null>(null);

  const handleSubmit = (sub: AkwaabaSubmission) => {
    setPeople((prev) => {
      if (sub.mode === 'returning' && sub.existingId) {
        return prev.map((p) =>
          p.id === sub.existingId
            ? {
                ...p,
                progressDone: Math.min(3, sub.nextVisitCount),
                progressLabel: `${Math.min(3, sub.nextVisitCount)}/3 visits`,
              }
            : p
        );
      }
      return [
        {
          id: `ak-${Date.now()}`,
          name: sub.name,
          initials: makeInitials(sub.name),
          branch: sub.branch,
          locality: sub.locality,
          phone: sub.phone,
          stage: 'first',
          daysInStage: 0,
          assignedTo: sub.assignedTo,
          assignedInitials: sub.assignedInitials,
          progressDone: 1,
          progressTotal: 3,
          progressLabel: '1/3 visits',
        },
        ...prev,
      ];
    });
    setToast(
      sub.mode === 'returning'
        ? `Returning visit ${sub.nextVisitCount} logged for ${sub.name}`
        : `${sub.name} registered · Welcome SMS sent`
    );
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="py-2">
      <AkwaabaMobileForm
        branch="Ahodwo (Main)"
        people={people}
        onSubmitVisitor={handleSubmit}
      />
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1B2A4E] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#A6CE39]" />
          {toast}
        </div>
      )}
    </div>
  );
}
