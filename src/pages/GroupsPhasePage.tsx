import { useNavigate } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { GroupsHeroCard } from '../components/groups/GroupsHeroCard';
import { EmptyState } from '../components/ui';

/** Placeholder for Groups screens scheduled in a later build phase, or not in the spec yet. */
export function GroupsPhasePage({ title, phase, description }: { title: string; phase?: number; description: string }) {
  const heading = phase ? `Scheduled for Phase ${phase}` : 'Not scheduled yet';
  const navigate = useNavigate();
  return (
    <div className="space-y-6 pb-10">
      <GroupsHeroCard title={title} subtitle={heading} />
      <EmptyState
        icon={<Hammer className="h-6 w-6" />}
        title={heading}
        description={description}
        action={
          <button type="button" onClick={() => navigate('/groups')} className="min-h-[44px] rounded-full bg-[#1B2A4E] px-5 text-[13px] font-bold text-white">
            All groups
          </button>
        }
      />
    </div>
  );
}
