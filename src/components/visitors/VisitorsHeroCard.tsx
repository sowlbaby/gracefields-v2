import { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, QrCode, UserPlus } from 'lucide-react';
import { InfoTooltip } from '../settings/SettingsPrimitives';
import { SampleDataBadge } from '../ui';

interface VisitorsHeroCardProps {
  title?: string;
  subtitle?: string;
  tooltip?: string;
  extraActions?: ReactNode;
}

export function VisitorsHeroCard({
  title = 'Visitors',
  subtitle = 'Akwaaba capture · Fish Model 3-attempt follow up',
  tooltip = 'One person, one record. Returning visitors auto-detect by phone and promote to Regular visitor on their 3rd visit.',
  extraActions,
}: VisitorsHeroCardProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const isQr = location.pathname.startsWith('/visitors/qr');
  const isPaper = location.pathname.startsWith('/visitors/paper');
  const isRegister = location.pathname.startsWith('/visitors/register');

  return (
    <section className="gf-hero-gradient rounded-[24px] px-6 py-6 text-white sm:px-8 sm:py-7">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[24px] font-bold text-white sm:text-[28px]">{title}</h2>
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            <InfoTooltip text={tooltip} />
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {extraActions}
          {!isQr && (
            <button
              type="button"
              onClick={() => navigate('/visitors/qr')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
            >
              <QrCode className="h-4 w-4" />
              QR codes
            </button>
          )}
          {!isPaper && (
            <button
              type="button"
              onClick={() => navigate('/visitors/paper')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22"
            >
              <ClipboardList className="h-4 w-4" />
              Paper entry
            </button>
          )}
          {!isRegister && (
            <button
              type="button"
              onClick={() => navigate('/visitors/register')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
            >
              <UserPlus className="h-4 w-4" strokeWidth={2.4} />
              Register visitor
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
