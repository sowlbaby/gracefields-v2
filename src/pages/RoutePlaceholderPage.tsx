import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { EmptyState, SampleDataBadge, StatusPill } from '../components/ui';
import { useAuthRole } from '../context/AuthRoleContext';

interface RoutePlaceholderPageProps {
  title: string;
  description: string;
  stepNumber: number;
  mobileHint?: boolean;
}

export function RoutePlaceholderPage({
  title,
  description,
  stepNumber,
  mobileHint = false,
}: RoutePlaceholderPageProps) {
  const navigate = useNavigate();
  const { role } = useAuthRole();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-[#1B2A4E] sm:text-2xl">
              {title}
            </h2>
            <SampleDataBadge />
          </div>
          <p className="mt-1 text-sm text-[#5C636B]">{description}</p>
        </div>
        <StatusPill label={`Scheduled for Step ${stepNumber}`} variant="info" />
      </div>

      <EmptyState
        icon={<Layers className="h-6 w-6" />}
        title={`${title} is ready to be built next`}
        description={
          mobileHint
            ? `This mobile-first (390px) view will be built in Step ${stepNumber} using the Gracefields theme and 44px touch targets.`
            : `Currently pausing after Step 1 (app shell, theme and role switcher). Approve to proceed with the remaining screens in delivery order.`
        }
        action={
          <button
            type="button"
            onClick={() => navigate(role.id === 'leadership' ? '/' : '/')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] bg-[#A6CE39] px-4 py-2 text-sm font-bold text-[#1B2A4E] hover:bg-[#96BC2F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4E]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Step 1 overview
          </button>
        }
      />
    </div>
  );
}
