import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Baby, GitMerge, Home, Upload, Users } from 'lucide-react';
import { usePeople } from '../../context/PeopleContext';
import { useAuthRole } from '../../context/AuthRoleContext';
import { getPersonPermissions } from '../../config/personPermissions';
import { detectDuplicatePairs } from './duplicateUtils';

interface PeopleSubNavProps {
  /** Renders as the pill tab bar used inside the navy hero band. */
  variant?: 'default' | 'hero';
}

export function PeopleSubNav({ variant = 'default' }: PeopleSubNavProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { people, transfers } = usePeople();
  const { roleId } = useAuthRole();
  const perms = getPersonPermissions(roleId);

  const dupCount = detectDuplicatePairs(people).length;
  const openTransferCount = transfers.filter((t) => t.status === 'Requested').length;

  const items = [
    { label: 'Directory', path: '/people', icon: Users, count: 0 },
    ...(perms.canViewChildren
      ? [{ label: 'Children', path: '/people/children', icon: Baby, count: 0 }]
      : []),
    { label: 'Duplicates', path: '/people/duplicates', icon: GitMerge, count: dupCount },
    { label: 'Households', path: '/people/households', icon: Home, count: 0 },
    { label: 'Transfers', path: '/people/transfers', icon: ArrowRightLeft, count: openTransferCount },
    ...(perms.canImport
      ? [{ label: 'Import', path: '/people/import', icon: Upload, count: 0 }]
      : []),
  ];

  if (variant === 'hero') {
    return (
      <nav
        aria-label="People module sections"
        className="max-w-full overflow-x-auto gf-no-scrollbar"
      >
        <div className="inline-flex rounded-full bg-white/10 p-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === '/people'
                ? location.pathname === '/people'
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

  return (
    <nav
      aria-label="People module sections"
      className="flex items-center gap-2 overflow-x-auto pb-1 gf-no-scrollbar"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.path === '/people'
            ? location.pathname === '/people'
            : location.pathname.startsWith(item.path);

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-all ${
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
