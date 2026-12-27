import { useLocation, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Home,
  Kanban,
  ListChecks,
  QrCode,
  UserPlus,
  Users,
} from 'lucide-react';
import { useVisitors } from '../../context/VisitorsContext';
import { useFeatureHere } from '../../context/SettingsContext';

interface VisitorsSubNavProps {
  /** Renders as the pill tab bar used inside the navy hero band. */
  variant?: 'default' | 'hero';
}

export function VisitorsSubNav({ variant = 'default' }: VisitorsSubNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tasks, metaByTaskId } = useVisitors();
  const qrOn = useFeatureHere('visitors.qr');
  const paperOn = useFeatureHere('visitors.paper');
  const handOffOn = useFeatureHere('visitors.handoff');

  const overdueCount = tasks.filter((t) => t.isOverdue && t.column !== 'closed').length;
  const readyForHandOffCount = tasks.filter(
    (t) => t.stage === 'regular' && (metaByTaskId[t.id]?.homecellStatus ?? 'Pending') === 'Pending',
  ).length;

  const items = [
    { label: 'Visitors', path: '/visitors', icon: Users, count: 0 },
    { label: 'Quick register', path: '/visitors/register', icon: UserPlus, count: 0 },
    ...(qrOn ? [{ label: 'QR codes', path: '/visitors/qr', icon: QrCode, count: 0 }] : []),
    ...(paperOn ? [{ label: 'Paper entry', path: '/visitors/paper', icon: ClipboardList, count: 0 }] : []),
    { label: 'Follow ups', path: '/visitors/tasks', icon: ListChecks, count: overdueCount },
    { label: 'Lead board', path: '/visitors/board', icon: Kanban, count: 0 },
    ...(handOffOn ? [{ label: 'Homecell hand off', path: '/visitors/hand-off', icon: Home, count: readyForHandOffCount }] : []),
  ];

  if (variant === 'hero') {
    return (
      <nav
        aria-label="Visitors module sections"
        className="max-w-full overflow-x-auto gf-no-scrollbar"
      >
        <div className="inline-flex rounded-full bg-white/10 p-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === '/visitors'
                ? location.pathname === '/visitors'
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
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
                      item.path === '/visitors/tasks'
                        ? 'bg-[#E5534B] text-white'
                        : 'bg-[#F0A23B] text-[#1B2A4E]'
                    }`}
                  >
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

  return (
    <nav
      aria-label="Visitors module sections"
      className="flex items-center gap-2 overflow-x-auto pb-1 gf-no-scrollbar"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.path === '/visitors'
            ? location.pathname === '/visitors'
            : location.pathname.startsWith(item.path);

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-all ${
              active
                ? 'bg-[#1B2A4E] text-white'
                : 'gf-soft-shadow bg-white text-[#363F48] hover:bg-[#E8ECF5]'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
            {item.count > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  active
                    ? 'bg-[#A6CE39] text-[#1B2A4E]'
                    : item.path === '/visitors/tasks'
                      ? 'bg-[#E5534B]/15 text-[#A42E27]'
                      : 'bg-[#F0A23B]/20 text-[#945B12]'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
