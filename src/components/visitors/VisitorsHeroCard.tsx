import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, QrCode, UserPlus } from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { VisitorsSubNav } from './VisitorsSubNav';
import { useTerms } from '../../settings/useProcessRules';
import { HeroArt } from '../layout/HeroArt';

interface VisitorsHeroCardProps {
  title?: string;
  subtitle?: string;
  tooltip?: string;
  extraActions?: ReactNode;
  /** Adds bottom room so a KPI row can overlap the band (as on Assimilation). */
  overlapBelow?: boolean;
}

export function VisitorsHeroCard({
  title = 'Visitors',
  subtitle = 'Akwaaba capture · Fish Model 3-attempt follow up',
  tooltip = 'One person, one record. Returning visitors auto-detect by phone and promote to Regular visitor on their 3rd visit.',
  extraActions,
  overlapBelow = false,
}: VisitorsHeroCardProps) {
  const navigate = useNavigate();
  const { term } = useTerms();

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
            <HeroTitle title={term(title)} />
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            <InfoTooltip text={tooltip} />
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Standard actions always render so they hold their place across tabs. */}
          {extraActions}
          <button
            type="button"
            onClick={() => navigate('/visitors/qr')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
          >
            <QrCode className="h-4 w-4" />
            QR codes
          </button>
          <button
            type="button"
            onClick={() => navigate('/visitors/paper')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
          >
            <ClipboardList className="h-4 w-4" />
            Paper entry
          </button>
          <button
            type="button"
            onClick={() => navigate('/visitors/register')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
          >
            <UserPlus className="h-4 w-4" strokeWidth={2.4} />
            Register visitor
          </button>
        </div>
      </div>

      <div className="mt-6">
        <VisitorsSubNav variant="hero" />
      </div>
    </section>
  );
}
