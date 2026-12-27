import { HeroTitle } from '../layout/HeroTitle';
import { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Baby,
  History,
  BarChart3,
  CalendarCheck,
  ClipboardCheck,
  Hash,
  LayoutGrid,
  ScanLine,
  Upload,
  UserX,
} from 'lucide-react';
import { InfoTooltip } from '../ui/InfoTooltip';
import { SampleDataBadge } from '../ui';
import { SERVICE_INSTANCES } from '../../data/attendanceData';
import { useAttendanceOps } from '../../context/AttendanceOpsContext';
import { HeroArt } from '../layout/HeroArt';

const OPEN_SERVICE_ID = SERVICE_INSTANCES.find((s) => s.status === 'Open')?.id ?? SERVICE_INSTANCES[0].id;

export const heroGhostButtonClass =
  'inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/14 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/22';

function AttendanceSubNav() {
  const openAbsentees = useAttendanceOps().absentees.filter((a) => a.followUp !== 'Resolved').length;
  const navigate = useNavigate();
  const location = useLocation();

  const items = [
    { label: 'Overview', path: '/attendance', icon: LayoutGrid, count: 0 },
    { label: 'Usher desk', path: '/attendance/usher', icon: ScanLine, count: 0 },
    { label: 'Roll call', path: '/attendance/roll-call', icon: ClipboardCheck, count: 0 },
    { label: 'Headcount', path: '/attendance/headcount', icon: Hash, count: 0 },
    { label: 'Absentees', path: '/attendance/absentees', icon: UserX, count: openAbsentees },
    { label: 'Corrections', path: '/attendance/corrections', icon: History, count: 0 },
    { label: 'Children', path: '/attendance/children', icon: Baby, count: 0 },
    { label: 'Reports', path: '/attendance/reports', icon: BarChart3, count: 0 },
  ];

  return (
    <nav aria-label="Attendance module sections" className="max-w-full overflow-x-auto gf-no-scrollbar">
      <div className="inline-flex rounded-full bg-white/10 p-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.path === '/attendance'
              ? location.pathname === '/attendance' || location.pathname.startsWith('/attendance/services')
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

interface AttendanceHeroCardProps {
  title: string;
  subtitle: string;
  badge?: string;
  /** Rich status chip after the title, e.g. a live session indicator. */
  status?: ReactNode;
  tooltip?: string;
  /** Page-specific buttons, rendered before the standard Import / Headcount / Take attendance set. */
  extraActions?: ReactNode;
  /** Adds bottom room so a KPI row can overlap the band. */
  overlapBelow?: boolean;
}

/** Shared navy hero for every Attendance tab (same pattern as People and Visitors). */
export function AttendanceHeroCard({
  title,
  subtitle,
  badge,
  status,
  tooltip,
  extraActions,
  overlapBelow = false,
}: AttendanceHeroCardProps) {
  const navigate = useNavigate();

  return (
    <section
      className={`gf-hero-gradient gf-hero-has-art rounded-[28px] px-6 pt-7 text-white sm:px-8 ${overlapBelow ? 'pb-16' : 'pb-7'}`}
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
            {status}
            <SampleDataBadge className="!border-white/20 !bg-white/10 !text-white/90" />
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
          <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {extraActions}
          <button type="button" onClick={() => navigate('/attendance/import')} className={heroGhostButtonClass}>
            <Upload className="h-4 w-4" />
            Import
          </button>
          <button
            type="button"
            onClick={() => navigate('/attendance/headcount')}
            className={heroGhostButtonClass}
          >
            <Hash className="h-4 w-4" />
            Headcount
          </button>
          <button
            type="button"
            onClick={() => navigate(`/attendance/services/${OPEN_SERVICE_ID}`)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#A6CE39] px-5 text-[13px] font-bold text-[#1B2A4E] transition-colors hover:bg-[#96BC2F]"
          >
            <CalendarCheck className="h-4 w-4" strokeWidth={2.4} />
            Take attendance
          </button>
        </div>
      </div>

      <div className="mt-6">
        <AttendanceSubNav />
      </div>
    </section>
  );
}
