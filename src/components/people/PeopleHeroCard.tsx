import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { useAuthRole } from '../../context/AuthRoleContext';
import { getPersonPermissions } from '../../config/personPermissions';
import { PeopleSubNav } from './PeopleSubNav';
import { HeroArt } from '../layout/HeroArt';

interface PeopleHeroCardProps {
  title: string;
  subtitle: string;
  /** Small count pill next to the title, e.g. "4 pairs". */
  badge?: string;
  tooltip?: string;
  /** Page-specific buttons, rendered before the standard Import / Add person pair. */
  extraActions?: ReactNode;
  /** Adds bottom room so a KPI row can overlap the band. */
  overlapBelow?: boolean;
}

/** Shared navy hero for every People sub-tab, so the header never shifts between tabs. */
export function PeopleHeroCard({
  title,
  subtitle,
  badge,
  tooltip,
  extraActions,
  overlapBelow = false,
}: PeopleHeroCardProps) {
  const navigate = useNavigate();
  const { roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  return (
    <section
      className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${
        overlapBelow ? 'pb-16' : 'pb-7'
      }`}
    >
      <div className="gf-hero-art-row flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <HeroArt />
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <HeroTitle title={title} />
            {badge && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold tabular-nums text-white">
                {badge}
              </span>
            )}
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {extraActions}
          {perms.canImport && (
            <button
              type="button"
              onClick={() => navigate('/people/import')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
            >
              <Upload className="h-4 w-4" />
              Import
            </button>
          )}
          {perms.canCreate && (
            <button
              type="button"
              onClick={() => navigate('/people/new')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add person
            </button>
          )}
        </div>
      </div>

      <div className="mt-6">
        <PeopleSubNav variant="hero" />
      </div>
    </section>
  );
}

/** Secondary hero button style, for page-specific actions passed as `extraActions`. */
export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22';
