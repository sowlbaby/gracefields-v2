import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { canRoleSeeAdmin } from '../../admin/access';
import { useAuthRole } from '../../context/AuthRoleContext';

const MOBILE_TABS = [
  { label: 'Akwaaba', path: '/mobile/akwaaba' },
  { label: 'Outreach', path: '/mobile/outreach' },
  { label: 'Roll call', path: '/mobile/rollcall' },
  { label: 'Member', path: '/mobile/member' },
  { label: 'Admin', path: '/mobile/admin' },
];

export function MobilePreviewFrame({ children }: { children: ReactNode }) {
  const { roleId } = useAuthRole();
  const visibleTabs = MOBILE_TABS.filter((tab) => tab.path !== '/mobile/admin' || canRoleSeeAdmin(roleId));
  return (
    <div className="-mx-5 flex flex-col items-center gap-6 sm:mx-0 sm:py-2">
      {/* Quick switcher between mobile views (staff previews only; members just see their app) */}
      <nav
        hidden={roleId === 'member'}
        aria-label="Mobile screen switcher"
        className="gf-soft-shadow inline-flex flex-wrap items-center justify-center gap-1 rounded-full bg-white p-1.5"
      >
        {visibleTabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={({ isActive }) =>
              `min-h-[38px] rounded-full px-4 py-2 text-[13px] font-bold transition-colors ${
                isActive
                  ? 'bg-[#1B2A4E] text-white'
                  : 'text-[#8A919A] hover:text-[#1B2A4E]'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      {/* 390px phone-first viewport container */}
      <div
        className="w-full overflow-hidden bg-[#F4F6FA] sm:max-w-[390px] sm:rounded-[32px] sm:ring-8 sm:ring-[#1B2A4E]/10"
        style={{ boxShadow: '0 20px 50px rgba(27, 42, 78, 0.14)' }}
      >
        {children}
      </div>
    </div>
  );
}
