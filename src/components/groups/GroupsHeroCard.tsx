import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Home, LayoutGrid, Plus, Smartphone, Sparkles, Upload, UserPlus } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { useGroups } from '../../context/GroupsContext';
import { useFeatureHere } from '../../context/SettingsContext';
import { HeroArt } from '../layout/HeroArt';

export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22';

function GroupsSubNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const homecellsOn = useFeatureHere('groups.homecells');
  const pendingRequests = useGroups().groups.reduce((n, g) => n + g.requests.filter((r) => r.status === 'Pending').length, 0);

  const items = [
    { label: 'All groups', path: '/groups', icon: LayoutGrid, count: 0 },
    ...(homecellsOn ? [{ label: 'Homecells', path: '/groups/homecells', icon: Home, count: 0 }] : []),
    { label: 'Leader view', path: '/groups/leader', icon: Smartphone, count: 0 },
    { label: 'Join requests', path: '/groups/join', icon: UserPlus, count: pendingRequests },
    { label: 'Skills', path: '/groups/skills', icon: Sparkles, count: 0 },
    { label: 'Reports', path: '/groups/reports', icon: BarChart3, count: 0 },
  ];
  const sectionPaths = items.slice(1).map((i) => i.path);

  return (
    <nav aria-label="Groups module sections" className="max-w-full overflow-x-auto gf-no-scrollbar">
      <div className="inline-flex rounded-full bg-white/10 p-1">
        {items.map((item) => {
          const Icon = item.icon;
          // "All groups" also covers group detail pages.
          const active =
            item.path === '/groups'
              ? location.pathname.startsWith('/groups') && !sectionPaths.some((p) => location.pathname.startsWith(p))
              : location.pathname.startsWith(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[12.5px] font-bold transition-colors ${
                active ? 'bg-white text-[#1B2A4E]' : 'text-white/80 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
              {item.count > 0 && (
                <span className="rounded-full bg-[#F0A23B] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#1B2A4E] tabular-nums">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

interface GroupsHeroCardProps {
  title: string;
  subtitle: string;
  badge?: string;
  status?: ReactNode;
  tooltip?: string;
  /** Page-specific buttons, rendered before the standard Import / New group set. */
  extraActions?: ReactNode;
  /** Hide the standard actions (e.g. on a group detail page that has its own quick actions). */
  hideStandardActions?: boolean;
  overlapBelow?: boolean;
}

/** Shared navy hero for every Groups tab (same pattern as People, Visitors and Attendance). */
export function GroupsHeroCard({
  title,
  subtitle,
  badge,
  status,
  tooltip,
  extraActions,
  hideStandardActions = false,
  overlapBelow = false,
}: GroupsHeroCardProps) {
  const navigate = useNavigate();

  return (
    <section className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${overlapBelow ? 'pb-16' : 'pb-7'}`}>
      <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <HeroArt />
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <HeroTitle title={title} />
            {badge && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">{badge}</span>}
            {status}
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {extraActions}
          {!hideStandardActions && (
            <>
              <button type="button" onClick={() => navigate('/groups/import')} className={heroGhostButtonClass}>
                <Upload className="h-4 w-4" />
                Import
              </button>
              <button
                type="button"
                onClick={() => navigate('/groups/new')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
              >
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                New group
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6">
        <GroupsSubNav />
      </div>
    </section>
  );
}
